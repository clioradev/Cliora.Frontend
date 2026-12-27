import { Component, computed, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { asyncAction } from '../../../../core/utils/async-action';
import { AreaTextoComponent } from '../../../../shared/components/area-texto/area-texto.component';

const MAX_LENGTH_MENSAJE = 2000;

/** Recuadro para mandar un texto a Cliora. La introducción va como contenido del componente. */
@Component({
  selector: 'app-formulario-mensaje',
  imports: [AreaTextoComponent, ReactiveFormsModule],
  templateUrl: './formulario-mensaje.component.html',
  styleUrl: './formulario-mensaje.component.scss',
})
export class FormularioMensajeComponent {
  readonly accion = input.required<(mensaje: string) => Observable<void>>();
  readonly placeholder = input('');
  readonly tituloEditor = input('Tu mensaje');
  readonly textoEnviado = input.required<string>();

  protected readonly maxLength = MAX_LENGTH_MENSAJE;

  protected readonly mensaje = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(MAX_LENGTH_MENSAJE)],
  });
  private readonly valorMensaje = toSignal(this.mensaje.valueChanges, { initialValue: '' });
  protected readonly caracteres = computed(() => this.valorMensaje().length);
  protected readonly puedeEnviar = computed(
    () => this.valorMensaje().trim().length > 0 && this.valorMensaje().length <= MAX_LENGTH_MENSAJE,
  );

  private readonly enviarAction = asyncAction((mensaje: string) => this.accion()(mensaje), {
    onSuccess: () => this.mensaje.reset(),
    defaultErrorMessage: 'No se ha podido enviar el mensaje. Inténtalo de nuevo más tarde.',
  });
  protected readonly enviando = this.enviarAction.loading;
  protected readonly error = this.enviarAction.error;
  protected readonly enviado = this.enviarAction.success;

  protected enviar(): void {
    if (this.puedeEnviar()) {
      this.enviarAction.run(this.mensaje.value.trim());
    }
  }

  protected escribirOtro(): void {
    this.enviarAction.reset();
  }
}
