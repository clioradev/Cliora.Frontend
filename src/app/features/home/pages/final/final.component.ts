import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncAction } from '../../../../core/utils/async-action';
import { LectorVozService } from '../../../../core/voz/lector-voz.service';
import { interpretarOrden } from '../../../../core/voz/ordenes-voz';
import { ReconocimientoVozService } from '../../../../core/voz/reconocimiento-voz.service';
import { IconoComponent } from '../../../../shared/components/icono/icono.component';
import { PrecioPipe } from '../../../../shared/pipes/precio.pipe';
import { CarritoService } from '../../../tienda/data-access/carrito.service';
import { PreferenciasAplicadasService } from '../../../configuracion/data-access/preferencias-aplicadas.service';
import { AdminService } from '../../../admin/data-access/admin.service';
import { AutorService } from '../../../autor/data-access/autor.service';
import { InformarErrorModalComponent } from '../../components/informar-error-modal/informar-error-modal.component';
import { ResultadoTiradaComponent } from '../../components/resultado-tirada/resultado-tirada.component';
import { ReiniciarAventuraModalComponent } from '../../components/reiniciar-aventura-modal/reiniciar-aventura-modal.component';
import { ValoracionModalComponent } from '../../components/valoracion-modal/valoracion-modal.component';
import { PartidaService } from '../../data-access/partida.service';
import { UniversoService } from '../../data-access/universo.service';
import { Aventura, Campana } from '../../models/universo.model';

/** Dónde encaja la aventura terminada: su campaña y lo que viene después. */
interface Continuacion {
  campana: Campana;
  aventura: Aventura;
  /**
   * Lo que se ofrece para seguir, en orden de lectura: el libro que viene a continuación, si lo hay
   * (opcional, independiente de las aventuras), y la siguiente aventura. Así un libro de pago nunca
   * parece una barrera para seguir decidiendo.
   */
  entregas: Entrega[];
}

interface Entrega {
  aventura: Aventura;
  etiqueta: string;
}

// Pausa entre el final de la voz y la apertura del micro (en Android el micro sigue ocupado un momento).
const RETRASO_MICRO_MS = 400;

