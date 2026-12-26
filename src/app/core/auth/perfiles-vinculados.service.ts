import { computed, inject, Injectable } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AuthService } from './auth.service';

/** Si la cuenta tiene más de un perfil: lo consultan la cabecera y el menú «Más». */
@Injectable({ providedIn: 'root' })
export class PerfilesVinculadosService {
  private readonly authService = inject(AuthService);

  // En su propia señal: renovar la sesión cambia el usuario, pero no hay que volver a pedir sus perfiles.
  private readonly idTitular = computed(() => {
    const usuario = this.authService.currentUser();
    return usuario && !usuario.esHijo ? usuario.idUsuario : undefined;
  });

  private readonly perfilesResource = rxResource({
    params: () => this.idTitular(),
    stream: () => this.authService.perfiles(),
  });

  readonly puedeCambiar = computed(() => {
    // Un perfil vinculado siempre tiene, al menos, el de la cuenta principal.
    if (this.authService.currentUser()?.esHijo) {
      return true;
    }
    return this.perfilesResource.hasValue() && this.perfilesResource.value().length > 1;
  });

  /** Tras añadir o dar de baja un perfil. */
  recargar(): void {
    this.perfilesResource.reload();
  }
}
