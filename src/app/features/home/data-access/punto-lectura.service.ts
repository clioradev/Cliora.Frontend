import { Injectable } from '@angular/core';

const CLAVE = 'cliora.punto-lectura';
const SELECTOR_PARRAFOS = '.nodo__texto';

interface PuntoLectura {
  idNodo: number;
  /** Primer párrafo que se veía en pantalla. */
  parrafo: number;
}

/**
 * Recuerda por qué párrafo iba el lector dentro de la escena, para que «Continuar» no le devuelva
 * al principio de un nodo largo. Se guarda el párrafo y no los píxeles: así vale aunque cambie el
 * tamaño de letra o el ancho de la columna. Solo se recuerda la última escena abierta.
 */
@Injectable({ providedIn: 'root' })
export class PuntoLecturaService {
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  guardar(idNodo: number): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => {
      const parrafos = Array.from(document.querySelectorAll<HTMLElement>(SELECTOR_PARRAFOS));
      // El primero cuyo final aún se ve: es el que se estaba leyendo.
      const parrafo = parrafos.findIndex((p) => p.getBoundingClientRect().bottom > 80);
      this.escribir({ idNodo, parrafo: Math.max(parrafo, 0) });
    }, 250);
  }

  restaurar(idNodo: number): void {
    const punto = this.leer();
    if (punto?.idNodo !== idNodo || punto.parrafo <= 0) {
      return;
    }
    const parrafo = document.querySelectorAll<HTMLElement>(SELECTOR_PARRAFOS)[punto.parrafo];
    parrafo?.scrollIntoView({ block: 'start' });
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
