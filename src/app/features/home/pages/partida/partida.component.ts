import { Component, DestroyRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncAction } from '../../../../core/utils/async-action';
import { LectorVozService } from '../../../../core/voz/lector-voz.service';
import { interpretarOrden, OrdenVoz, ORDINALES } from '../../../../core/voz/ordenes-voz';
import { ReconocimientoVozService } from '../../../../core/voz/reconocimiento-voz.service';
import { PreferenciasAplicadasService } from '../../../configuracion/data-access/preferencias-aplicadas.service';
import { IconoComponent } from '../../../../shared/components/icono/icono.component';
import { AdminService } from '../../../admin/data-access/admin.service';
import { AutorService } from '../../../autor/data-access/autor.service';
import { AjustesLecturaModalComponent } from '../../components/ajustes-lectura-modal/ajustes-lectura-modal.component';
import { FichaPersonajeModalComponent } from '../../components/ficha-personaje-modal/ficha-personaje-modal.component';
import { InformarErrorModalComponent } from '../../components/informar-error-modal/informar-error-modal.component';
import { ResultadoTiradaComponent } from '../../components/resultado-tirada/resultado-tirada.component';
import { PartidaService } from '../../data-access/partida.service';
import { PuntoLecturaService } from '../../data-access/punto-lectura.service';
import { NivelDificultad, Opcion, TiradaResultado } from '../../models/partida.model';
import { valorDe } from '../../../../core/utils/valor-de';
import { ErrorCargaComponent } from '../../../../shared/components/error-carga/error-carga.component';

// Pausa entre el final de la voz y la apertura del micro (en Android el micro sigue ocupado un momento).
const RETRASO_MICRO_MS = 400;

const DIFICULTAD_HABLADA: Record<NivelDificultad, string> = {
  Facil: ', fácil',
  Normal: ', normal',
  Dificil: ', difícil',
};

