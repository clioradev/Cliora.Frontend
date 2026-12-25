export interface Perfil {
  nombre: string;
  /** Null en las cuentas de hijos. */
  email: string | null;
  fechaRegistro: string;
  /** 'yyyy-MM-dd'; null en los usuarios anteriores a que fuera obligatoria. */
  fechaNacimiento: string | null;
  /** Perfil de hijo: su nombre, email y contraseña los gestiona el padre. */
  esHijo: boolean;
  /** Email nuevo a la espera de confirmar con el código; null si no hay ninguno. */
  emailPendiente: string | null;
  /** Ha pedido no recibir comunicaciones (novedades, ofertas…). */
  sinComunicaciones: boolean;
  /** Ya se le ha enviado el código de baja y sigue vigente. */
  bajaPendiente: boolean;
  aventurasEmpezadas: number;
  aventurasTerminadas: number;
  valoraciones: number;
}

/** Un hijo tal como lo ve su padre en Mi cuenta. */
export interface Hijo {
  idUsuario: number;
  nombre: string;
  fechaNacimiento: string | null;
  esInfantil: boolean;
  tieneAccesoPropio: boolean;
  lecturaAutomatica: boolean;
}
