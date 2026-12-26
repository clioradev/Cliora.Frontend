/** Minúsculas y sin tildes ni espacios sobrantes: «camara» encuentra «Cámara» y al revés. */
export function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}