@Component({
  selector: 'app-partida',
  imports: [ErrorCargaComponent, RouterLink, ResultadoTiradaComponent, AjustesLecturaModalComponent, FichaPersonajeModalComponent, InformarErrorModalComponent, IconoComponent],
  templateUrl: './partida.component.html',
  styleUrl: './partida.component.scss',
})
export class PartidaComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly partidaService = inject(PartidaService);
  private readonly autorService = inject(AutorService);
  private readonly adminService = inject(AdminService);
  private readonly authService = inject(AuthService);
  private readonly puntoLectura = inject(PuntoLecturaService);
  private readonly injector = inject(Injector);

  /** Leyendo sin cuenta desde la página de inicio (ver LecturaAbiertaService). */
  protected readonly sinCuenta = this.route.snapshot.data['sinCuenta'] === true;
  private readonly rutaBase = this.sinCuenta ? '/probar' : '';

  private readonly paramMap = toSignal(this.route.paramMap, { requireSync: true });
  private readonly queryParamMap = toSignal(this.route.queryParamMap, { requireSync: true });

  protected readonly idAventura = computed(() => {
    const idAventuraParam = this.queryParamMap().get('idAventura');
    return idAventuraParam ? Number(idAventuraParam) : null;
  });

  protected readonly idVersionAventura = computed(() => {
    const idVersionParam = this.queryParamMap().get('idVersionAventura');
    return idVersionParam ? Number(idVersionParam) : null;
  });

  protected readonly esAdmin = computed(() => this.queryParamMap().get('admin') === 'true');

  protected readonly preview = computed(() => this.queryParamMap().get('preview') === 'true');

  protected readonly nodoResource = rxResource({
    params: () => Number(this.paramMap().get('idNodo')),
    stream: ({ params }) => this.partidaService.getNodo(params),
  });
  protected readonly nodo = valorDe(this.nodoResource);
  protected readonly loading = this.nodoResource.isLoading;
  protected readonly error = computed(() => this.nodoResource.error() !== undefined);

  /** Tirada que ha traído hasta este nodo: encabeza el texto en verde (éxito) o rojo (fracaso). */
  protected readonly resultadoTirada = signal<TiradaResultado | null>(null);

  protected readonly personajeAbierto = signal(false);
  protected readonly ajustesAbiertos = signal(false);

  // «Informar de error», solo para revisores: el botón abre un modal con comentario opcional y el
  // servidor guarda el nodo, el anterior y una captura de características y eventos. Volver a
  // informar en el mismo nodo solo actualiza la alerta.
  protected readonly esRevisor = computed(() => this.authService.tieneRol('Revisor'));
  protected readonly informarErrorAbierto = signal(false);
  protected readonly alertasEnNodo = signal<number | null>(null);

  protected onErrorInformado(numeroAlertas: number): void {
    this.informarErrorAbierto.set(false);
    this.alertasEnNodo.set(numeroAlertas);
  }

  // Imágenes lo bastante pequeñas (< 60% del ancho del bloque de contenido) como para que el texto
  // fluya a su lado en vez de partir el nodo en bloques separados - ver onImagenCargada().
  protected readonly imagenesFlotantes = signal(new Set<number>());

  // En aventuras infantiles el niño mira la ilustración mientras un adulto le lee: la primera imagen
  // del nodo sale aparte y, en vertical o en un móvil tumbado, se queda siempre a la vista.
  protected readonly imagenFija = computed(() => {
    const nodo = this.nodo();
    return nodo?.esInfantil ? (nodo.contenidos.find((c) => c.imagenUrl) ?? null) : null;
  });

  // Lectura en voz alta. Con la lectura automática (o el modo manos libres) cada nodo empieza a
  // leerse a los 2 s. En manos libres se leen también las opciones y después se escucha el micro.
  protected readonly lector = inject(LectorVozService);
  protected readonly reconocimiento = inject(ReconocimientoVozService);
  private readonly preferenciasAplicadas = inject(PreferenciasAplicadasService);
  private temporizadorLectura: ReturnType<typeof setTimeout> | undefined;

  protected readonly manosLibres = computed(
    () => this.preferenciasAplicadas.manosLibres() && this.lector.disponible && this.reconocimiento.disponible,
  );
  protected readonly ordinales = ORDINALES;

  constructor() {
    effect(() => {
      const nodo = this.nodo();
      this.imagenesFlotantes.set(new Set());
      this.alertasEnNodo.set(null);
      // Solo con el nodo ya cargado: mientras carga no hay dónde enseñarla.
      if (nodo) {
        this.resultadoTirada.set(this.partidaService.recogerTirada());
        // Al volver a una escena a medias (p. ej. «Continuar» desde Universos) se baja al párrafo
        // donde se dejó; al llegar eligiendo una opción, se empieza arriba.
        const idNodo = nodo.idNodo;
        afterNextRender(() => this.puntoLectura.restaurar(idNodo), { injector: this.injector });
      }
    });

    const guardarPunto = () => {
      const nodo = this.nodo();
      if (nodo) {
        this.puntoLectura.guardar(nodo.idNodo);
      }
    };
    window.addEventListener('scroll', guardarPunto, { passive: true });
    inject(DestroyRef).onDestroy(() => window.removeEventListener('scroll', guardarPunto));

    effect(() => {
      const nodo = this.nodo();
      untracked(() => {
        this.pararLectura();
        if (nodo && (this.preferenciasAplicadas.lecturaAutomatica() || this.manosLibres())) {
          this.temporizadorLectura = setTimeout(() => this.leerNodo(), 2000);
        }
      });
    });

    // Si el micro se rinde en manos libres, se dice en voz alta: con la pantalla apagada el aviso
    // escrito no lo ve nadie. No se vuelve a escuchar solo, para no entrar en un bucle.
    effect(() => {
      const errorMicro = this.reconocimiento.error();
      untracked(() => {
        if (errorMicro && this.manosLibres() && this.lector.estado() === 'parado') {
          this.lector.leer([errorMicro.replace('▶', 'el botón de reproducir')]);
        }
      });
    });

    inject(DestroyRef).onDestroy(() => this.pararLectura());
  }

  protected reproducirLectura(): void {
    if (this.lector.estado() === 'pausado') {
      this.reconocimiento.detener();
      this.lector.reanudar();
    } else {
      this.leerNodo();
    }
  }

  protected pausarLectura(): void {
    this.lector.pausar();
  }

  protected pararLectura(): void {
    clearTimeout(this.temporizadorLectura);
    this.lector.parar();
    this.reconocimiento.detener();
  }

  private leerNodo(): void {
    clearTimeout(this.temporizadorLectura);
    this.reconocimiento.detener();
    const nodo = this.nodo();
    if (!nodo) {
      return;
    }

    const tirada = this.resultadoTirada();
    const parrafos = [
      tirada ? (tirada.exito ? 'Éxito.' : 'Fracaso.') : null,
      nodo.escenaDescripcion,
      ...nodo.contenidos.map((c) => c.texto),
    ].filter((t): t is string => !!t);
    if (this.manosLibres() && !nodo.esLibro) {
      // En un solo párrafo: se lee en menos locuciones (menos pausas y menos cortes en Chrome).
      parrafos.push(['Opciones.', ...nodo.opciones.map((opcion, i) => this.textoOpcion(opcion, i))].join(' '));
    }
    this.lector.leer(parrafos, () => this.escucharSiManosLibres());
  }

  private textoOpcion(opcion: Opcion, indice: number): string {
    const ordinal = ORDINALES[indice] ?? `Opción ${indice + 1}`;
    const dificultad = opcion.nivelDificultad ? DIFICULTAD_HABLADA[opcion.nivelDificultad] : '';
    const texto = opcion.texto.trim();
    return `${ordinal.charAt(0).toUpperCase()}${ordinal.slice(1)}${dificultad}: ${texto}${/[.!?…]$/.test(texto) ? '' : '.'}`;
  }

  /** Dice algo y vuelve a escuchar (respuestas del modo manos libres). */
  private decirYEscuchar(texto: string): void {
    this.reconocimiento.detener();
    this.lector.leer([texto], () => this.escucharSiManosLibres());
  }

  private escucharSiManosLibres(): void {
    if (this.manosLibres()) {
      this.reconocimiento.escuchar((alternativas) => this.onOrdenVoz(interpretarOrden(alternativas)), RETRASO_MICRO_MS);
    }
  }

  private onOrdenVoz(orden: OrdenVoz | null): void {
    const nodo = this.nodo();
    if (!orden || !nodo || this.eligiendo() || this.volviendoAtras()) {
      return;
    }

    switch (orden.tipo) {
      case 'opcion': {
        const opcion = nodo.esLibro ? undefined : nodo.opciones[orden.numero - 1];
        if (opcion) {
          this.elegir(opcion);
        } else {
          this.decirYEscuchar(nodo.esLibro ? 'Di continuar para pasar la página.' : 'No hay esa opción.');
        }
        break;
      }
      case 'continuar':
        if (nodo.esLibro && nodo.opciones[0]) {
          this.elegir(nodo.opciones[0]);
        } else {
          this.decirYEscuchar('Elige una opción. Por ejemplo: elijo la primera.');
        }
        break;
      case 'repetir':
        this.leerNodo();
        break;
      case 'no-entendida':
        this.decirYEscuchar('No te he entendido. Di, por ejemplo: elijo la primera.');
        break;
    }
  }

  protected onImagenCargada(event: Event, idContenidoNodo: number): void {
    const img = event.target as HTMLImageElement;
    const anchoContenedor = img.closest('.nodo__contenidos')?.clientWidth ?? img.parentElement?.clientWidth ?? 0;

    if (anchoContenedor > 0 && img.naturalWidth > 0 && img.naturalWidth < anchoContenedor * 0.6) {
      this.imagenesFlotantes.update((actual) => new Set(actual).add(idContenidoNodo));
    }
  }

  private readonly elegirAction = asyncAction(
    (opcion: Opcion) => this.partidaService.elegirOpcion(opcion.idOpcion),
    {
      onSuccess: (respuesta) => {
        // Sin ventana intermedia: se pasa directamente a lo que ha ocurrido y allí se ve si salió bien.
        this.partidaService.dejarTirada(respuesta.tirada ?? null);
        this.navegarA(respuesta.idNodo, respuesta.idFinal);
      },
      onError: () => {
        if (this.manosLibres()) {
          this.decirYEscuchar('No se ha podido elegir. Inténtalo otra vez.');
        }
      },
      defaultErrorMessage: 'No se ha podido procesar la elección.',
    },
  );
  protected readonly eligiendo = this.elegirAction.loading;
  protected readonly eligiendoError = this.elegirAction.error;

  protected elegir(opcion: Opcion): void {
    this.pararLectura();
    this.elegirAction.run(opcion);
  }

  private readonly volverAtrasAction = asyncAction(() => this.partidaService.volverAtras(this.idAventura()!), {
    onSuccess: (respuesta) => {
      const idAventura = this.idAventura();
      void this.router.navigate([this.rutaBase + '/partida', respuesta.idNodoActual], {
        queryParams: idAventura !== null ? { idAventura } : undefined,
      });
    },
    defaultErrorMessage: 'No se ha podido volver a la página anterior.',
  });
  protected readonly volviendoAtras = this.volverAtrasAction.loading;
  protected readonly volverAtrasError = this.volverAtrasAction.error;

  protected volverAtras(): void {
    this.volverAtrasAction.run();
  }

  protected abrirPersonaje(): void {
    this.personajeAbierto.set(true);
  }

  protected volverAlEditor(): void {
    if (this.esAdmin()) {
      const idVersionAventura = this.idVersionAventura();
      if (idVersionAventura === null) {
        return;
      }
      this.adminService.detenerPrevisualizacionVersion(idVersionAventura).subscribe();
      void this.router.navigate(['/admin/aventuras']);
      return;
    }

    const idAventura = this.idAventura();
    if (idAventura === null) {
      return;
    }
    this.autorService.detenerPrevisualizacion(idAventura).subscribe();
    void this.router.navigate(['/autor/aventura', idAventura], { queryParams: { tab: 'contenido' } });
  }

  private navegarA(idNodo: number | null, idFinal: number | null): void {
    // La escena nueva se lee desde arriba.
    this.puntoLectura.olvidar();
    window.scrollTo({ top: 0 });

    const esAdmin = this.esAdmin();
    const idVersionAventura = this.idVersionAventura();
    const idAventura = this.idAventura();

    const queryParams =
      esAdmin && idVersionAventura !== null
        ? { idVersionAventura, admin: true, preview: this.preview() || undefined }
        : idAventura !== null
          ? { idAventura, preview: this.preview() || undefined }
          : undefined;

    if (idFinal !== null) {
      void this.router.navigate([this.rutaBase + '/final', idFinal], { queryParams });
    } else if (idNodo !== null) {
      void this.router.navigate([this.rutaBase + '/partida', idNodo], { queryParams });
    }
  }
}
