import { NavigationError } from '@angular/router';

const CLAVE = 'cliora.recarga-por-version';
// Si la recarga no lo arregla (p. ej. sin conexión), no se vuelve a intentar durante este tiempo.
const ESPERA_MS = 30_000;

/**
 * Tras publicar una versión nueva, una pestaña abierta desde antes pide las páginas con los nombres
 * de fichero antiguos, que ya no existen (404): la navegación falla en silencio y parece que el
 * botón no hace nada. En ese caso se recarga la web en la dirección pedida, que ya trae la versión
 * nueva. Una sola vez cada 30 s, para no entrar en bucle.
 */
export function recargarSiHayVersionNueva(error: NavigationError): void {
  const mensaje = String((error.error as Error | undefined)?.message ?? error.error);
  const esFicheroQueFalta =
    /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError|module script/i.test(
      mensaje,
    );
  if (!esFicheroQueFalta) {
    return;
  }

  try {
    const ultima = Number(sessionStorage.getItem(CLAVE) ?? 0);
    if (Date.now() - ultima < ESPERA_MS) {
      return;
    }
    sessionStorage.setItem(CLAVE, String(Date.now()));
  } catch {
    // Sin almacenamiento: se recarga igualmente.
  }
  window.location.assign(error.url);
}
