import { Component, inject } from '@angular/core';
import { FormularioMensajeComponent } from '../../components/formulario-mensaje/formulario-mensaje.component';
import { ContactoService } from '../../data-access/contacto.service';

@Component({
  selector: 'app-sugerencias',
  imports: [FormularioMensajeComponent],
  templateUrl: './sugerencias.component.html',
  styleUrl: '../../informacion-pagina.scss',
})
export class SugerenciasComponent {
  private readonly contactoService = inject(ContactoService);

  protected readonly enviar = (texto: string) => this.contactoService.enviarSugerencia(texto);
}
