import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, output, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncAction } from '../../../../core/utils/async-action';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { SuscripcionService } from '../../../tienda/data-access/suscripcion.service';

/** Al tocar una aventura premium sin acceso: ofrece la prueba o lleva a las suscripciones. */
@Component({
  selector: 'app-desbloquear-modal',
  imports: [ModalComponent, RouterLink],
  templateUrl: './desbloquear-modal.component.html',
  styleUrl: './desbloquear-modal.component.scss',
})
export class DesbloquearModalComponent {
  private readonly suscripcionService = inject(SuscripcionService);

  readonly cerrado = output<void>();
  /** La prueba se ha activado: hay que recargar el listado. */
  readonly desbloqueado = output<void>();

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

  protected cerrar(): void {
    if (this.activada()) {
      this.desbloqueado.emit();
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
