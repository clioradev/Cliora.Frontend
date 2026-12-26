import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { asyncAction } from '../../../../core/utils/async-action';
import { AventuraInicio, LecturaAbiertaService } from '../../../home/data-access/lectura-abierta.service';

@Component({
  selector: 'app-portal',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './portal.component.html',
  styleUrl: './portal.component.scss',
})
export class PortalComponent {
  private readonly router = inject(Router);

  private readonly lecturaAbierta = inject(LecturaAbiertaService);

  protected readonly modalAbierto = signal(false);

  // Aventuras que se leen sin cuenta. Si no se pueden cargar, la página queda como si no hubiera ninguna.
  private readonly aventurasResource = rxResource({ stream: () => this.lecturaAbierta.obtenerAventuras() });
  protected readonly aventuras = computed(() =>
    (this.aventurasResource.hasValue() ? this.aventurasResource.value() : []).map((aventura) => ({
      ...aventura,
      lectura: this.lecturaAbierta.lectura(aventura.idAventura),
    })),
  );

  private readonly leerAction = asyncAction((aventura: AventuraInicio) => this.lecturaAbierta.abrir(aventura), {
    onSuccess: (nodo, { idAventura }) =>
      void this.router.navigate(['/probar/partida', nodo.idNodo], { queryParams: { idAventura } }),
    defaultErrorMessage: 'No se ha podido abrir la aventura. Inténtalo de nuevo.',
  });
  protected readonly abriendo = this.leerAction.loading;
  protected readonly errorLeer = this.leerAction.error;

  protected leer(aventura: AventuraInicio): void {
    this.leerAction.run(aventura);
  }

  /**
   * Muestra de una sola decisión, para que quien llega pruebe lo que distingue a Cliora antes de
   * registrarse. Las cuatro opciones y sus consecuencias son las reales del arranque de «El convoy de
   * acero» (N1-01 y N2-01), resumidas.
   */
  protected readonly opciones = [
    {
      texto: 'Aprenderse los setenta nombres que leyó el pregonero',
      consecuencia:
        'Algunas noches, cuando no consigue dormir, Batsha todavía recita los setenta nombres, en el mismo orden, empezando siempre por el de su padre. A veces piensa que esa lista es lo único verdaderamente suyo. Otras, que es una cadena.',
    },
    {
      texto: 'Escribir con tiza el nombre de su padre en la pared del edificio de acero',
      consecuencia:
        'Los soldados lo cogieron antes de terminar la última letra, y la paliza le enseñó otra cosa: las palabras escritas molestan más que los gritos. Desde entonces escribe. Se hizo maestro para poder hacerlo delante de otros y, de noche, es la mano que redacta los panfletos de la célula.',
    },
    {
      texto: 'Tirarle una piedra al soldado que se ríe',
      consecuencia:
        'Batsha tiene una cicatriz pequeña en la ceja que la gente confunde con una arruga. Sigue sin saber pelear, pero cuando alguien le cuenta una injusticia todavía se le tensa el brazo, como si la mano buscara algo en el suelo.',
    },
    {
      texto: 'Quedarse junto a la valla hasta que se lleven los cuerpos',
      consecuencia:
        'Desde aquella tarde es siempre el que se queda. En la célula admiran su calma, y también le temen un poco, porque nadie sabe qué hay debajo. Él tampoco.',
    },
  ];
  protected readonly elegida = signal<number | null>(null);

  protected cerrarModal(): void {
    void this.router.navigateByUrl('/bienvenida');
  }
}
