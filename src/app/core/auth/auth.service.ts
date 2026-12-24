import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, shareReplay, tap } from 'rxjs';
import { API_BASE_URL } from '../api/api-base-url.token';
import { LoginResponse } from './login-response.model';
import { DatosRegistro, PerfilFamilia, Usuario } from './usuario.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  private readonly _accessToken = signal<string | null>(null);
  private readonly _currentUser = signal<Usuario | null>(null);
  private refreshEnCurso: Observable<LoginResponse> | null = null;

  readonly accessToken = this._accessToken.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this._accessToken() !== null);
  readonly roles = computed(() => this._currentUser()?.roles ?? []);

  tieneRol(rol: string): boolean {
    return this.roles().includes(rol);
  }

  login(email: string, password: string, nombrePerfil?: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/Permiso/Login`, { email, password, nombrePerfil }, { withCredentials: true })
      .pipe(tap((response) => this.setSession(response)));
  }

  register(datos: DatosRegistro): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Permiso/Registrar`, datos);
  }

  perfiles(): Observable<PerfilFamilia[]> {
    return this.http.get<PerfilFamilia[]>(`${this.baseUrl}/Permiso/Perfiles`);
  }

  /** Deja el dispositivo en el perfil de un hijo (sesión larga). */
  entrarEnPerfil(idHijo: number): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/Permiso/Perfil/${idHijo}`, null, { withCredentials: true })
      .pipe(tap((response) => this.setSession(response)));
  }

  /** Desde el perfil de un hijo, vuelve al del padre con su contraseña. */
  volverAlPadre(password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/Permiso/VolverAlPadre`, { password }, { withCredentials: true })
      .pipe(tap((response) => this.setSession(response)));
  }

  /** Tras entrar: el selector de perfiles si el adulto tiene hijos; si no, el listado. */
  destinoTrasEntrar(): Observable<string> {
    if (this._currentUser()?.esHijo) {
      return of('/');
    }
    return this.perfiles().pipe(
      map((perfiles) => (perfiles.length > 1 ? '/perfiles' : '/')),
      catchError(() => of('/')),
    );
  }

  confirmarRegistro(email: string, codigo: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/Permiso/ConfirmarRegistro`, { email, codigo }, { withCredentials: true })
      .pipe(tap((response) => this.setSession(response)));
  }

  reenviarCodigoRegistro(email: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Permiso/ReenviarCodigoRegistro`, { email });
  }

  olvidoContrasena(email: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Permiso/OlvidoContrasena`, { email });
  }

  restablecerContrasena(token: string, nuevaPassword: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Permiso/RestablecerContrasena`, { token, nuevaPassword });
  }

  cambiarContrasena(passwordActual: string, passwordNueva: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Permiso/CambiarContrasena`, { passwordActual, passwordNueva });
  }

  logout(): Observable<void> {
    return this.http
      .post<void>(`${this.baseUrl}/Permiso/Logout`, null, { withCredentials: true })
      .pipe(tap(() => this.clearSession()));
  }

  /** Intenta restaurar sesión a partir de la cookie httpOnly. Nunca lanza. */
  tryRestoreSession(): Observable<boolean> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/Permiso/Refresh`, null, { withCredentials: true })
      .pipe(
        tap((response) => this.setSession(response)),
        map(() => true),
        catchError(() => {
          this.clearSession();
          return of(false);
        }),
      );
  }

  /**
   * Usado por el interceptor para el reintento tras un 401. Si llegan varios 401 a la vez (p. ej. tras
   * un rato leyendo sin tocar nada, la primera pantalla que se carga lanza varias peticiones), todas
   * esperan a la misma renovación: el refresh token se rota en cada uso, así que una segunda llamada
   * en paralelo llevaría el token ya revocado, fallaría y cerraría la sesión.
   */
  refresh(): Observable<LoginResponse> {
    this.refreshEnCurso ??= this.http
      .post<LoginResponse>(`${this.baseUrl}/Permiso/Refresh`, null, { withCredentials: true })
      .pipe(
        tap((response) => this.setSession(response)),
        finalize(() => (this.refreshEnCurso = null)),
        shareReplay(1),
      );
    return this.refreshEnCurso;
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._currentUser.set(null);
  }

  private setSession(response: LoginResponse): void {
    this._accessToken.set(response.accessToken);
    this._currentUser.set(response.usuario);
  }
}
