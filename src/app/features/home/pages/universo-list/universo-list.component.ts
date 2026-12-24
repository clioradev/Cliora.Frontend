import { Component, computed, inject, linkedSignal, signal, untracked } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IconoComponent } from '../../../../shared/components/icono/icono.component';
import { TextoRecortadoComponent } from '../../../../shared/components/texto-recortado/texto-recortado.component';
import { AnchoObservadoDirective } from '../../../../shared/directives/ancho-observado.directive';
import { PrecioPipe } from '../../../../shared/pipes/precio.pipe';
import { AuthService } from '../../../../core/auth/auth.service';
import { CarritoService } from '../../../tienda/data-access/carrito.service';
import { DesbloquearModalComponent } from '../../components/desbloquear-modal/desbloquear-modal.component';
import { ListadoInfantilComponent } from '../../components/listado-infantil/listado-infantil.component';
import { AlertaSpoilerComponent } from '../../components/alerta-spoiler/alerta-spoiler.component';
import { ReiniciarAventuraModalComponent } from '../../components/reiniciar-aventura-modal/reiniciar-aventura-modal.component';
import { NivelValoracion, ResenasModalComponent } from '../../components/resenas-modal/resenas-modal.component';
import { ValoracionModalComponent } from '../../components/valoracion-modal/valoracion-modal.component';
import { ContinuarService } from '../../data-access/continuar.service';
import { AgrupacionesComponent } from '../../components/agrupaciones/agrupaciones.component';
import { agrupar } from '../../models/agrupaciones';
import { UniversoService } from '../../data-access/universo.service';
import {
  Aventura,
  Campana,
  Universo,
} from '../../models/universo.model';

// Medidas de la estantería en rem (deben coincidir con universo-list.component.scss): ancho preferido
// del libro abierto, ancho de un lomo y separación entre elementos.
const ANCHO_LIBRO_ABIERTO_REM = 29;
const ANCHO_LOMO_REM = 2.75;
const SEPARACION_REM = 0.5;
// En móvil los lomos se apilan en vertical; ahí no manda el ancho sino no alargar demasiado la lista.
const LOMOS_MAXIMOS_MOVIL = 4;
const ANCHO_TABLET_PX = 768;

@Component({
  selector: 'app-universo-list',
  imports: [
    RouterLink,
    AgrupacionesComponent,
    ResenasModalComponent,
    ReiniciarAventuraModalComponent,
    ValoracionModalComponent,
    IconoComponent,
    TextoRecortadoComponent,
    AnchoObservadoDirective,
    PrecioPipe,
    ListadoInfantilComponent,
    AlertaSpoilerComponent,
    DesbloquearModalComponent,
  ],
  templateUrl: './universo-list.component.html',
  styleUrl: './universo-list.component.scss',
})
export class UniversoListComponent {
  private readonly universoService = inject(UniversoService);
  protected readonly continuar = inject(ContinuarService);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly autenticado = this.authService.isAuthenticated;
  protected readonly guardandoFavoritos = signal(new Set<number>());
  private readonly parametros = toSignal(inject(ActivatedRoute).queryParamMap);
  protected readonly carrito = inject(CarritoService);

  // Los hijos no ven la tienda; el infantil tiene además su propio listado, solo con imágenes.
  protected readonly esHijo = computed(() => this.authService.currentUser()?.esHijo ?? false);
  protected readonly esInfantil = computed(() => this.esHijo() && this.authService.currentUser()?.tipoUsuario === 'Infantil');
  protected readonly desbloqueando = signal(false);

  private readonly universosResource = rxResource({
    stream: () => this.universoService.getUniversos(),
    defaultValue: [] as Universo[],
  });
  protected readonly universos = this.universosResource.value;
  protected readonly loading = this.universosResource.isLoading;
  protected readonly error = computed(() => this.universosResource.error() !== undefined);

  protected readonly opinionesAbiertas = signal<{ nivel: NivelValoracion; id: number; titulo: string } | null>(null);
  protected readonly idAventuraAReiniciar = signal<number | null>(null);
  protected readonly idAventuraAValorar = signal<number | null>(null);

  protected readonly grupos = computed(() =>
    agrupar(
      this.universos(),
      this.autenticado(),
      u => this.esFavorito(u),
      this.continuar.destino()?.idAventura,
      this.esInfantil(),
    ),
  );
  protected readonly grupo = computed(() => {
    const clave = this.parametros()?.get('grupo');
    return clave && clave !== 'continuar' ? this.grupos().find(g => g.clave === clave) : undefined;
  });
  protected readonly searchTerm = linkedSignal({
    source: () => this.parametros()?.get('grupo'),
    computation: () => '',
  });

