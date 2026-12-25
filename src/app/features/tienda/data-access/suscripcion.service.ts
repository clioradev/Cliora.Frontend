import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url.token';
import { EstadoPruebaHijo, EstadoSuscripciones, PlanSuscripcion } from '../models/suscripcion.model';

/** Suscripción y pruebas de la cuenta principal, compartidas con sus perfiles. */
@Injectable({ providedIn: 'root' })
export class SuscripcionService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  obtenerEstado(): Observable<EstadoSuscripciones> {
    return this.http.get<EstadoSuscripciones>(`${this.baseUrl}/Suscripcion`);
  }

  /** Alta: devuelve la página de pago. Cambio de un plan vigente: ya queda aplicado (urlPago null). */
  suscribir(plan: PlanSuscripcion, anual: boolean): Observable<{ urlPago: string | null }> {
    return this.http.post<{ urlPago: string | null }>(`${this.baseUrl}/Suscripcion`, { plan, anual });
  }

  /** Al volver de la página de pago de Stripe. */
  confirmarPago(idSesion: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Suscripcion/Confirmar/${encodeURIComponent(idSesion)}`, {});
  }

  cancelarRenovacion(idSuscripcion: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Suscripcion/${idSuscripcion}/Cancelar`, {});
  }

  /** Desde el perfil de un hijo. */
  obtenerEstadoPrueba(): Observable<EstadoPruebaHijo> {
    return this.http.get<EstadoPruebaHijo>(`${this.baseUrl}/Suscripcion/Prueba`);
  }

  /** Desde el perfil de un hijo, con la contraseña del padre. */
  activarPrueba(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Suscripcion/Prueba`, {});
  }
}
