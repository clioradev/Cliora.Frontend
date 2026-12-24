import { computed, inject, Injectable } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { PartidaService } from './partida.service';

@Injectable({ providedIn: 'root' })
export class ContinuarService {
  private readonly authService = inject(AuthService);
  private readonly partidaService = inject(PartidaService);
  private readonly router = inject(Router);

  readonly navegacion = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(() => Date.now()),
    ),
    { initialValue: 0 },
  );

  private readonly continuarResource = rxResource({
    params: () => (this.authService.isAuthenticated() ? { tick: this.navegacion() } : undefined),
    stream: () => this.partidaService.obtenerContinuar(),
  });

  readonly destino = computed(() =>
    this.continuarResource.hasValue() ? this.continuarResource.value() : null,
  );
  continuar(): void {
    const destino = this.destino();
    if (!destino) {
      return;
    }
    void this.router.navigate(['/partida', destino.idNodo], {
      queryParams: { idAventura: destino.idAventura },
    });
  }
}