  private readonly indicesAventura = signal(new Map<number, number>());
  private readonly anchosEstanteria = signal(new Map<number, number>());

  /** Pulgares tocados en esta visita; mandan sobre lo que vino del servidor. */
  private readonly favoritosPulsados = signal(new Map<number, boolean>());

  // No mover el universo al cambiar el pulgar en el listado general.
  private readonly favoritosParaOrden = linkedSignal({
    source: () => ({ universos: this.universos(), termino: this.searchTerm(), ruta: this.parametros() }),
    computation: ({ universos }) =>
      untracked(() => new Set(universos.filter((u) => this.esFavorito(u)).map((u) => u.idUniverso))),
  });

  protected readonly favoritosInfantiles = computed(() =>
    new Set(this.universos().filter(u => this.esFavorito(u)).map(u => u.idUniverso)),
  );

  protected esFavorito(universo: Universo): boolean {
    return this.favoritosPulsados().get(universo.idUniverso) ?? universo.esFavorito;
  }

  protected readonly filteredUniversos = computed(() => {
    const termino = this.searchTerm().trim().toLocaleLowerCase();
    const grupo = this.grupo();
    if (!grupo) return [];
    const lista = grupo.clave === 'novedades'
      ? grupo.universos
      : this.ordenarUniversos(grupo.universos, this.favoritosParaOrden());
    if (!termino) return lista;
    return lista
      .map((universo) => this.filtrarUniverso(universo, termino))
      .filter((universo): universo is Universo => universo !== null);
  });

  protected aventuraActual(campana: Campana): Aventura {
    return campana.aventuras[this.indiceActual(campana)];
  }

  protected irAIndice(campana: Campana, indice: number): void {
    this.establecerIndice(campana, indice);
  }

  protected irAAventura(campana: Campana, aventura: Aventura): void {
    const indice = campana.aventuras.findIndex((a) => a.idAventura === aventura.idAventura);
    if (indice !== -1) {
      this.irAIndice(campana, indice);
    }
  }

  protected aventurasAnteriores(campana: Campana): Aventura[] {
    const indice = this.indiceActual(campana);
    return campana.aventuras.slice(indice - this.repartoLomos(campana).anteriores, indice);
  }

  protected aventurasSiguientes(campana: Campana): Aventura[] {
    const indice = this.indiceActual(campana);
    return campana.aventuras.slice(indice + 1, indice + 1 + this.repartoLomos(campana).siguientes);
  }

  protected onAnchoEstanteria(campana: Campana, ancho: number): void {
    if (this.anchosEstanteria().get(campana.idCampana) === ancho) {
      return;
    }
    const mapa = new Map(this.anchosEstanteria());
    mapa.set(campana.idCampana, ancho);
    this.anchosEstanteria.set(mapa);
  }

  protected indiceActual(campana: Campana): number {
    const guardado = this.indicesAventura().get(campana.idCampana);
    if (guardado !== undefined && guardado >= 0 && guardado < campana.aventuras.length) {
      return guardado;
    }
    return this.indiceInicial(campana);
  }

  protected anadirAventuraAlCarrito(campana: Campana, aventura: Aventura): void {
    this.carrito.anadirAventuraConAnteriores(campana, aventura);
  }

  protected anadirCampanaAlCarrito(campana: Campana): void {
    this.carrito.anadirCampanaEntera(campana);
  }

  /** «las 4 aventuras que te faltan»: lo que cubre el precio de la campaña (solo lo que aún no tienes). */
  protected pendientesCampana(campana: Campana): string {
    const n = campana.aventuras.filter((a) => a.bloqueada).length;
    return n === 1 ? 'la aventura que te falta' : `las ${n} aventuras que te faltan`;
  }

  // Una aventura también está "en el carrito" si va dentro de su campaña entera.
  protected enCarrito(campana: Campana, aventura: Aventura): boolean {
    return this.carrito.contieneCampana(campana.idCampana) || this.carrito.contieneAventura(aventura.idAventura);
  }

  /** Posición en la campaña, para numerar los lomos: «2». */
  protected numeroEnCampana(campana: Campana, aventura: Aventura): number {
    return campana.aventuras.findIndex((a) => a.idAventura === aventura.idAventura) + 1;
  }

