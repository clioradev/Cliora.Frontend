import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { destinoSeguro } from '../utils/volver';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated()) {
    return true;
  }

  // Quien llega a la portada sin sesión ve la bienvenida tal cual, sin el formulario encima: primero
  // tiene que entender qué es Cliora. A cualquier otra página (la vuelta del pago, un enlace a una
  // aventura) se le pide entrar y, al hacerlo, vuelve justo ahí.
  const volver = destinoSeguro(state.url);
  if (volver === null || volver === '/') {
    return router.createUrlTree(['/bienvenida']);
  }
  return router.createUrlTree(['/bienvenida/login'], { queryParams: { volver } });
};
