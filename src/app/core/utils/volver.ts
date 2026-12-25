/**
 * Adónde volver tras iniciar sesión (?volver=/suscripciones?suscripcion=ok). Solo se aceptan rutas
 * internas de la propia web: nada de `//otro-sitio` ni de volver a las pantallas de bienvenida.
 */
export function destinoSeguro(volver: string | null | undefined): string | null {
  if (!volver || !volver.startsWith('/') || volver.startsWith('//') || volver.startsWith('/\\')) {
    return null;
  }
  return volver.startsWith('/bienvenida') ? null : volver;
}

/** La vuelta es la de la página de pago: hay que explicarlo antes de pedir la contraseña. */
export function vieneDelPago(volver: string | null): boolean {
  return volver !== null && volver.startsWith('/suscripciones') && volver.includes('suscripcion=');
}
