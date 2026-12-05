import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-portal',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './portal.component.html',
  styleUrl: './portal.component.scss',
})
export class PortalComponent {
  private readonly router = inject(Router);

  protected readonly modalAbierto = signal(false);

  /**
   * Muestra de una sola decisión, para que quien llega pruebe lo que distingue a Cliora antes de
   * registrarse. Las cuatro opciones y sus consecuencias son las reales del arranque de «El convoy de
   * acero» (N1-01 y N2-01), resumidas.
   */
  protected readonly opciones = [
    {
      texto: 'Aprenderse los setenta nombres que lee el pregonero',
      consecuencia:
        'Algunas noches, cuando no consigue dormir, Batsha todavía recita los setenta nombres, en el mismo orden, empezando siempre por el de su hermano. A veces piensa que esa lista es lo único verdaderamente suyo. Otras, que es una cadena.',
    },
    {
      texto: 'Escribir el nombre de su hermano con tiza en la pared',
      consecuencia:
        'Los soldados lo cogieron antes de terminar la última letra, y la paliza le enseñó otra cosa: las palabras escritas molestan más que los gritos. Desde entonces escribe. De día es maestro; de noche, la mano que redacta los panfletos de la célula.',
    },
    {
      texto: 'Tirarle una piedra al soldado que se ríe',
      consecuencia:
        'Batsha tiene una cicatriz pequeña en la ceja que la gente confunde con una arruga. Sigue sin saber pelear, pero cuando alguien le cuenta una injusticia todavía se le tensa el brazo, como si la mano buscara algo en el suelo.',
    },
    {
      texto: 'Quedarse quieto y mirar hasta que bajen el último cuerpo',
      consecuencia:
        'Desde aquella tarde es siempre el que se queda. En la célula admiran su calma, y también le temen un poco, porque nadie sabe qué hay debajo. Él tampoco.',
    },
  ];
  protected readonly elegida = signal<number | null>(null);

  protected cerrarModal(): void {
    void this.router.navigateByUrl('/bienvenida');
  }
}
