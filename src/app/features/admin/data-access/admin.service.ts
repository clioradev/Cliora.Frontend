import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url.token';
import { Usuario } from '../../../core/auth/usuario.model';
import {
  AccesoAventuraAdmin,
  AventuraAdmin,
  CambioTexto,
  CatTipoUniversoAdmin,
  CuentaSuscripcionesAdmin,
  EstadisticasAdmin,
  GuardarCatTipoUniversoRequest,
  PublicacionAdmin,
  ParametroAdmin,
  PerfilImpresion,
  Rol,
  SolicitudPublicacionAdmin,
  SugerenciaAdmin,
  TextosAventura,
  UsuarioAdmin,
} from '../models/admin.model';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  buscarUsuarios(email: string): Observable<UsuarioAdmin[]> {
    return this.http.get<UsuarioAdmin[]>(`${this.baseUrl}/Admin/Usuario`, { params: { email } });
  }

  obtenerPerfilesImpresion(idUsuario: number): Observable<PerfilImpresion[]> {
    return this.http.get<PerfilImpresion[]>(`${this.baseUrl}/Admin/Usuario/${idUsuario}/Impresion`);
  }

  /** PDF de una aventura terminada por ese usuario (o hijo), tal como la vivió. */
  imprimirAventura(idUsuario: number, idAventura: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.baseUrl}/Admin/Usuario/${idUsuario}/Aventura/${idAventura}/Pdf`, {
      responseType: 'blob',
      observe: 'response',
    });
  }

  obtenerRoles(): Observable<Rol[]> {
    return this.http.get<Rol[]>(`${this.baseUrl}/Admin/Rol`);
  }

  anadirRol(idUsuario: number, idRol: number): Observable<Usuario> {
    return this.http.post<Usuario>(`${this.baseUrl}/Admin/Usuario/${idUsuario}/Rol/${idRol}`, {});
  }

  quitarRol(idUsuario: number, idRol: number): Observable<Usuario> {
    return this.http.delete<Usuario>(`${this.baseUrl}/Admin/Usuario/${idUsuario}/Rol/${idRol}`);
  }

  obtenerUniversosCategoria() {
    return this.http.get<{ id: number; titulo: string }[]>(`${this.baseUrl}/Admin/CatTipoUniverso/Universos`);
  }

  obtenerTiposUniverso(): Observable<CatTipoUniversoAdmin[]> {
    return this.http.get<CatTipoUniversoAdmin[]>(`${this.baseUrl}/Admin/CatTipoUniverso`);
  }

  crearTipoUniverso(request: GuardarCatTipoUniversoRequest): Observable<CatTipoUniversoAdmin> {
    return this.http.post<CatTipoUniversoAdmin>(`${this.baseUrl}/Admin/CatTipoUniverso`, request);
  }

  actualizarTipoUniverso(id: number, request: GuardarCatTipoUniversoRequest): Observable<CatTipoUniversoAdmin> {
    return this.http.put<CatTipoUniversoAdmin>(`${this.baseUrl}/Admin/CatTipoUniverso/${id}`, request);
  }

  eliminarTipoUniverso(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/Admin/CatTipoUniverso/${id}`);
  }

  obtenerSolicitudesPublicacion(): Observable<SolicitudPublicacionAdmin[]> {
    return this.http.get<SolicitudPublicacionAdmin[]>(`${this.baseUrl}/Admin/SolicitudPublicacion`);
  }

  /**
   * Si ya hay una versión publicada y la nueva no cambia los eventos, el back pasa los cambios a la
   * publicada (fusionada = true). Si los cambia, responde 409 con los motivos y solo se publica como
   * versión nueva repitiendo la llamada con nuevaVersion = true.
   */
  publicarVersion(
    idVersionAventura: number,
    nuevaVersion: boolean,
    esGratis: boolean,
  ): Observable<PublicacionAdmin> {
    return this.http.post<PublicacionAdmin>(
      `${this.baseUrl}/Admin/VersionAventura/${idVersionAventura}/Publicar`,
      {},
      { params: { nuevaVersion, esGratis } },
    );
  }

  obtenerAcceso(): Observable<AccesoAventuraAdmin[]> {
    return this.http.get<AccesoAventuraAdmin[]>(`${this.baseUrl}/Admin/Acceso`);
  }

  cambiarAcceso(idAventura: number, esGratis: boolean): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/Admin/Aventura/${idAventura}/Acceso`, esGratis);
  }

  cambiarPaginaInicio(idAventura: number, enPaginaInicio: boolean): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/Admin/Aventura/${idAventura}/PaginaInicio`, enPaginaInicio);
  }

  /** Cuentas principales con sus suscripciones y pruebas, en páginas de 50. */
  obtenerSuscripciones(email: string, pagina: number): Observable<CuentaSuscripcionesAdmin[]> {
    return this.http.get<CuentaSuscripcionesAdmin[]>(`${this.baseUrl}/Admin/Suscripciones`, { params: { email, pagina } });
  }

  /** De la más reciente a la más antigua, en páginas de 50. Con `revisada` vacío, todas. */
  obtenerSugerencias(busqueda: string, revisada: string, pagina: number): Observable<SugerenciaAdmin[]> {
    return this.http.get<SugerenciaAdmin[]>(`${this.baseUrl}/Admin/Sugerencia`, { params: { busqueda, revisada, pagina } });
  }

  marcarSugerencia(idSugerencia: number, revisada: boolean): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/Admin/Sugerencia/${idSugerencia}/Revisada`, revisada);
  }

  obtenerEstadisticas(): Observable<EstadisticasAdmin> {
    return this.http.get<EstadisticasAdmin>(`${this.baseUrl}/Admin/Estadisticas`);
  }

  obtenerParametros(): Observable<ParametroAdmin[]> {
    return this.http.get<ParametroAdmin[]>(`${this.baseUrl}/Admin/Parametro`);
  }

  guardarParametro(codigo: string, valor: number): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/Admin/Parametro/${codigo}`, { valor });
  }

  rechazarVersion(idVersionAventura: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/Admin/VersionAventura/${idVersionAventura}/Rechazar`, {});
  }

  previsualizarVersion(idVersionAventura: number): Observable<{ idNodoActual: number }> {
    return this.http.post<{ idNodoActual: number }>(
      `${this.baseUrl}/Admin/VersionAventura/${idVersionAventura}/Previsualizar`,
      {},
    );
  }

  detenerPrevisualizacionVersion(idVersionAventura: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/Admin/VersionAventura/${idVersionAventura}/Previsualizar`);
  }

  obtenerAventuras(): Observable<AventuraAdmin[]> {
    return this.http.get<AventuraAdmin[]>(`${this.baseUrl}/Admin/Aventura`);
  }

  eliminarAventura(idAventura: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/Admin/Aventura/${idAventura}`);
  }

  obtenerTextosAventura(idAventura: number): Observable<TextosAventura> {
    return this.http.get<TextosAventura>(`${this.baseUrl}/Admin/Aventura/${idAventura}/Textos`);
  }

  corregirTextosAventura(idAventura: number, cambios: CambioTexto[]): Observable<TextosAventura> {
    return this.http.put<TextosAventura>(`${this.baseUrl}/Admin/Aventura/${idAventura}/Textos`, { cambios });
  }
}
