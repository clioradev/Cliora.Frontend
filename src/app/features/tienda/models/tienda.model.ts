// Contenido del carrito: solo ids. El precio siempre lo calcula el servidor (Tienda/Presupuesto).
export interface Carrito {
  idsAventura: number[];
  idsCampana: number[];
}

export interface LineaPresupuesto {
  idAventura: number;
  tituloAventura: string;
  idCampana: number;
  tituloCampana: string;
  porCampana: boolean;
  precioBase: number;
  descuento: number;
  descuentoCampana: number;
  importe: number;
  /** Sale a 0 € porque se paga con una de las aventuras gratis del usuario. */
  esGratuitaPorCredito: boolean;
}

export interface ElementoRechazado {
  idAventura: number | null;
  idCampana: number | null;
  motivo: string;
  /** Ya se puede leer (comprada o gratuita): se saca del carrito sin preguntar. */
  yaEsTuyo: boolean;
}

export interface Presupuesto {
  lineas: LineaPresupuesto[];
  rechazados: ElementoRechazado[];
  total: number;
  /** Aventuras gratis que tiene el usuario antes de comprar. */
  aventurasGratisDisponibles: number;
  /** Cuántas de ellas se gastan en este carrito. */
  aventurasGratisUsadas: number;
  /** Progreso (%) a partir del cual una aventura deja de poder devolverse. */
  umbralDevolucion: number;
  /** El pago es ficticio (entorno de pruebas sin pasarela). */
  pagoSimulado: boolean;
  /** Se paga en la página de Stripe. */
  pagoConPasarela: boolean;
  /** Stripe en modo de pruebas: no se cobra de verdad. */
  pasarelaEnPruebas: boolean;
}

export interface CompraRealizada {
  idCompra: number;
  total: number;
  /** Página de pago a la que ir; null si la compra ya está hecha (gratis o simulada). */
  urlPago: string | null;
}

export interface EstadoPago {
  estado: 'Pendiente' | 'Pagada' | 'Fallida' | 'Cancelada';
  total: number;
  aventuras: AventuraComprada[];
}

/** Lo que trae una compra, para ofrecer «Empezar a leer» nada más terminarla. */
export interface AventuraComprada {
  idAventura: number;
  titulo: string;
  esLibro: boolean;
}

/** Una aventura comprada en «Mis compras». */
export interface CompraUsuario {
  idCompraAventura: number;
  idCompra: number;
  fechaCompra: string;
  idAventura: number;
  tituloAventura: string;
  tituloCampana: string;
  tituloUniverso: string;
  esLibro: boolean;
  /** Comprada con la campaña entera: se devuelve con el resto del pack. */
  idCampanaPack: number | null;
  importe: number;
  esGratuitaPorCredito: boolean;
  estado: 'Activa' | 'Devuelta';
  fechaDevolucion: string | null;
  puedeDevolverse: boolean;
  /** Por qué no se puede devolver, si está activa y no se puede. */
  motivoNoDevolvible: string | null;
}

export interface DevolucionRealizada {
  importeDevuelto: number;
  aventurasGratisDevueltas: number;
}
