import { Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { hoyIso } from '../../../core/utils/tramo-edad';
import { HIJO_PASSWORD_LONGITUD_MINIMA, HijoForm } from './hijo-form';

@Component({
  selector: 'app-hijo-campos',
  imports: [ReactiveFormsModule],
  templateUrl: './hijo-campos.component.html',
  styleUrl: './hijo-campos.component.scss',
})
export class HijoCamposComponent {
  readonly grupo = input.required<HijoForm>();
  readonly conPassword = input(true);
  protected readonly hoy = hoyIso();
  protected readonly longitudMinima = HIJO_PASSWORD_LONGITUD_MINIMA;
}
