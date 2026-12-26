import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, input, ResourceRef } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Aviso de que algo no se ha podido cargar. Se puede reintentar salvo que el servidor haya dicho que no está
 * disponible, y entonces no se distingue si no existe o si es de otro lector.
 */
@Component({
  selector: 'app-error-carga',
  imports: [RouterLink],
  template: `
    <p class="status status--error" role="alert">
      {{ reintentable() ? 'No se ha podido cargar. Comprueba tu conexión e inténtalo de nuevo.' : noDisponible() }}
    </p>
    @if (reintentable()) {
      <button type="button" (click)="recurso().reload()">Reintentar</button>
    }
    @if (volverA(); as ruta) {
      <a [routerLink]="ruta">{{ textoVolver() }}</a>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    button {
      margin-right: var(--space-3);
    }
  `,
})
export class ErrorCargaComponent {
  readonly recurso = input.required<Pick<ResourceRef<unknown>, 'error' | 'reload'>>();
  readonly noDisponible = input('Este contenido no está disponible.');
  readonly volverA = input<string>();
  readonly textoVolver = input('Volver al catálogo');

  protected readonly reintentable = computed(() => {
    const error = this.recurso().error();
    return error instanceof HttpErrorResponse && ![400, 403, 404].includes(error.status);
  });
}
