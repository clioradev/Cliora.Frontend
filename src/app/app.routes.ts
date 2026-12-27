import { Routes } from '@angular/router';
import { ShellComponent } from './layout/shell/shell.component';
import { catalogoGuard } from './core/guards/catalogo.guard';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { rolGuard } from './core/guards/rol.guard';
import { LecturaAbiertaService } from './features/home/data-access/lectura-abierta.service';
import { PartidaService } from './features/home/data-access/partida.service';

export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      // Textos legales: abiertos a todos, con o sin sesión.
      { path: 'legal', redirectTo: 'legal/aviso', pathMatch: 'full' },
      {
        path: 'legal/:seccion',
        loadComponent: () => import('./features/legal/pages/legal/legal.component').then((m) => m.LegalComponent),
      },
      // El registro ha crecido demasiado para la modal del portal: va en su propia página, con la
      // misma URL. Tiene que ir antes de 'bienvenida' para que no la capture esa ruta.
      {
        path: 'bienvenida/registro',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/public/pages/registro/registro.component').then((m) => m.RegistroComponent),
      },
      {
        path: 'bienvenida',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/public/pages/portal/portal.component').then((m) => m.PortalComponent),
        children: [
          {
            path: 'login',
            loadComponent: () =>
              import('./features/public/pages/login/login.component').then((m) => m.LoginComponent),
          },
          {
            path: 'confirmar-registro',
            loadComponent: () =>
              import('./features/public/pages/confirmar-registro/confirmar-registro.component').then(
                (m) => m.ConfirmarRegistroComponent,
              ),
          },
          {
            path: 'olvido-contrasena',
            loadComponent: () =>
              import('./features/public/pages/olvido-contrasena/olvido-contrasena.component').then(
                (m) => m.OlvidoContrasenaComponent,
              ),
          },
          {
            path: 'restablecer-contrasena',
            loadComponent: () =>
              import('./features/public/pages/restablecer-contrasena/restablecer-contrasena.component').then(
                (m) => m.RestablecerContrasenaComponent,
              ),
          },
          {
            path: 'hasta-pronto',
            loadComponent: () =>
              import('./features/public/pages/hasta-pronto/hasta-pronto.component').then((m) => m.HastaProntoComponent),
          },
        ],
      },
      // Leer sin cuenta una aventura de la página de inicio: las pantallas de siempre, con la partida en el navegador.
      {
        path: 'probar',
        canActivate: [guestGuard],
        providers: [{ provide: PartidaService, useExisting: LecturaAbiertaService }],
        children: [
          {
            path: 'partida/:idNodo',
            data: { sinCuenta: true },
            loadComponent: () => import('./features/home/pages/partida/partida.component').then((m) => m.PartidaComponent),
          },
          {
            path: 'final/:idFinal',
            data: { sinCuenta: true },
            loadComponent: () => import('./features/home/pages/final/final.component').then((m) => m.FinalComponent),
          },
        ],
      },
      {
        path: 'cliora',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/informacion/pages/cliora/cliora.component').then((m) => m.ClioraComponent),
      },
      {
        path: 'perfiles',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/perfiles/pages/perfiles/perfiles.component').then((m) => m.PerfilesComponent),
      },
      {
        path: 'escribir',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/informacion/pages/escribir/escribir.component').then((m) => m.EscribirComponent),
      },
      {
        path: 'sugerencias',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/informacion/pages/sugerencias/sugerencias.component').then((m) => m.SugerenciasComponent),
      },
      {
        path: 'configuracion',
        canActivate: [authGuard],
        children: [
          { path: '', redirectTo: 'preferencias', pathMatch: 'full' },
          {
            path: 'cuenta',
            loadComponent: () =>
              import('./features/configuracion/pages/cuenta/cuenta.component').then((m) => m.CuentaComponent),
          },
          {
            path: 'preferencias',
            loadComponent: () =>
              import('./features/configuracion/pages/configuracion/configuracion.component').then(
                (m) => m.ConfiguracionComponent,
              ),
          },
          {
            path: 'contrasena',
            loadComponent: () =>
              import('./features/configuracion/pages/cambiar-password/cambiar-password.component').then(
                (m) => m.CambiarPasswordComponent,
              ),
          },
        ],
      },
      {
        path: 'suscripciones',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/configuracion/components/suscripciones-cuenta/suscripciones-cuenta.component').then(
            (m) => m.SuscripcionesCuentaComponent,
          ),
      },
      {
        path: 'autor',
        canActivate: [authGuard, rolGuard('Autor')],
        loadChildren: () => import('./features/autor/autor.routes').then((m) => m.AUTOR_ROUTES),
      },
      {
        path: 'admin',
        canActivate: [authGuard, rolGuard('Administrador')],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
      {
        path: '',
        canActivate: [authGuard],
        canActivateChild: [catalogoGuard],
        loadChildren: () => import('./features/home/home.routes').then((m) => m.HOME_ROUTES),
      },
    ],
  },
];
