import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { map, Observable, of, switchMap } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncAction } from '../../../../core/utils/async-action';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { SuscripcionService } from '../../../tienda/data-access/suscripcion.service';
import { PartidaService } from '../../data-access/partida.service';
import { UniversoService } from '../../data-access/universo.service';
import { Aventura } from '../../models/universo.model';

/**
 * Al tocar una aventura premium sin acceso: ofrece la prueba o lleva a las suscripciones. Con la prueba
 * activada, «Continuar» abre la aventura que se quería leer.
 */
@Component({
  selector: 'app-desbloquear-modal',
  imports: [ModalComponent, RouterLink],
  templateUrl: './desbloquear-modal.component.html',
  styleUrl: './desbloquear-modal.component.scss',
})
export class DesbloquearModalComponent {
  private readonly suscripcionService = inject(SuscripcionService);
  private readonly universoService = inject(UniversoService);
  private readonly partidaService = inject(PartidaService);
  private readonly router = inject(Router);

  /** La que se quería leer. */
  readonly aventura = input.required<Aventura>();

  readonly cerrado = output<void>();
  /**
   * La prueba se ha activado y se sigue en la misma pantalla: hay que recargar sus datos. Lleva la aventura
   * ya con acceso si se ha pulsado «Continuar» pero no se puede abrir (p. ej. falta terminar la anterior).
   */
  readonly desbloqueado = output<Aventura | undefined>();

  private readonly estadoResource = rxResource({ stream: () => this.suscripcionService.obtenerEstadoPrueba() });
  // value() lanza una excepción si la consulta ha fallado.
  protected readonly estado = computed(() => (this.estadoResource.hasValue() ? this.estadoResource.value() : undefined));
  protected readonly cargando = this.estadoResource.isLoading;

  protected readonly vinculado = inject(AuthService).currentUser()?.esHijo;
  protected readonly activada = signal(false);

  private readonly activarAction = asyncAction(() => this.suscripcionService.activarPrueba(), {
    onSuccess: () => this.activada.set(true),
    resolveErrorMessage: mensajeError,
  });
  protected readonly activando = this.activarAction.loading;
  protected readonly error = this.activarAction.error;

  protected activar(): void {
    this.activarAction.run();
  }

  private readonly continuarAction = asyncAction(
    () =>
      // Se vuelve a pedir: con el acceso recién abierto cambia lo que se puede hacer con ella.
      this.universoService.getUniversos().pipe(
        map((universos) =>
          universos
            .flatMap((u) => u.campanas.flatMap((c) => c.aventuras))
            .find((a) => a.idAventura === this.aventura().idAventura),
        ),
        switchMap((aventura) => this.nodoParaLeer(aventura).pipe(map((idNodo) => ({ aventura, idNodo })))),
      ),
    {
      onSuccess: ({ aventura, idNodo }) => {
        if (idNodo === null) {
          this.desbloqueado.emit(aventura);
          this.cerrado.emit();
          return;
        }
        void this.router.navigate(['/partida', idNodo], { queryParams: { idAventura: this.aventura().idAventura } });
      },
      defaultErrorMessage: 'No se ha podido abrir la aventura. Inténtalo de nuevo.',
    },
  );
  protected readonly continuando = this.continuarAction.loading;
  protected readonly errorContinuar = this.continuarAction.error;

  protected continuar(): void {
    this.continuarAction.run();
  }

  /** La página por la que iba o la primera si es nueva; null si todavía no se puede leer. */
  private nodoParaLeer(aventura: Aventura | undefined): Observable<number | null> {
    if (aventura && !aventura.bloqueada) {
      if (aventura.estadoPartida === 'En curso') {
        return of(aventura.idNodoActual);
      }
      if (aventura.puedeEmpezarPartida && aventura.idVersionAventura) {
        return this.partidaService.empezar(aventura.idVersionAventura).pipe(map((r) => r.idNodoActual));
      }
    }
    return of(null);
  }

  protected cerrar(): void {
    // A medias no se cierra: la prueba o la partida se crearían igualmente sin que se viera.
    if (this.activando() || this.continuando()) {
      return;
    }
    if (this.activada()) {
      this.desbloqueado.emit(undefined);
    }
    this.cerrado.emit();
  }
}

function mensajeError(err: unknown): string {
  if (err instanceof HttpErrorResponse && err.status === 429) {
    return 'Demasiados intentos. Espera un minuto.';
  }
  if (err instanceof HttpErrorResponse && Array.isArray(err.error) && typeof err.error[0] === 'string') {
    return err.error[0];
  }
  return 'No se ha podido desbloquear.';
}
