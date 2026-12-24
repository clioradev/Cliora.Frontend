import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContinuarService } from '../../data-access/continuar.service';
import { Agrupacion } from '../../models/agrupaciones';

@Component({
  selector: 'app-agrupaciones',
  imports: [RouterLink],
  templateUrl: './agrupaciones.component.html',
  styleUrl: './agrupaciones.component.scss',
})
export class AgrupacionesComponent {
  readonly grupos = input.required<Agrupacion[]>();
  protected readonly continuar = inject(ContinuarService);
}
