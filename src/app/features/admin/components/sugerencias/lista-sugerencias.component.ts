import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { asyncAction } from '../../../../core/utils/async-action';
import { valorDe } from '../../../../core/utils/valor-de';
import { ErrorCargaComponent } from '../../../../shared/components/error-carga/error-carga.component';
import { AdminService } from '../../data-access/admin.service';
import { SugerenciaAdmin } from '../../models/admin.model';

const SUGERENCIAS_POR_PAGINA = 50;

/** Sugerencias de los usuarios, con buscador y filtro por si ya están revisadas. */
@Component({
  selector: 'app-lista-sugerencias',
  imports: [DatePipe, ErrorCargaComponent],
  templateUrl: './lista-sugerencias.component.html',
  styleUrl: './lista-sugerencias.component.scss',
})
export class ListaSugerenciasComponent {
  private readonly adminService = inject(AdminService);

  protected readonly estados = [
    { valor: '', etiqueta: 'Todas' },
    { valor: 'false', etiqueta: 'Sin revisar' },
    { valor: 'true', etiqueta: 'Revisadas' },
  ];
  private readonly busqueda = signal('');
  private readonly revisada = signal('');
  protected readonly pagina = signal(0);

  protected readonly sugerenciasResource = rxResource({
    params: () => ({ busqueda: this.busqueda(), revisada: this.revisada(), pagina: this.pagina() }),
    stream: ({ params }) => this.adminService.obtenerSugerencias(params.busqueda, params.revisada, params.pagina),
  });
  protected readonly sugerencias = valorDe(this.sugerenciasResource, []);
  protected readonly hayMas = computed(() => this.sugerencias().length === SUGERENCIAS_POR_PAGINA);

  private readonly marcarAction = asyncAction(
    (sugerencia: SugerenciaAdmin, casilla: HTMLInputElement) =>
      this.adminService.marcarSugerencia(sugerencia.idSugerencia, casilla.checked),
    {
      onSuccess: () => this.sugerenciasResource.reload(),
      onError: (_, sugerencia, casilla) => (casilla.checked = sugerencia.revisada),
      defaultErrorMessage: 'No se ha podido guardar el cambio.',
    },
  );
  protected readonly guardando = this.marcarAction.loading;
  protected readonly errorGuardar = this.marcarAction.error;

  protected buscar(texto: string): void {
    this.pagina.set(0);
    this.busqueda.set(texto.trim());
  }

  protected filtrar(revisada: string): void {
    this.pagina.set(0);
    this.revisada.set(revisada);
  }

  protected marcar(sugerencia: SugerenciaAdmin, casilla: HTMLInputElement): void {
    this.marcarAction.run(sugerencia, casilla);
  }
}