@Component({
  selector: 'app-final',
  imports: [
    RouterLink,
    PrecioPipe,
    ValoracionModalComponent,
    InformarErrorModalComponent,
    ReiniciarAventuraModalComponent,
    ResultadoTiradaComponent,
    IconoComponent,
  ],
  templateUrl: './final.component.html',
  styleUrl: './final.component.scss',
})
export class FinalComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly partidaService = inject(PartidaService);
  private readonly autorService = inject(AutorService);
  private readonly adminService = inject(AdminService);
  private readonly authService = inject(AuthService);
  private readonly universoService = inject(UniversoService);
  private readonly carritoService = inject(CarritoService);

  private readonly idFinal = Number(this.route.snapshot.paramMap.get('idFinal'));

  protected readonly preview = this.route.snapshot.queryParamMap.get('preview') === 'true';
  private readonly idAventuraQuery = this.route.snapshot.queryParamMap.get('idAventura');
  private readonly esAdmin = this.route.snapshot.queryParamMap.get('admin') === 'true';
  private readonly idVersionAventuraQuery = this.route.snapshot.queryParamMap.get('idVersionAventura');

  private readonly finalResource = rxResource({
    stream: () => this.partidaService.getFinal(this.idFinal),
  });
  /** Tirada que ha llevado a este final, si la hubo. */
  protected readonly resultadoTirada = signal(this.partidaService.recogerTirada());
  protected readonly final = this.finalResource.value;
  protected readonly loading = this.finalResource.isLoading;
  protected readonly error = computed(() => this.finalResource.error() !== undefined);

  // Como en los nodos infantiles: la imagen se queda fija arriba mientras se lee el texto.
  protected readonly imagenFija = computed(() => {
    const final = this.final();
    return final?.esInfantil && final.imagenUrl ? final.imagenUrl : null;
  });

  // Informar de error (solo revisores), igual que en los nodos.
  protected readonly esRevisor = computed(() => this.authService.tieneRol('Revisor'));
  protected readonly informarErrorAbierto = signal(false);
  protected readonly alertasEnFinal = signal<number | null>(null);

  protected readonly idAventuraFinalizada = signal<number | null>(null);
  protected readonly previsualizacionTerminada = signal(false);

  // Cierre estable al terminar: seguir con la siguiente, volver a leerla o valorarla, en ese orden.
  // Nada de esto desaparece al cerrar la valoración.
  protected readonly valorando = signal(false);
  protected readonly reiniciando = signal(false);

  private readonly universosResource = rxResource({
    params: () => this.idAventuraFinalizada() ?? undefined,
    stream: () => this.universoService.getUniversos(),
  });
  protected readonly continuacion = computed<Continuacion | null>(() => {
    const idAventura = this.idAventuraFinalizada();
    for (const universo of this.universosResource.value() ?? []) {
      for (const campana of universo.campanas) {
        const indice = campana.aventuras.findIndex((a) => a.idAventura === idAventura);
        if (indice >= 0) {
          const despues = campana.aventuras.slice(indice + 1);
          const siguiente = despues.find((a) => !a.esLibro);
          const libro = despues.find((a) => a.esLibro);
          const entregas: Entrega[] = [];
          // Solo el libro que cae antes de la siguiente aventura: los de más adelante, en su momento.
          if (libro && (!siguiente || despues.indexOf(libro) < despues.indexOf(siguiente))) {
            entregas.push({
              aventura: libro,
              etiqueta: siguiente ? 'Libro opcional · encaja justo aquí' : 'La historia sigue en el libro',
            });
          }
          if (siguiente) {
            entregas.push({ aventura: siguiente, etiqueta: 'Siguiente aventura' });
          }
          return { campana, aventura: campana.aventuras[indice], entregas };
        }
      }
    }
    return null;
  });
  protected readonly cargandoContinuacion = this.universosResource.isLoading;

  /** Sinopsis desplegadas con «Ver más» (por id de aventura). */
  protected readonly sinopsisAbiertas = signal<ReadonlySet<number>>(new Set());
  private readonly injector = inject(Injector);
  private readonly cierre = viewChild<ElementRef<HTMLElement>>('cierre');

  protected alternarSinopsis(idAventura: number): void {
    this.sinopsisAbiertas.update((abiertas) => {
      const nuevas = new Set(abiertas);
      if (!nuevas.delete(idAventura)) {
        nuevas.add(idAventura);
      }
      return nuevas;
    });
  }

  /**
   * Hay algo de pago entre lo que se ofrece y el pack lo cubre: se ofrece debajo, una sola vez, como
   * tarjeta entera pulsable que dice qué incluye y cuánto se ahorra.
   */
  protected pack(c: Continuacion): { precio: number; incluye: string; porSeparado: number; ahorro: number } | null {
    const precio = c.campana.precioCampana;
    const ofrecer = c.entregas.some(
      (e) => e.aventura.bloqueada && e.aventura.precio !== null && !this.campanaMasBarata(c.campana, e.aventura),
    );
    if (precio === null || !ofrecer) {
      return null;
    }
    const titulos = c.campana.aventuras
      .filter((a) => a.bloqueada)
      .map((a) => (a.esLibro ? `el libro «${a.titulo}»` : `«${a.titulo}»`));
    const incluye = titulos.length > 1 ? `${titulos.slice(0, -1).join(', ')} y ${titulos.at(-1)}` : (titulos[0] ?? '');
    const porSeparado = c.campana.precioCampanaSinDescuento ?? precio;
    return { precio, incluye, porSeparado, ahorro: Math.round((porSeparado - precio) * 100) / 100 };
  }

  // Igual que en la partida: con lectura automática o manos libres se lee el final a los 2 s y, en
  // manos libres, se escucha «Finalizar».
  protected readonly lector = inject(LectorVozService);
  protected readonly reconocimiento = inject(ReconocimientoVozService);
  private readonly preferenciasAplicadas = inject(PreferenciasAplicadasService);
  private temporizadorLectura: ReturnType<typeof setTimeout> | undefined;

  private readonly manosLibres = computed(
    () => this.preferenciasAplicadas.manosLibres() && this.lector.disponible && this.reconocimiento.disponible,
  );

  constructor() {
    effect(() => {
      const final = this.final();
      untracked(() => {
        if (final && (this.preferenciasAplicadas.lecturaAutomatica() || this.manosLibres())) {
          this.temporizadorLectura = setTimeout(() => this.leerFinal(), 2000);
        }
      });
    });

    inject(DestroyRef).onDestroy(() => this.pararLectura());
  }

  protected onErrorInformado(numeroAlertas: number): void {
    this.informarErrorAbierto.set(false);
    this.alertasEnFinal.set(numeroAlertas);
  }

  protected reproducirLectura(): void {
    if (this.lector.estado() === 'pausado') {
      this.reconocimiento.detener();
      this.lector.reanudar();
    } else {
      this.leerFinal();
    }
  }

  protected pausarLectura(): void {
    this.lector.pausar();
  }

  protected leerFinal(): void {
    this.pararLectura();
    const final = this.final();
    if (!final) {
      return;
    }

    const manosLibres = this.manosLibres();
    const tirada = this.resultadoTirada();
    const parrafos = [...(tirada ? [tirada.exito ? 'Éxito.' : 'Fracaso.'] : []), final.texto];
    if (manosLibres) {
      parrafos.push('Di finalizar para terminar la aventura.');
    }
    this.lector.leer(parrafos, () => {
      if (manosLibres) {
        this.reconocimiento.escuchar((alternativas) => {
          const orden = interpretarOrden(alternativas);
          if (orden?.tipo === 'finalizar' || orden?.tipo === 'continuar') {
            this.finalizarAventura();
          } else if (orden?.tipo === 'repetir') {
            this.leerFinal();
          }
        }, RETRASO_MICRO_MS);
      }
    });
  }

  protected pararLectura(): void {
    clearTimeout(this.temporizadorLectura);
    this.lector.parar();
    this.reconocimiento.detener();
  }

  private readonly finalizarAction = asyncAction(() => this.partidaService.finalizarAventura(this.idFinal), {
    onSuccess: (respuesta) => {
      if (this.preview) {
        this.previsualizacionTerminada.set(true);
      } else if (respuesta.esInfantil) {
        // En los universos infantiles no se pide valoración: se vuelve directamente al inicio.
        this.pararLectura();
        void this.router.navigate(['/']);
        return;
      } else {
        this.idAventuraFinalizada.set(respuesta.idAventura);
        // El cierre aparece debajo del texto del final: se lleva la vista a «Fin de…» para que lo
        // que sigue (portada, precio y botón) se vea sin buscarlo.
        afterNextRender(() => this.cierre()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), {
          injector: this.injector,
        });
      }
      this.pararLectura();
      if (this.manosLibres()) {
        this.lector.leer([
          this.preview
            ? 'Previsualización terminada.'
            : 'Aventura terminada. En la pantalla puedes seguir con la siguiente, volver a leerla o valorarla.',
        ]);
      }
    },
    defaultErrorMessage: 'No se ha podido finalizar la aventura.',
  });
  protected readonly finalizando = this.finalizarAction.loading;
  protected readonly finalizarError = this.finalizarAction.error;

  protected finalizarAventura(): void {
    this.finalizarAction.run();
  }

  protected onValoracionCerrada(): void {
    this.valorando.set(false);
  }

  private readonly empezarSiguienteAction = asyncAction(
    (siguiente: Aventura) => this.partidaService.empezar(siguiente.idVersionAventura!),
    {
      onSuccess: (respuesta, siguiente) =>
        void this.router.navigate(['/partida', respuesta.idNodoActual], {
          queryParams: { idAventura: siguiente.idAventura },
        }),
      defaultErrorMessage: 'No se ha podido empezar la siguiente aventura.',
    },
  );
  protected readonly empezandoSiguiente = this.empezarSiguienteAction.loading;
  protected readonly errorSiguiente = this.empezarSiguienteAction.error;

  protected empezarSiguiente(siguiente: Aventura): void {
    if (siguiente.idVersionAventura) {
      this.empezarSiguienteAction.run(siguiente);
    }
  }

  /**
   * La campaña entera sale igual o más barata que la siguiente suelta (p. ej. cuando solo falta esa,
   * con el descuento de campaña): entonces se ofrece la campaña, que nunca conviene pagar de más.
   */
  protected campanaMasBarata(campana: Campana, siguiente: Aventura): boolean {
    return (
      !siguiente.esLibro &&
      campana.precioCampana !== null &&
      siguiente.precio !== null &&
      campana.precioCampana <= siguiente.precio
    );
  }

  protected comprarSiguiente(campana: Campana, siguiente: Aventura): void {
    if (this.campanaMasBarata(campana, siguiente)) {
      this.carritoService.anadirCampanaEntera(campana);
    } else {
      this.carritoService.anadirAventuraConAnteriores(campana, siguiente);
    }
    void this.router.navigate(['/carrito']);
  }

  protected comprarCampana(campana: Campana): void {
    this.carritoService.anadirCampanaEntera(campana);
    void this.router.navigate(['/carrito']);
  }

  protected onReiniciada(idAventura: number): void {
    this.reiniciando.set(false);
    void this.router.navigate(['/aventura', idAventura, 'portada']);
  }

  protected volverAlEditor(): void {
    if (this.esAdmin) {
      if (!this.idVersionAventuraQuery) {
        return;
      }
      const idVersionAventura = Number(this.idVersionAventuraQuery);
      this.adminService.detenerPrevisualizacionVersion(idVersionAventura).subscribe();
      void this.router.navigate(['/admin/aventuras']);
      return;
    }

    if (!this.idAventuraQuery) {
      return;
    }
    const idAventura = Number(this.idAventuraQuery);
    this.autorService.detenerPrevisualizacion(idAventura).subscribe();
    void this.router.navigate(['/autor/aventura', idAventura], { queryParams: { tab: 'contenido' } });
  }
}