  /** «1 de 5 · Gratis · 1 h 58 min»: qué lugar ocupa, si hay que pagarla y cuánto dura. */
  protected resumenAventura(campana: Campana, aventura: Aventura): string {
    const partes = [`${this.numeroEnCampana(campana, aventura)} de ${campana.aventuras.length}`];
    if (aventura.esLibro) {
      // Independiente de las aventuras de la campaña: no hace falta para seguirlas.
      partes.push('Libro independiente');
    }
    if (aventura.comprada) {
      partes.push('Comprada');
    } else if (aventura.precio === null && !aventura.requiereSuscripcion) {
      partes.push('Gratis');
    }
    if (aventura.duracion !== null) {
      partes.push(duracionTexto(aventura.duracion));
    }
    return partes.join(' · ');
  }

  protected hueCaratula(aventura: Aventura): number {
    return (aventura.idAventura * 47) % 360;
  }

  // Estado de juego de la aventura (independiente de si es un libro): verde si se puede jugar o
  // continuar (incluye "Abandonada", que se puede reiniciar), rojo si hay que completar antes las
  // aventuras anteriores de la campaña, azul si ya está finalizada.
  protected estadoAventura(aventura: Aventura): 'jugable' | 'bloqueada' | 'finalizada' {
    if (aventura.estadoPartida === 'Finalizada') {
      return 'finalizada';
    }
    if (aventura.estadoPartida !== null || aventura.puedeEmpezarPartida) {
      return 'jugable';
    }
    return 'bloqueada';
  }

  protected onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected alternarFavorito(universo: Universo): void {
    const id = universo.idUniverso;
    if (this.guardandoFavoritos().has(id)) return;
    this.guardandoFavoritos.update(ids => new Set(ids).add(id));
    const esFavorito = !this.esFavorito(universo);
    this.establecerFavorito(universo.idUniverso, esFavorito);
    this.universoService.marcarFavorito(universo.idUniverso, esFavorito).subscribe({
      next: () => {
        this.finFavorito(id);
        if (!esFavorito && this.parametros()?.get('grupo') === 'favoritos' && !this.grupo()) {
          void this.router.navigate([], { queryParams: { grupo: null }, queryParamsHandling: 'merge', replaceUrl: true });
        }
      },
      error: () => {
        this.establecerFavorito(id, !esFavorito);
        this.finFavorito(id);
      },
    });
  }

  private finFavorito(id: number): void {
    this.guardandoFavoritos.update(ids => {
      const pendientes = new Set(ids);
      pendientes.delete(id);
      return pendientes;
    });
  }

  private establecerFavorito(idUniverso: number, esFavorito: boolean): void {
    this.favoritosPulsados.update((mapa) => new Map(mapa).set(idUniverso, esFavorito));
  }

  protected verOpiniones(nivel: NivelValoracion, id: number, titulo: string): void {
    this.opinionesAbiertas.set({ nivel, id, titulo });
  }

  protected recargarUniversos(): void {
    this.universosResource.reload();
  }

  protected reiniciarAventura(idAventura: number): void {
    this.idAventuraAReiniciar.set(idAventura);
  }

  protected onReiniciarCerrado(): void {
    this.idAventuraAReiniciar.set(null);
  }

  protected onAventuraReiniciada(): void {
    this.idAventuraAReiniciar.set(null);
    this.recargarUniversos();
  }

  protected valorarAventura(idAventura: number): void {
    this.idAventuraAValorar.set(idAventura);
  }

  protected onValoracionCerrada(): void {
    this.idAventuraAValorar.set(null);
  }

  // Cuántos lomos caben junto al libro abierto y cómo se reparten: primero a partes iguales a cada
  // lado y, si en un lado no hay tantas aventuras, el sitio sobrante se da al otro lado.
  private repartoLomos(campana: Campana): { anteriores: number; siguientes: number } {
    const indice = this.indiceActual(campana);
    const disponiblesAntes = indice;
    const disponiblesDespues = campana.aventuras.length - 1 - indice;

    const huecos = this.huecosLomos(campana);
    let anteriores = Math.min(disponiblesAntes, Math.floor(huecos / 2));
    const siguientes = Math.min(disponiblesDespues, huecos - anteriores);
    anteriores = Math.min(disponiblesAntes, huecos - siguientes);
    return { anteriores, siguientes };
  }

