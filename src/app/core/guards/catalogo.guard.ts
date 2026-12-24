import { DOCUMENT, inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

export function modoCatalogo(): string | undefined {
  return inject(DOCUMENT).querySelector<HTMLMetaElement>('meta[name="cliora-catalogo"]')?.content;
}

export function admitePerfil(modo: string | undefined, infantil: boolean): boolean {
  return !modo || modo === 'perfil' || modo === (infantil ? 'kids' : 'general');
}

// Solo decide la navegación. La API contrasta cada recurso con el perfil persistido.
export const catalogoGuard: CanActivateFn = () => {
  const modo = modoCatalogo();
  const usuario = inject(AuthService).currentUser();
  return (
    (usuario && admitePerfil(modo, usuario.esInfantil)) ||
    inject(Router).createUrlTree(['/perfiles'])
  );
};
