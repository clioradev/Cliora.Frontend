import { Component, input } from '@angular/core';
import { TiradaResultado } from '../../models/partida.model';
import { TIPO_TIRADA_D20, TIPO_TIRADA_PORCENTAJE } from '../../models/universo.model';

/**
 * Resultado de la tirada que ha llevado hasta aquí: encabeza el texto del nodo (o del final) en
 * verde o en rojo, sin ventana que obligue a pulsar «Aceptar» antes de leer lo que ha pasado.
 */
@Component({
  selector: 'app-resultado-tirada',
  templateUrl: './resultado-tirada.component.html',
  styleUrl: './resultado-tirada.component.scss',
})
export class ResultadoTiradaComponent {
  readonly resultado = input.required<TiradaResultado>();

  protected readonly TIPO_TIRADA_D20 = TIPO_TIRADA_D20;
  protected readonly TIPO_TIRADA_PORCENTAJE = TIPO_TIRADA_PORCENTAJE;

  protected dadosTexto(): string {
    return this.resultado().dados.join(', ');
  }

  /** « + Espada 3 + Espada enana 1», lo que se suma a los dados en 4d6 y D20. */
  protected sumandosTexto(): string {
    const r = this.resultado();
    let texto = r.nombreCaracteristica ? ` + ${r.nombreCaracteristica} ${r.valorCaracteristica}` : '';
    if (r.nombreModificador) {
      texto += ` + ${r.nombreModificador} ${r.valorModificador}`;
    }
    return texto;
  }

  /** «Rastrear 45 + Arco élfico 10 − 5 de dificultad». */
  protected objetivoPorcentajeTexto(): string {
    const r = this.resultado();
    let texto = `${r.nombreCaracteristica || 'característica'} ${r.valorCaracteristica}`;
    if (r.nombreModificador) {
      texto += ` + ${r.nombreModificador} ${r.valorModificador}`;
    }
    if (r.dificultad) {
      texto += ` − ${r.dificultad} de dificultad`;
    }
    return texto;
  }
}
