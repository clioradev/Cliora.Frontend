import { UltimaValoracion } from './valoracion.model';

export interface Aventura {
  idAventura: number;
  titulo: string;
  descripcion: string | null;
  idVersionAventura: number | null;
  estadoPartida: string | null;
  idNodoActual: number | null;
  puedeEmpezarPartida: boolean;
  puntuacionMedia: number | null;
  totalValoraciones: number;
  ultimaValoracion: UltimaValoracion | null;
  cantidadDecision: number | null;
  caratulaUrl?: string | null;
  autor: string | null;
  duracion: number | null;
  esLibro: boolean;
  esGratis: boolean;
  bloqueada: boolean;
  requiereSuscripcion: boolean;
}

export interface OpcionEnum {
  valor: number;
  etiqueta: string;
}

export const CANTIDAD_DECISION_OPCIONES: OpcionEnum[] = [
  { valor: 1, etiqueta: 'Bajo' },
  { valor: 2, etiqueta: 'Medio' },
  { valor: 3, etiqueta: 'Alto' },
];

// Sistema de tiradas de un universo (EnumTipoTirada en el back). Lo eligen todas sus aventuras.
export const TIPO_TIRADA_ACIERTOS_4D6 = 1;
export const TIPO_TIRADA_D20 = 2;
export const TIPO_TIRADA_PORCENTAJE = 3;

export const TIPO_TIRADA_OPCIONES: (OpcionEnum & { ayuda: string })[] = [
  {
    valor: TIPO_TIRADA_ACIERTOS_4D6,
    etiqueta: '4d6 por aciertos',
    ayuda: 'Se tiran 4 dados de seis; cada 4 o más es un acierto. Éxito si característica + modificador + aciertos alcanza la dificultad.',
  },
  {
    valor: TIPO_TIRADA_D20,
    etiqueta: 'D20 + modificador',
    ayuda: 'Se tira un dado de veinte. Éxito si dado + característica + modificador alcanza la dificultad. Cada punto vale un 5 %.',
  },
  {
    valor: TIPO_TIRADA_PORCENTAJE,
    etiqueta: 'Porcentaje (d100)',
    ayuda: 'Se tira un d100. Éxito si sale igual o menos que característica + modificador − dificultad (la dificultad es una penalización; 0 = sin penalización).',
  },
];

export interface Campana {
  idCampana: number;
  titulo: string;
  descripcion: string | null;
  /** Imagen para el listado infantil. */
  imagenUrl: string | null;
  /** Sus aventuras se juegan en cualquier orden. */
  aventurasIndependientes: boolean;
  aventuras: Aventura[];
  puntuacionMedia: number | null;
  ultimaValoracion: UltimaValoracion | null;
  /** Alguna aventura está bloqueada: el título lleva candado. */
  bloqueada: boolean;
  /**
   * Alerta de spoiler aún sin abrir: su texto. Entonces solo llegan id y título, sin descripción,
   * imagen ni aventuras.
   */
  alertaSpoiler: string | null;
}

export interface Universo {
  idUniverso: number;
  titulo: string;
  descripcion: string | null;
  campanas: Campana[];
  tipos: string[];
  /** Solo las principales del catálogo del universo (adultos o infantil) tienen grupo propio en la portada del listado. */
  categorias: { id: number; nombre: string; orden: number; principal: boolean }[];
  primeraPublicacion: string | null;
  ultimaAventuraDisponible: string | null;
  /** Imagen del universo: fondo de su tarjeta y carátula grande del listado infantil. */
  imagenUrl: string | null;
  fechaPublicacion: string | null;
  puntuacionMedia: number | null;
  ultimaValoracion: UltimaValoracion | null;
  /** El usuario le ha dado al pulgar. */
  esFavorito: boolean;
  esInfantil: boolean;
}
