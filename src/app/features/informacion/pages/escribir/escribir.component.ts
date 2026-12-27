import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { FormularioMensajeComponent } from '../../components/formulario-mensaje/formulario-mensaje.component';
import { ContactoService } from '../../data-access/contacto.service';

@Component({
  selector: 'app-escribir',
  imports: [FormularioMensajeComponent, RouterLink],
  templateUrl: './escribir.component.html',
  styleUrl: '../../informacion-pagina.scss',
})
export class EscribirComponent {
  private readonly contactoService = inject(ContactoService);
  private readonly authService = inject(AuthService);

  protected readonly esAutor = computed(() => this.authService.tieneRol('Autor'));
  protected readonly enviar = (mensaje: string) => this.contactoService.solicitarInformacionAutor(mensaje);
}
