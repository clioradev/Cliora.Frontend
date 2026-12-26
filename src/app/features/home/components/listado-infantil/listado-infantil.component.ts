import { afterRenderEffect, Component, computed, ElementRef, inject, input, output, signal, viewChildren } from '@angular/core';
import { Router } from '@angular/router';
import { concatMap } from 'rxjs';
import { asyncAction } from '../../../../core/utils/async-action';
import { IconoComponent } from '../../../../shared/components/icono/icono.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { PartidaService } from '../../data-access/partida.service';
import { Aventura, Universo } from '../../models/universo.model';
import { AlertaSpoilerComponent } from '../alerta-spoiler/alerta-spoiler.component';
import { DesbloquearModalComponent } from '../desbloquear-modal/desbloquear-modal.component';

/** Aventura terminada que se quiere volver a leer. */
interface VolverALeer {
  aventura: Aventura;
  /** Hay aventuras posteriores de la campaña con avance, que el reinicio borra. */
  pierdePosteriores: boolean;
}

type EstadoInfantil = 'jugable' | 'terminada' | 'candado' | 'espera';

/**
 * Listado de los perfiles infantiles: sin textos largos, solo carátulas grandes. Al tocar
 * un universo se ven sus campañas y aventuras con imagen; las que se pueden jugar, iluminadas, y las
 * que esperan a la suscripción, con un candado infantil.
 */
@Component({
  selector: 'app-listado-infantil',
  imports: [IconoComponent, AlertaSpoilerComponent, DesbloquearModalComponent, ModalComponent],
  templateUrl: './listado-infantil.component.html',
  styleUrl: './listado-infantil.component.scss',
})
export class ListadoInfantilComponent {
  private readonly router = inject(Router);
  private readonly partidaService = inject(PartidaService);

  readonly favoritos = input.required<ReadonlySet<number>>();
  readonly guardando = input.required<ReadonlySet<number>>();
  readonly favorito = output<Universo>();
  readonly universos = input.required<Universo[]>();
  /** Se ha desbloqueado algo: hay que recargar el listado. */
  readonly cambiado = output<void>();

  /** Aventura que se acaba de terminar: se abre su universo por su campaña. */
  readonly aventuraTerminada = input<number | null>(null);

  /** `undefined` mientras el lector no elija: hasta entonces manda la aventura terminada, si la hay. */
  private readonly idUniversoAbierto = signal<number | null | undefined>(undefined);
  protected readonly universoAbierto = computed(() => {
    const id = this.idUniversoAbierto();
    return (
      this.universos().find((u) =>
        id === undefined ? this.indiceCampana(u, this.aventuraTerminada()) !== -1 : u.idUniverso === id,
      ) ?? null
    );
  });

  private readonly campanas = viewChildren<ElementRef<HTMLElement>>('campana');
  private colocado = false;

  constructor() {
    // Se llega desde el final de la lectura, con la página bajada. Solo una vez: recargar no debe moverla.
    afterRenderEffect(() => {
      const universo = this.universoAbierto();
      const campanas = this.campanas();
      if (this.colocado || this.aventuraTerminada() === null || !universo || !campanas.length) {
        return;
      }
      this.colocado = true;
      const indice = this.indiceCampana(universo, this.aventuraTerminada());
      if (indice > 0) {
        campanas[indice].nativeElement.scrollIntoView();
      } else {
        window.scrollTo({ top: 0 });
      }
    });
  }

  private indiceCampana(universo: Universo, idAventura: number | null): number {
    return universo.campanas.findIndex((c) => c.aventuras.some((a) => a.idAventura === idAventura));
  }

  /** Aventura premium que se ha tocado sin tener acceso. */
  protected readonly desbloqueando = signal<Aventura | null>(null);
  /** Aventura que espera a la anterior: se le da un aviso breve en vez de no hacer nada. */
  protected readonly avisoEspera = signal<number | null>(null);

  protected abrir(universo: Universo): void {
    this.idUniversoAbierto.set(universo.idUniverso);
    this.avisoEspera.set(null);
  }

  protected volver(): void {
    this.idUniversoAbierto.set(null);
  }

  /** La carátula del universo; si no tiene, la de su primera aventura. */
  protected portada(universo: Universo): string | null {
    return universo.imagenUrl ?? universo.campanas.flatMap((c) => c.aventuras).find((a) => a.caratulaUrl)?.caratulaUrl ?? null;
  }

  protected estado(aventura: Aventura): EstadoInfantil {
    if (aventura.requiereSuscripcion) {
      return 'candado';
    }
    if (aventura.estadoPartida === 'Finalizada') {
      return 'terminada';
    }
    return aventura.estadoPartida !== null || aventura.puedeEmpezarPartida ? 'jugable' : 'espera';
  }

  // Sin pasar por la portada: la que está a medias sigue donde se quedó y la nueva empieza ya. La
  // terminada (o abandonada) solo pide confirmación si la campaña tiene orden de lectura.
  protected tocar(aventura: Aventura): void {
    switch (this.estado(aventura)) {
      case 'candado':
        this.desbloqueando.set(aventura);
        break;
      case 'espera':
        this.avisoEspera.set(aventura.idAventura);
        break;
      default:
        if (aventura.estadoPartida === 'En curso' && aventura.idNodoActual) {
          this.irAPartida(aventura.idNodoActual, aventura);
        } else if (aventura.estadoPartida !== null) {
          this.releer(aventura);
        } else if (aventura.idVersionAventura) {
          this.empezarAction.run(aventura, false);
        }
    }
  }

  protected readonly volverALeer = signal<VolverALeer | null>(null);

  private readonly empezarAction = asyncAction(
    (aventura: Aventura, reiniciar: boolean) => {
      const empezar = this.partidaService.empezar(aventura.idVersionAventura!);
      return reiniciar
        ? this.partidaService.reiniciarAventura(aventura.idAventura).pipe(concatMap(() => empezar))
        : empezar;
    },
    {
      onSuccess: (respuesta, aventura) => {
        this.volverALeer.set(null);
        this.irAPartida(respuesta.idNodoActual, aventura);
      },
      defaultErrorMessage: 'No se ha podido abrir la aventura.',
    },
  );
  protected readonly empezando = this.empezarAction.loading;
  protected readonly errorEmpezar = this.empezarAction.error;

  protected confirmarVolverALeer(): void {
    const volver = this.volverALeer();
    if (volver?.aventura.idVersionAventura) {
      this.empezarAction.run(volver.aventura, true);
    }
  }

  private irAPartida(idNodo: number, aventura: Aventura): void {
    void this.router.navigate(['/partida', idNodo], { queryParams: { idAventura: aventura.idAventura } });
  }

  private releer(aventura: Aventura): void {
    const campana = this.universoAbierto()?.campanas.find((c) => c.aventuras.some((a) => a.idAventura === aventura.idAventura));
    if (campana?.aventurasIndependientes) {
      if (aventura.idVersionAventura) {
        this.empezarAction.run(aventura, true);
      }
      return;
    }
    const indice = campana?.aventuras.findIndex((a) => a.idAventura === aventura.idAventura) ?? -1;
    const posteriores = campana?.aventuras.slice(indice + 1) ?? [];
    this.volverALeer.set({ aventura, pierdePosteriores: posteriores.some((a) => a.estadoPartida !== null) });
  }

  protected onDesbloqueado(aventura: Aventura | undefined): void {
    this.cambiado.emit();
    // No se ha podido abrir sin más: se responde como si se tocara ya con acceso (avisar o preguntar).
    if (aventura) {
      this.tocar(aventura);
    }
  }
}
