import { Injectable } from '@angular/core';

const CLAVE = 'cliora.punto-lectura';
const SELECTOR_PARRAFOS = '.nodo__texto';
// Altura de la línea de lectura: lo que queda por encima ya se ha leído.
const LINEA_LECTURA_PX = 80;

interface PuntoLectura {
  idNodo: number;
  /** Párrafo que se estaba leyendo. */
  parrafo: number;
  /**
   * Por dónde iba dentro de ese párrafo, de 0 (principio) a 1 (final). Un solo bloque de texto puede
   * medir varias pantallas: sin esto se volvería a su principio.
   */
  dentro?: number;
}

/**
 * Recuerda por qué párrafo iba el lector dentro de la escena, para que «Continuar» no le devuelva
 * al principio de un nodo largo. Se guarda el párrafo y la proporción leída de él, no los píxeles:
 * así vale aunque cambie el tamaño de letra o el ancho de la columna. Solo se recuerda la última
 * escena abierta.
 */
@Injectable({ providedIn: 'root' })
export class PuntoLecturaService {
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  guardar(idNodo: number): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      const parrafos = Array.from(document.querySelectorAll<HTMLElement>(SELECTOR_PARRAFOS));
      // El primero cuyo final aún se ve: es el que se estaba leyendo.
      const parrafo = Math.max(
        parrafos.findIndex((p) => p.getBoundingClientRect().bottom > LINEA_LECTURA_PX),
        0,
      );
      const caja = parrafos[parrafo]?.getBoundingClientRect();
      const dentro = caja && caja.height > 0 ? (LINEA_LECTURA_PX - caja.top) / caja.height : 0;
      this.escribir({ idNodo, parrafo, dentro: Math.min(Math.max(dentro, 0), 1) });
    }, 250);
  }

  restaurar(idNodo: number): void {
    const punto = this.leer();
    if (punto?.idNodo !== idNodo || (punto.parrafo <= 0 && !punto.dentro)) {
      return;
    }
    const inicioY = window.scrollY;
    // Las imágenes de la escena que aún cargan empujarían el texto hacia abajo después de colocarlo:
    // se espera a que terminen (como mucho 1,5 s).
    const pendientes = Array.from(document.images).filter((img) => !img.complete);
    const cargadas = pendientes.map(
      (img) => new Promise<void>((listo) => {
        img.addEventListener('load', () => listo(), { once: true });
        img.addEventListener('error', () => listo(), { once: true });
      }),
    );
    void Promise.race([Promise.all(cargadas), new Promise((listo) => setTimeout(listo, 1500))]).then(() => {
      // Si mientras tanto el lector ya se ha movido, manda él.
      if (Math.abs(window.scrollY - inicioY) < 50) {
        this.colocar(punto);
      }
    });
  }

  private colocar(punto: PuntoLectura): void {
    const parrafo = document.querySelectorAll<HTMLElement>(SELECTOR_PARRAFOS)[punto.parrafo];
    if (!parrafo) {
      return;
    }
    const caja = parrafo.getBoundingClientRect();
    const destino = window.scrollY + caja.top + (punto.dentro ?? 0) * caja.height - LINEA_LECTURA_PX;
    window.scrollTo({ top: Math.max(destino, 0) });
  }

  olvidar(): void {
    clearTimeout(this.temporizador);
    try {
      localStorage.removeItem(CLAVE);
    } catch {
      // Sin almacenamiento: no hay nada que olvidar.
    }
  }

  private escribir(punto: PuntoLectura): void {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(punto));
    } catch {
      // Modo privado o almacenamiento lleno: simplemente no se recuerda.
    }
  }

  private leer(): PuntoLectura | null {
    try {
      const punto = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as PuntoLectura | null;
      return punto && Number.isInteger(punto.idNodo) && Number.isInteger(punto.parrafo) ? punto : null;
    } catch {
      return null;
    }
  }
}
