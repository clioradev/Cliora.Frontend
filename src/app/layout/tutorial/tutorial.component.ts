import { Component, computed, DestroyRef, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import { PasoTutorial } from '../../core/tutorial/tutorial-pasos';
import { TutorialService } from '../../core/tutorial/tutorial.service';

interface Hueco {
  top: number;
  left: number;
  width: number;
  height: number;
}

type PosicionBurbuja =
  | { tipo: 'centrada'; ancho: number }
  | { tipo: 'debajo'; top: number; left: number; ancho: number }
  | { tipo: 'encima'; bottom: number; left: number; ancho: number };

// Cuánto se espera a que aparezca el elemento (la página puede estar cargando) antes de enseñar la
// burbuja centrada, para no dejar la pantalla a oscuras. Si aparece después, se resalta igual.
const ESPERA_MAXIMA_MS = 3000;
// Cuánto puede estar el elemento fuera de la pantalla (scroll, imágenes que lo empujan, giro del móvil).
const FUERA_MAXIMO_MS = 700;
const MARGEN_FOCO = 6;
const MARGEN_PANTALLA = 16;
const SEPARACION = 12;
const ANCHO_BURBUJA = 360;
// Alto de la burbuja hasta que se puede medir.
const ALTO_BURBUJA = 190;

function visible(elemento: HTMLElement): boolean {
  return elemento.isConnected && elemento.getClientRects().length > 0;
}

function buscar(paso: PasoTutorial): HTMLElement | null {
  return (
    paso.objetivos
      ?.map((selector) => document.querySelector<HTMLElement>(selector))
      .find((e) => e !== null && visible(e)) ?? null
  );
}

/**
 * Capa del tutorial: oscurece la pantalla menos el elemento del paso y pone encima o debajo una
 * burbuja con el texto. Bloquea los toques en el resto; en los pasos de «pulsa…» el toque sobre el
 * elemento resaltado se le pasa a él.
 */
@Component({
  selector: 'app-tutorial',
  templateUrl: './tutorial.component.html',
  styleUrl: './tutorial.component.scss',
  host: { '(window:resize)': 'onResize()' },
})
export class TutorialComponent {
  protected readonly tutorial = inject(TutorialService);

  protected readonly hueco = signal<Hueco | null>(null);
  protected readonly buscando = signal(false);
  private readonly viewport = signal({ ancho: window.innerWidth, alto: window.innerHeight });
  private readonly burbuja = viewChild<ElementRef<HTMLElement>>('burbuja');
  private readonly altoBurbuja = signal(ALTO_BURBUJA);
  private elemento: HTMLElement | null = null;

  protected readonly posicion = computed<PosicionBurbuja>(() => {
    const { ancho: anchoPantalla, alto: altoPantalla } = this.viewport();
    const ancho = Math.min(ANCHO_BURBUJA, anchoPantalla - 2 * MARGEN_PANTALLA);
    const hueco = this.hueco();
    if (!hueco) {
      return { tipo: 'centrada', ancho };
    }

    const centro = hueco.left + hueco.width / 2;
    const left = Math.min(Math.max(centro - ancho / 2, MARGEN_PANTALLA), anchoPantalla - ancho - MARGEN_PANTALLA);
    const abajo = hueco.top + hueco.height;
    // Si no cabe ni encima ni debajo del elemento, va abajo del todo.
    const necesario = this.altoBurbuja() + SEPARACION;

    if (altoPantalla - abajo >= necesario) {
      return { tipo: 'debajo', top: abajo + SEPARACION, left, ancho };
    }
    if (hueco.top >= necesario) {
      return { tipo: 'encima', bottom: altoPantalla - hueco.top + SEPARACION, left, ancho };
    }
    // No cabe ni encima ni debajo (elemento más alto que la pantalla): sobre él, en el extremo
    // contrario a la parte que se ha dejado a la vista.
    if (this.tutorial.paso()?.alinear === 'end') {
      return { tipo: 'debajo', top: MARGEN_PANTALLA, left, ancho };
    }
    return { tipo: 'encima', bottom: MARGEN_PANTALLA, left, ancho };
  });

  constructor() {
    // En cada fotograma se comprueba que el elemento del paso sigue ahí y dónde está: puede tardar en
    // aparecer, la página puede volver a crearlo y el scroll o las animaciones lo mueven.
    // Solo depende del paso: lo demás va en untracked (si leyera el hueco, cada fotograma lo
    // volvería a lanzar).
    effect((onCleanup) => {
      const paso = this.tutorial.paso();
      let fotograma = 0;
      onCleanup(() => cancelAnimationFrame(fotograma));

      untracked(() => {
        this.elemento = null;
        this.hueco.set(null);
        this.buscando.set(!!paso?.objetivos?.length);
        if (!paso?.objetivos?.length) {
          return;
        }

        let ultimaVezEncontrado = Date.now();
        let ultimaVezEnPantalla = Date.now();
        const seguir = () => {
          const ahora = Date.now();
          const elemento = this.elemento && visible(this.elemento) ? this.elemento : buscar(paso);
          if (elemento) {
            const rect = elemento.getBoundingClientRect();
            if (rect.bottom > 0 && rect.top < window.innerHeight) {
              ultimaVezEnPantalla = ahora;
            }
            if (elemento !== this.elemento || ahora - ultimaVezEnPantalla > FUERA_MAXIMO_MS) {
              elemento.scrollIntoView({ block: paso.alinear ?? 'center', behavior: 'smooth' });
              ultimaVezEnPantalla = ahora;
            }
            ultimaVezEncontrado = ahora;
            this.actualizarHueco(rect);
          } else {
            this.hueco.set(null);
          }
          this.elemento = elemento;
          this.buscando.set(!elemento && ahora - ultimaVezEncontrado < ESPERA_MAXIMA_MS);
          this.altoBurbuja.set(this.burbuja()?.nativeElement.offsetHeight || ALTO_BURBUJA);
          fotograma = requestAnimationFrame(seguir);
        };
        seguir();
      });
    });

    inject(DestroyRef).onDestroy(() => this.tutorial.indice.set(null));
  }

  protected onResize(): void {
    this.viewport.set({ ancho: window.innerWidth, alto: window.innerHeight });
  }

  /** Toques fuera de la burbuja: no llegan a la página (ni cierran el menú «Más»). */
  protected onClickFondo(evento: MouseEvent): void {
    evento.stopPropagation();
    const hueco = this.hueco();
    if (!this.tutorial.paso()?.hecho || !hueco || !this.elemento) {
      return;
    }

    const dentro =
      evento.clientX >= hueco.left &&
      evento.clientX <= hueco.left + hueco.width &&
      evento.clientY >= hueco.top &&
      evento.clientY <= hueco.top + hueco.height;
    if (dentro) {
      this.elemento.click();
    }
  }

  private actualizarHueco(rect: DOMRect): void {
    const nuevo: Hueco = {
      top: rect.top - MARGEN_FOCO,
      left: rect.left - MARGEN_FOCO,
      width: rect.width + 2 * MARGEN_FOCO,
      height: rect.height + 2 * MARGEN_FOCO,
    };
    const actual = this.hueco();
    const igual =
      actual !== null &&
      Math.abs(actual.top - nuevo.top) < 0.5 &&
      Math.abs(actual.left - nuevo.left) < 0.5 &&
      Math.abs(actual.width - nuevo.width) < 0.5 &&
      Math.abs(actual.height - nuevo.height) < 0.5;
    if (!igual) {
      this.hueco.set(nuevo);
    }
  }
}
