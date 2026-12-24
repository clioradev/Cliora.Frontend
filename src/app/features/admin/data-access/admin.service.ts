import { HttpClient, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url.token';
import { Usuario } from '../../../core/auth/usuario.model';
import {
  AventuraAdmin,
  CambioTexto,
  CatTipoUniversoAdmin,
  EstadisticasAdmin,
  GuardarCatTipoUniversoRequest,
  GuardarPrecioRequest,
  PublicacionAdmin,
  ParametroAdmin,
  PrecioAventuraAdmin,
  AjustarAventurasGratisRequest,
  MovimientoAventuraGratis,
  PerfilImpresion,
  Rol,
  SolicitudPublicacionAdmin,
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

  obtenerMovimientosAventurasGratis(idUsuario: number): Observable<MovimientoAventuraGratis[]> {
    return this.http.get<MovimientoAventuraGratis[]>(`${this.baseUrl}/Admin/Usuario/${idUsuario}/AventurasGratis`);
  }

  ajustarAventurasGratis(idUsuario: number, dto: AjustarAventurasGratisRequest): Observable<UsuarioAdmin> {
    return this.http.post<UsuarioAdmin>(`${this.baseUrl}/Admin/Usuario/${idUsuario}/AventurasGratis`, dto);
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
    precio: GuardarPrecioRequest,
    nuevaVersion = false,
  ): Observable<PublicacionAdmin> {
    return this.http.post<PublicacionAdmin>(
      `${this.baseUrl}/Admin/VersionAventura/${idVersionAventura}/Publicar`,
      precio,
      { params: nuevaVersion ? { nuevaVersion: true } : {} },
    );
  }

  obtenerPrecios(): Observable<PrecioAventuraAdmin[]> {
    return this.http.get<PrecioAventuraAdmin[]>(`${this.baseUrl}/Admin/Precio`);
  }

  guardarPrecio(idAventura: number, precio: GuardarPrecioRequest): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/Admin/Aventura/${idAventura}/Precio`, precio);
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
