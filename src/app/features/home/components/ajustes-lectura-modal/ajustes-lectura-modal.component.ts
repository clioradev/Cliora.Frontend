import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap } from 'rxjs';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { PreferenciasAplicadasService } from '../../../configuracion/data-access/preferencias-aplicadas.service';
import { PreferenciasService } from '../../../configuracion/data-access/preferencias.service';
import {
  ANCHO_LECTURA_OPCIONES,
  ESPACIADO_LINEAS_OPCIONES,
  OpcionEnum,
  Preferencias,
  TAMANO_FUENTE_OPCIONES,
  TEMA_OPCIONES,
  TIPOGRAFIA_OPCIONES,
} from '../../../configuracion/models/preferencias.model';

type AjusteLectura = 'tamanoFuente' | 'espaciadoLineas' | 'anchoLectura' | 'tipografia' | 'tema';

/**
 * «Aa» dentro del lector: lo que más se toca al leer (tamaño, interlineado, letra y tema) sin salir
 * de la escena. Se ve el cambio al momento y se guarda solo; el resto sigue en Más → Preferencias.
 */
@Component({
  selector: 'app-ajustes-lectura-modal',
  imports: [ModalComponent, RouterLink],
  templateUrl: './ajustes-lectura-modal.component.html',
  styleUrl: './ajustes-lectura-modal.component.scss',
})
export class AjustesLecturaModalComponent {
  private readonly preferenciasService = inject(PreferenciasService);
  private readonly preferenciasAplicadas = inject(PreferenciasAplicadasService);

  readonly cerrado = output<void>();

  protected readonly preferencias = signal<Preferencias | null>(null);
  protected readonly error = signal(false);

  protected readonly grupos: { campo: AjusteLectura; titulo: string; opciones: OpcionEnum[] }[] = [
    { campo: 'tamanoFuente', titulo: 'Tamaño de letra', opciones: TAMANO_FUENTE_OPCIONES },
    { campo: 'espaciadoLineas', titulo: 'Interlineado', opciones: ESPACIADO_LINEAS_OPCIONES },
    { campo: 'anchoLectura', titulo: 'Ancho del texto', opciones: ANCHO_LECTURA_OPCIONES },
    { campo: 'tipografia', titulo: 'Tipo de letra', opciones: TIPOGRAFIA_OPCIONES },
    { campo: 'tema', titulo: 'Tema', opciones: TEMA_OPCIONES },
  ];

  private readonly guardar$ = new Subject<Preferencias>();

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.preferenciasService
      .obtenerPreferencias()
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe({ next: (p) => this.preferencias.set(p), error: () => this.error.set(true) });

    // Se guarda un momento después del último toque, no en cada uno. No se cancela al cerrar: el
    // último cambio tiene que llegar al servidor aunque se cierre el panel enseguida.
    this.guardar$
      .pipe(
        debounceTime(400),
        switchMap((p) => this.preferenciasService.actualizarPreferencias(p)),
      )
      .subscribe({ error: () => this.error.set(true) });
  }

  protected elegir(campo: AjusteLectura, valor: number): void {
    const actuales = this.preferencias();
    if (!actuales || actuales[campo] === valor) {
      return;
    }
    const nuevas = { ...actuales, [campo]: valor };
    this.preferencias.set(nuevas);
    this.preferenciasAplicadas.aplicar(nuevas);
    this.guardar$.next(nuevas);
  }
}
