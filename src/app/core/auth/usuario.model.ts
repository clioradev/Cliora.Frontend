/** Tipos heredados de los planes de suscripción. El catálogo depende de esInfantil. */
export type TipoUsuario = 'Infantil' | 'Juvenil' | 'Adulto';

export interface Usuario {
  idUsuario: number;
  nombre: string;
  /** Null en las cuentas de hijos, que entran con el email del padre. */
  email: string | null;
  esInfantil: boolean;
  /** Cuenta vinculada: la suscripción se gestiona desde la cuenta principal. */
  esHijo: boolean;
  /** Hijo con contraseña propia: puede cerrar sesión. El resto se queda fijo en su perfil. */
  accesoPropio: boolean;
  roles: string[];
  activo: boolean;
  fechaRegistro: string;
  fechaUltimoAcceso: string | null;
}

export function nombreCatalogo(esInfantil: boolean): string {
  return esInfantil ? 'Cliora Kids' : 'Cliora';
}

export function inicialPerfil(nombre: string): string {
  return nombre.trim().charAt(0).toUpperCase() || '?';
}

/** Un perfil del selector: el padre o uno de sus hijos. */
export interface PerfilFamilia {
  idUsuario: number;
  nombre: string;
  esInfantil: boolean;
  esHijo: boolean;
}

/** Hijo dado de alta en el registro o en Mi cuenta. */
export interface DatosHijo {
  nombre: string;
  fechaNacimiento: string;
  esInfantil: boolean;
  /** Acceso propio; vacía o null, sin acceso propio. */
  password: string | null;
  lecturaAutomatica: boolean;
}

export interface DatosRegistro {
  nombre: string;
  email: string;
  password: string;
  fechaNacimiento: string;
  hijos: DatosHijo[];
  /** Casilla de las condiciones de uso y la política de privacidad: el servidor la exige. */
  aceptaCondiciones: boolean;
}
