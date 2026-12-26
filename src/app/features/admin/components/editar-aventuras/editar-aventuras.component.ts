import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { normalizar } from '../../../../core/utils/normalizar';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ConfirmarEliminarModalComponent } from '../../../../shared/components/confirmar-eliminar-modal/confirmar-eliminar-modal.component';
import { AdminService } from '../../data-access/admin.service';
import { AventuraAdmin } from '../../models/admin.model';
import { valorDe } from '../../../../core/utils/valor-de';
import { ErrorCargaComponent } from '../../../../shared/components/error-carga/error-carga.component';

const NOMBRE_ESTADO: Record<string, string> = {
  Borrador: 'Borrador',
  Publicada: 'Publicada',
  Oculta: 'Oculta',
  SolicitudPublicacion: 'Pendiente de revisión',
};

@Component({
  selector: 'app-editar-aventuras',
  imports: [ErrorCargaComponent, ConfirmarEliminarModalComponent, RouterLink],
  templateUrl: './editar-aventuras.component.html',
  styleUrl: './editar-aventuras.component.scss',
})
export class EditarAventurasComponent {
  private readonly adminService = inject(AdminService);

  protected readonly aventurasResource = rxResource({
    stream: () => this.adminService.obtenerAventuras(),
    defaultValue: [] as AventuraAdmin[],
  });
  protected readonly cargando = this.aventurasResource.isLoading;

  protected readonly filtro = signal('');
  private readonly todas = valorDe(this.aventurasResource, []);
  protected readonly aventuras = computed(() => {
    const texto = normalizar(this.filtro());
    const todas = this.todas();
    if (!texto) {
      return todas;
    }
    return todas.filter((a) =>
      [a.tituloAventura, a.tituloCampana, a.tituloUniverso, a.emailAutor ?? ''].some((campo) =>
        normalizar(campo).includes(texto),
      ),
    );
  });

  protected readonly aventuraAEliminar = signal<AventuraAdmin | null>(null);

  protected onFiltroInput(evento: Event): void {
    this.filtro.set((evento.target as HTMLInputElement).value);
  }

  protected estados(aventura: AventuraAdmin): string {
    return aventura.estadosVersiones.map((e) => NOMBRE_ESTADO[e] ?? e).join(' · ');
  }

  // Los textos solo se corrigen sobre la versión publicada.
  protected tienePublicada(aventura: AventuraAdmin): boolean {
    return aventura.estadosVersiones.includes('Publicada');
  }

  protected mensajeConfirmacion(aventura: AventuraAdmin): string {
    return (
      `Se borrará «${aventura.tituloAventura}» por completo: todas sus versiones y su contenido, ` +
      `${aventura.cantidadPartidas} lectura(s) empezada(s), ${aventura.cantidadValoraciones} valoración(es), ` +
      `las compras que daban acceso a ella, sus imágenes y audios, y cualquier condición o efecto de otras aventuras de la campaña que dependa de ella.`
    );
  }

  protected readonly eliminar = (): Observable<void> =>
    this.adminService.eliminarAventura(this.aventuraAEliminar()!.idAventura);

  protected onEliminada(): void {
    this.aventuraAEliminar.set(null);
    this.aventurasResource.reload();
  }
}
