export type PlanSuscripcion = 'Infantil' | 'Juvenil' | 'Ambas';

export const NOMBRE_PLAN: Record<PlanSuscripcion, string> = {
  Infantil: 'Cliora Kids',
  Juvenil: 'Cliora',
  Ambas: 'Cliora Family',
};

export interface Suscripcion {
  idSuscripcion: number;
  plan: PlanSuscripcion;
  anual: boolean;
  pagoPendiente: boolean;
  esPrueba: boolean;
  fechaInicio: string;
  /** Hasta cuándo da acceso (UTC). */
  fechaFin: string;
  renovacionAutomatica: boolean;
  importeMensual: number;
}

export interface PlanDisponible {
  plan: PlanSuscripcion;
  precioMensual: number;
  precioAnual: number;
}

/** Acceso premium a un catálogo. «Premium» (suscripción o colaborador) manda sobre una prueba en curso. */
export interface AccesoCatalogo {
  catalogo: 'Infantil' | 'Juvenil';
  acceso: 'Gratuito' | 'Prueba' | 'Premium' | 'Caducado';
  /** Solo durante la prueba (UTC). */
  finPrueba: string | null;
}

/** A un perfil infantil vinculado solo le llega `catalogos`; lo demás, vacío. */
export interface EstadoSuscripciones {
  /** Los dos para la cuenta principal; solo el suyo para un perfil vinculado. */
  catalogos: AccesoCatalogo[];
  diasPrueba: number;
  planes: PlanDisponible[];
  /** Las que dan acceso ahora (de pago o prueba) y la que tenga el cobro pendiente. */
  activas: Suscripcion[];
  /** Catálogos cuya prueba gratuita ya se ha usado. */
  pruebasUsadas: PlanSuscripcion[];
  /** Perfiles que comparten la suscripción; vacío si pregunta un perfil vinculado. */
  perfiles: { nombre: string; esInfantil: boolean }[];
  /** Cuenta colaboradora: lo tiene todo abierto, también sus perfiles, y no se le ofrecen planes. */
  esColaborador: boolean;
  /** Se paga con Stripe (en pruebas: tarjetas de prueba, no se cobra). */
  pasarelaActiva: boolean;
  pasarelaEnPruebas: boolean;
}

export interface EstadoPruebaHijo {
  pruebaDisponible: boolean;
  diasPrueba: number;
}