  private huecosLomos(campana: Campana): number {
    if (window.innerWidth <= ANCHO_TABLET_PX) {
      return LOMOS_MAXIMOS_MOVIL;
    }

    const ancho = this.anchosEstanteria().get(campana.idCampana);
    if (ancho === undefined) {
      return LOMOS_MAXIMOS_MOVIL;
    }

    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const libre = ancho - ANCHO_LIBRO_ABIERTO_REM * rem;
    return Math.max(0, Math.floor(libre / ((ANCHO_LOMO_REM + SEPARACION_REM) * rem)));
  }

  private establecerIndice(campana: Campana, indice: number): void {
    if (indice < 0 || indice >= campana.aventuras.length) {
      return;
    }

    const mapa = new Map(this.indicesAventura());
    mapa.set(campana.idCampana, indice);
    this.indicesAventura.set(mapa);
  }

  // Tres bloques: favoritos, el resto y, al final, los que ya tienen todas las aventuras terminadas
  // (aunque tengan pulgar). Dentro de cada bloque, a un hijo le salen primero los de su edad, luego
  // los de edades inferiores y después los de superiores; después, los empezados con aventuras
  // pendientes y por último la última aventura publicada.
  private ordenarUniversos(universos: Universo[], favoritos: Set<number>): Universo[] {
    return [...universos].sort((a, b) => {
      const bloque = this.bloqueOrden(a, favoritos) - this.bloqueOrden(b, favoritos);
      if (bloque !== 0) {
        return bloque;
      }

      const edad = a.ordenEdad - b.ordenEdad;
      if (edad !== 0) {
        return edad;
      }

      const prioridad = Number(this.estaEmpezadoConPendientes(b)) - Number(this.estaEmpezadoConPendientes(a));
      if (prioridad !== 0) {
        return prioridad;
      }

      const criterio = this.marcaTiempo(b.fechaPublicacion) - this.marcaTiempo(a.fechaPublicacion);
      return criterio !== 0 ? criterio : b.idUniverso - a.idUniverso;
    });
  }

  private bloqueOrden(universo: Universo, favoritos: Set<number>): number {
    if (this.estaTerminado(universo)) {
      return 2;
    }
    return favoritos.has(universo.idUniverso) ? 0 : 1;
  }

  private estaTerminado(universo: Universo): boolean {
    const aventuras = universo.campanas.flatMap((c) => c.aventuras);
    return aventuras.length > 0 && aventuras.every((a) => a.estadoPartida === 'Finalizada');
  }

  private estaEmpezadoConPendientes(universo: Universo): boolean {
    const aventuras = universo.campanas.flatMap((c) => c.aventuras);
    return (
      aventuras.some((a) => a.estadoPartida !== null) && aventuras.some((a) => a.estadoPartida !== 'Finalizada')
    );
  }

  private marcaTiempo(fecha: string | null): number {
    return fecha ? new Date(fecha).getTime() : 0;
  }

  private filtrarUniverso(universo: Universo, termino: string): Universo | null {
    const campanas: Campana[] = [];
    for (const campana of universo.campanas) {
      const coincide = universo.titulo.toLocaleLowerCase().includes(termino)
        || campana.titulo.toLocaleLowerCase().includes(termino);
      if (coincide) {
        campanas.push(campana);
        continue;
      }
      if (campana.alertaSpoiler) continue;
      const aventuras = campana.aventuras.filter(a => a.titulo.toLocaleLowerCase().includes(termino));
      if (aventuras.length === 0) {
        continue;
      }
      campanas.push(aventuras.length === campana.aventuras.length ? campana : { ...campana, aventuras });
    }

    return campanas.length > 0 ? { ...universo, campanas } : null;
  }

  private indiceInicial(campana: Campana): number {
    const enCurso = campana.aventuras.findIndex((a) => a.estadoPartida === 'En curso');
    if (enCurso !== -1) {
      return enCurso;
    }

    const jugable = campana.aventuras.findIndex((a) => a.puedeEmpezarPartida);
    if (jugable !== -1) {
      return jugable;
    }

    // Lo siguiente que le falta por leer (p. ej. la 2, de pago, tras terminar la 1 gratis), no la última.
    const pendiente = campana.aventuras.findIndex((a) => a.estadoPartida !== 'Finalizada');
    if (pendiente !== -1) {
      return pendiente;
    }

    return Math.max(campana.aventuras.length - 1, 0);
  }
}

function duracionTexto(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) {
    return `${resto} min`;
  }
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}
