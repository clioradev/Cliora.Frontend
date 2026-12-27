import { Usuario } from '../../../core/auth/usuario.model';
import { Suscripcion } from '../../tienda/models/suscripcion.model';

export interface Rol {
  idRol: number;
  nombre: string;
  descripcion: string | null;
}

export interface CatTipoUniversoAdmin {
  idsUniverso: number[];
  id: number;
  nombre: string;
  descripcion: string | null;
  /** Con grupo propio en la portada de adultos y en la infantil. */
  principal: boolean;
  principalInfantil: boolean;
  /** Cuántos universos tienen este tipo (se avisa antes de borrarlo). */
  numeroUniversos: number;
}

export interface GuardarCatTipoUniversoRequest {
  idsUniverso: number[];
  nombre: string;
  descripcion: string | null;
  /** Con grupo propio en la portada de adultos y en la infantil. */
  principal: boolean;
  principalInfantil: boolean;
}

export interface AventuraAdmin {
  idAventura: number;
  tituloAventura: string;
  tieneCaratula: boolean;
  caratulaUrl: string | null;
  tituloCampana: string;
  tituloUniverso: string;
  emailAutor: string | null;
  estadosVersiones: string[];
  cantidadPartidas: number;
  cantidadValoraciones: number;
}

export interface SolicitudPublicacionAdmin {
  idVersionAventura: number;
  version: number;
  fechaSolicitud: string | null;
  idAventura: number;
  tituloAventura: string;
  descripcionAventura: string | null;
  tieneCaratula: boolean;
  caratulaUrl: string | null;
  tituloCampana: string;
  tituloUniverso: string;
  tiposUniverso: string[];
  cantidadActos: number;
  cantidadEscenas: number;
  cantidadNodos: number;
  cantidadFinales: number;
  esLibro: boolean;
  esGratis: boolean;
}

/** Respuesta de publicar: si los cambios pasaron a la versión ya publicada y qué versión queda. */
export interface PublicacionAdmin {
  fusionada: boolean;
  version: number;
}

/** Cuerpo del 409 al publicar: la versión cambia los eventos y hay que confirmar una versión nueva. */
export interface ConfirmarNuevaVersion {
  requiereConfirmacion: true;
  motivos: string[];
}

export interface ParametroAdmin {
  codigo: string;
  valor: number;
  descripcion: string | null;
}


// --- Corrección de textos de la versión publicada ---

export type ElementoTexto =
  | 'Aventura'
  | 'Acto'
  | 'Escena'
  | 'Nodo'
  | 'ContenidoNodo'
  | 'Opcion'
  | 'Final'
  | 'Caracteristica'
  | 'Evento';

export type CampoTexto = 'Titulo' | 'Descripcion' | 'Texto' | 'Nombre';

export interface CambioTexto {
  elemento: ElementoTexto;
  id: number;
  campo: CampoTexto;
  valor: string | null;
}

export interface ContenidoTextos {
  idContenidoNodo: number;
  orden: number;
  texto: string | null;
}

export interface OpcionTextos {
  idOpcion: number;
  codigo: string;
  texto: string;
}

export interface NodoTextos {
  idNodo: number;
  codigo: string;
  titulo: string;
  contenidos: ContenidoTextos[];
  opciones: OpcionTextos[];
}

export interface EscenaTextos {
  idEscena: number;
  codigo: string;
  titulo: string;
  descripcion: string | null;
  nodos: NodoTextos[];
}

export interface ActoTextos {
  idActo: number;
  codigo: string;
  titulo: string;
  descripcion: string | null;
  escenas: EscenaTextos[];
}

export interface FinalTextos {
  idFinal: number;
  codigo: string;
  titulo: string;
  texto: string;
}

export interface VariableTextos {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
}

export interface TextosAventura {
  idAventura: number;
  titulo: string;
  descripcion: string | null;
  version: number;
  tieneVersionEnEdicion: boolean;
  actos: ActoTextos[];
  finales: FinalTextos[];
  caracteristicas: VariableTextos[];
  eventos: VariableTextos[];
}

/** Usuario tal como lo devuelve la búsqueda del panel de administración. */
export type UsuarioAdmin = Usuario;

export interface AccesoAventuraAdmin {
  idAventura: number;
  titulo: string;
  campana: string;
  universo: string;
  esGratis: boolean;
  /** Sale en la página de inicio y se lee sin cuenta. Siempre es gratuita. */
  enPaginaInicio: boolean;
  /** Las infantiles no pueden ir en la página de inicio. */
  esInfantil: boolean;
}

/** Cuenta principal con todas sus suscripciones y pruebas, también las vencidas. */
export interface CuentaSuscripcionesAdmin {
  idUsuario: number;
  email: string;
  suscripciones: Suscripcion[];
}

/** El usuario o uno de sus hijos, con las aventuras que ha terminado (para imprimirlas en PDF). */
export interface SugerenciaAdmin {
  idSugerencia: number;
  nombre: string;
  email: string | null;
  texto: string;
  fecha: string;
  revisada: boolean;
}

export interface PerfilImpresion {
  idUsuario: number;
  nombre: string;
  esHijo: boolean;
  aventuras: AventuraTerminada[];
}

export interface AventuraTerminada {
  idAventura: number;
  titulo: string;
  tituloCampana: string;
  tituloUniverso: string;
  esLibro: boolean;
  fechaFin: string | null;
}

export interface EstadisticaAventuraAdmin {
  idUniverso: number;
  tituloUniverso: string;
  idCampana: number;
  tituloCampana: string;
  idAventura: number;
  tituloAventura: string;
  orden: number;
  visible: boolean;
  esLibro: boolean;
  partidasEmpezadas: number;
  completadas: number;
  /** Minutos de media entre empezar y terminar, de las partidas completadas. */
  duracionMediaMinutos: number | null;
  compras: number;
  ingresos: number;
  valoraciones: number;
  mediaValoraciones: number | null;
}

export interface EstadisticasAdmin {
  usuariosAdultos: number;
  vinculadosGenerales: number;
  usuariosInfantiles: number;
  /** Adultos con al menos un hijo activo. */
  familias: number;
  adultosNuevos30Dias: number;
  usuariosActivos30Dias: number;
  /** Vigentes de pago; una Family cuenta en los dos catálogos. */
  suscripcionesInfantiles: number;
  suscripcionesJuveniles: number;
  pruebasInfantiles: number;
  pruebasJuveniles: number;
  ingresoMensualSuscripciones: number;
  pruebasTerminadas: number;
  /** Pruebas terminadas tras las que se contrató un plan. */
  pruebasConvertidas: number;
  aventurasInteractivasCompradas: number;
  librosComprados: number;
  ingresosCompras: number;
  canjeadasConAventuraGratis: number;
  devoluciones: number;
  partidasEmpezadas: number;
  partidasEnCurso: number;
  aventurasCompletadas: number;
  valoraciones: number;
  mediaValoraciones: number | null;
  aventuras: EstadisticaAventuraAdmin[];
  /** Para quitar el rol desde el listado; null si el rol no existe. */
  idRolColaborador: number | null;
  colaboradores: ColaboradorAdmin[];
}

/** Usuario con el rol Colaborador y lo que ha jugado (sin contar a sus hijos). */
export interface ColaboradorAdmin {
  idUsuario: number;
  nombre: string;
  email: string | null;
  fechaUltimoAcceso: string | null;
  hijos: number;
  /** «Universo / Aventura», por orden de inicio. */
  aventurasEnCurso: string[];
  aventurasCompletadas: string[];
}
