import { AreaTextoComponent } from '../../../../shared/components/area-texto/area-texto.component';
import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { asyncAction } from '../../../../core/utils/async-action';
import { ConfirmarEliminarModalComponent } from '../../../../shared/components/confirmar-eliminar-modal/confirmar-eliminar-modal.component';
import { IconoComponent } from '../../../../shared/components/icono/icono.component';
import { CaracteristicaFormModalComponent } from '../../components/caracteristica-form-modal/caracteristica-form-modal.component';
import { CrearNodoDestinoModalComponent } from '../../components/crear-nodo-destino-modal/crear-nodo-destino-modal.component';
import { EventoFormModalComponent } from '../../components/evento-form-modal/evento-form-modal.component';
import { AutorService } from '../../data-access/autor.service';
import {
  CaracteristicaAutor,
  CondicionAutor,
  ContenidoNodoAutor,
  EfectoAutor,
  EnumOperacionCondicion,
  EnumOperacionEfecto,
  EventoAutor,
  EventoCondicionAutor,
  FinalAutor,
  GrupoCondicionAutor,
  NodoArbol,
  NodoAutorResumen,
  OpcionArbol,
  ResultadoAutor,
} from '../../models/autor.model';
import { valorDe } from '../../../../core/utils/valor-de';
import { ErrorCargaComponent } from '../../../../shared/components/error-carga/error-carga.component';

type Rama = 'resultado' | 'resultadoFracaso';

@Component({
  selector: 'app-nodo-form',
  imports: [ErrorCargaComponent, AreaTextoComponent, 
    ReactiveFormsModule,
    NgTemplateOutlet,
    IconoComponent,
    ConfirmarEliminarModalComponent,
    CrearNodoDestinoModalComponent,
    CaracteristicaFormModalComponent,
    EventoFormModalComponent,
  ],
  templateUrl: './nodo-form.component.html',
  styleUrl: './nodo-form.component.scss',
})
export class NodoFormComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly autorService = inject(AutorService);
  private readonly fb = inject(FormBuilder);

  protected readonly EnumOperacionCondicion = EnumOperacionCondicion;
  protected readonly EnumOperacionEfecto = EnumOperacionEfecto;

  protected readonly idAventura = Number(this.route.snapshot.paramMap.get('idAventura'));
  protected readonly idNodo = Number(this.route.snapshot.paramMap.get('idNodo'));

  protected readonly operacionCondicionOpciones = [
    { valor: EnumOperacionCondicion.Igual, etiqueta: 'Igual a' },
    { valor: EnumOperacionCondicion.Distinto, etiqueta: 'Distinto de' },
    { valor: EnumOperacionCondicion.Mayor, etiqueta: 'Mayor que' },
    { valor: EnumOperacionCondicion.MayorOIgual, etiqueta: 'Mayor o igual que' },
    { valor: EnumOperacionCondicion.Menor, etiqueta: 'Menor que' },
    { valor: EnumOperacionCondicion.MenorOIgual, etiqueta: 'Menor o igual que' },
  ];

  protected readonly operacionEfectoOpciones = [
    { valor: EnumOperacionEfecto.Sumar, etiqueta: 'Sumar' },
    { valor: EnumOperacionEfecto.Establecer, etiqueta: 'Establecer' },
  ];

  protected readonly nodoResource = rxResource({
    params: () => this.idNodo,
    stream: ({ params }) => this.autorService.getNodo(params),
  });
  protected readonly cargando = this.nodoResource.isLoading;
  protected readonly nodo = valorDe(this.nodoResource);
  protected readonly esLibro = computed(() => this.nodo()?.esLibro ?? false);
  protected readonly idEscenaActual = computed(() => this.nodo()?.idEscena ?? 0);
  protected readonly escenasDisponibles = computed(() => this.nodo()?.escenasDisponibles ?? []);

  private readonly caracteristicasResource = rxResource({
    params: () => this.idAventura,
    stream: ({ params }) => this.autorService.getCaracteristicas(params),
  });
  protected readonly caracteristicas = valorDe(this.caracteristicasResource);

  private readonly eventosResource = rxResource({
    params: () => this.idAventura,
    stream: ({ params }) => this.autorService.getEventos(params),
  });
  protected readonly eventos = valorDe(this.eventosResource);

  // Las condiciones pueden mirar también eventos de aventuras anteriores de la campaña (nunca
  // posteriores); los efectos solo los de esta aventura (`eventos`).
  private readonly eventosCondicionResource = rxResource({
    params: () => this.idAventura,
    stream: ({ params }) => this.autorService.getEventosCondicion(params),
  });
  private readonly eventosCondicion = valorDe(this.eventosCondicionResource, []);
  protected readonly gruposEventosCondicion = computed(() => {
    const grupos: { etiqueta: string; eventos: EventoCondicionAutor[] }[] = [];
    let idAventuraGrupo: number | null = null;
    for (const evento of this.eventosCondicion()) {
      if (evento.idAventura !== idAventuraGrupo) {
        idAventuraGrupo = evento.idAventura;
        grupos.push({
          etiqueta:
            evento.idAventura === this.idAventura
              ? 'Esta aventura'
              : `${evento.ordenAventura}. ${evento.tituloAventura}`,
          eventos: [],
        });
      }
      grupos[grupos.length - 1].eventos.push(evento);
    }
    return grupos;
  });

  protected readonly errorValidacion = signal<string | null>(null);

  protected readonly CREAR_NODO_DESTINO = '__crear__';
  protected readonly CREAR_CARACTERISTICA = '__crear_caracteristica__';
  protected readonly CREAR_EVENTO = '__crear_evento__';
  protected readonly nodosDisponibles = signal<NodoAutorResumen[]>([]);
  protected readonly finalesDisponibles = signal<FinalAutor[]>([]);

  protected readonly opcionIndexCreandoDestino = signal<{ opcionIndex: number; rama: Rama } | null>(null);

  protected readonly efectoCreandoVariable = signal<{
    opcionIndex: number;
    rama: Rama;
    efectoIndex: number;
    tipo: 'caracteristica' | 'evento';
  } | null>(null);

  protected readonly condicionCreandoVariable = signal<{
    grupos: FormArray;
    grupoIndex: number;
    condicionIndex: number;
    tipo: 'caracteristica' | 'evento';
  } | null>(null);

  protected readonly opcionIndexCreandoCaracteristicaTirada = signal<number | null>(null);

  protected readonly eliminarContenidoIndex = signal<number | null>(null);
  protected readonly eliminarOpcionIndex = signal<number | null>(null);

  private crearContenidoGroup(contenido?: ContenidoNodoAutor) {
    return this.fb.group({
      idContenidoNodo: this.fb.nonNullable.control<number | null>(contenido?.idContenidoNodo ?? null),
      texto: this.fb.nonNullable.control(contenido?.texto ?? ''),
      imagenUrl: this.fb.nonNullable.control<string | null>(contenido?.imagenUrl ?? null),
      audioUrl: this.fb.nonNullable.control<string | null>(contenido?.audioUrl ?? null),
      gruposCondicion: this.fb.array((contenido?.gruposCondicion ?? []).map((g) => this.crearGrupoCondicionGroup(g))),
    });
  }

  private crearCondicionGroup(condicion?: CondicionAutor) {
    return this.fb.group({
      tipoVariable: this.fb.nonNullable.control<'caracteristica' | 'evento'>(
        condicion?.idEvento != null ? 'evento' : 'caracteristica',
      ),
      idCaracteristica: this.fb.nonNullable.control<number | null>(
        condicion?.idCaracteristica ?? (condicion ? null : this.primeraCaracteristica()),
      ),
      idEvento: this.fb.nonNullable.control<number | null>(condicion?.idEvento ?? null),
      operacion: this.fb.nonNullable.control(condicion?.operacion ?? EnumOperacionCondicion.Igual, [
        Validators.required,
      ]),
      valor: this.fb.nonNullable.control(condicion?.valor ?? 0, [Validators.required]),
      marcado: this.fb.nonNullable.control(condicion?.idEvento != null ? condicion.valor !== 0 : true),
    });
  }

  private crearGrupoCondicionGroup(grupo?: GrupoCondicionAutor) {
    return this.fb.group({
      condiciones: this.fb.array((grupo?.condiciones ?? []).map((c) => this.crearCondicionGroup(c))),
    });
  }

  private primeraCaracteristica(): number | null {
    return this.caracteristicas()?.[0]?.idCaracteristica ?? null;
  }

  private primerEvento(): number | null {
    return this.eventos()?.[0]?.idEvento ?? null;
  }

  private primerEventoCondicion(): number | null {
    const lista = this.eventosCondicion();
    return (lista.find((e) => e.idAventura === this.idAventura) ?? lista[0])?.idEvento ?? null;
  }

  /** Un evento recién creado es de esta aventura: también pasa a estar disponible en las condiciones. */
  private anadirEventoCreado(evento: EventoAutor): void {
    this.eventosResource.value.update((lista) => [...(lista ?? []), evento]);
    this.eventosCondicionResource.value.update((lista) => {
      const actual = (lista ?? []).find((e) => e.idAventura === this.idAventura);
      return [
        ...(lista ?? []),
        {
          ...evento,
          idAventura: this.idAventura,
          tituloAventura: actual?.tituloAventura ?? '',
          ordenAventura: actual?.ordenAventura ?? 0,
        },
      ];
    });
  }

  private crearEfectoGroup(efecto?: EfectoAutor) {
    return this.fb.group({
      tipoVariable: this.fb.nonNullable.control<'caracteristica' | 'evento'>(
        efecto?.idEvento != null ? 'evento' : 'caracteristica',
      ),
      idCaracteristica: this.fb.nonNullable.control<number | null>(
        efecto?.idCaracteristica ?? (efecto ? null : this.primeraCaracteristica()),
      ),
      idEvento: this.fb.nonNullable.control<number | null>(
        efecto?.idEvento ?? (efecto ? null : this.primerEvento()),
      ),
      operacionEfecto: this.fb.nonNullable.control(efecto?.operacionEfecto ?? EnumOperacionEfecto.Sumar),
      valor: this.fb.nonNullable.control(efecto?.valor ?? 0),
      marcado: this.fb.nonNullable.control(efecto?.operacionEfecto !== EnumOperacionEfecto.EliminarEvento),
    });
  }

  private crearResultadoGroup(resultado?: ResultadoAutor | null) {
    return this.fb.group({
      tipoDestino: this.fb.nonNullable.control<'nodo' | 'final'>(
        resultado?.idFinal != null ? 'final' : 'nodo',
      ),
      idNodoDestino: this.fb.nonNullable.control<number | null>(resultado?.idNodoDestino ?? null),
      idFinal: this.fb.nonNullable.control<number | null>(resultado?.idFinal ?? null),
      efectos: this.fb.array((resultado?.efectos ?? []).map((e) => this.crearEfectoGroup(e))),
    });
  }

  private crearOpcionGroup(opcion?: OpcionArbol) {
    const tieneTirada = opcion?.dificultad != null;
    return this.fb.group({
      texto: this.fb.nonNullable.control(
        opcion?.texto ?? '',
        this.esLibro() ? [Validators.maxLength(500)] : [Validators.required, Validators.maxLength(500)],
      ),
      gruposCondicion: this.fb.array((opcion?.gruposCondicion ?? []).map((g) => this.crearGrupoCondicionGroup(g))),
      tieneTirada: this.fb.nonNullable.control(tieneTirada),
      idCaracteristicaTirada: this.fb.nonNullable.control<number | null>(opcion?.idCaracteristicaTirada ?? null),
      idCaracteristicaModificador: this.fb.nonNullable.control<number | null>(opcion?.idCaracteristicaModificador ?? null),
      dificultad: this.fb.nonNullable.control<number | null>(opcion?.dificultad ?? null),
      resultadoVisible: this.fb.nonNullable.control(opcion?.resultadoVisible ?? false),
      resultado: this.crearResultadoGroup(opcion?.resultado),
      resultadoFracaso: this.crearResultadoGroup(opcion?.resultadoFracaso),
    });
  }

  protected readonly form = this.fb.group({
    titulo: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(200)]),
    contenidos: this.fb.array<ReturnType<typeof this.crearContenidoGroup>>([]),
    opciones: this.fb.array<ReturnType<typeof this.crearOpcionGroup>>([]),
  });

  protected get contenidos(): FormArray {
    return this.form.controls.contenidos;
  }

  protected get opciones(): FormArray {
    return this.form.controls.opciones;
  }

  constructor() {
    effect(() => {
      const nodo = this.nodo();
      if (nodo) {
        this.precargarFormulario(nodo);
      }
    });
  }

  private precargarFormulario(nodo: NodoArbol): void {
    this.form.patchValue({ titulo: nodo.titulo });
    this.nodosDisponibles.set(nodo.nodosDisponibles);
    this.finalesDisponibles.set(nodo.finalesDisponibles);

    this.contenidos.clear();
    const contenidos: Array<ContenidoNodoAutor | undefined> = nodo.contenidos.length > 0 ? nodo.contenidos : [undefined];
    contenidos.forEach((c) => this.contenidos.push(this.crearContenidoGroup(c)));

    this.opciones.clear();
    if (nodo.esLibro && nodo.opciones.length === 0) {
      // Un nodo de libro siempre tiene una única opción: si nace vacío (recién creado), se le añade
      // ya para que el autor no tenga que pulsar "Añadir opción" (oculto en libros).
      this.opciones.push(this.crearOpcionGroup());
    } else {
      nodo.opciones.forEach((o) => this.opciones.push(this.crearOpcionGroup(o)));
    }
  }

  protected agregarContenido(despuesDeIndex?: number): void {
    const nuevo = this.crearContenidoGroup();
    if (despuesDeIndex === undefined) {
      this.contenidos.push(nuevo);
    } else {
      this.contenidos.insert(despuesDeIndex + 1, nuevo);
    }
  }

  protected pedirEliminarContenido(index: number): void {
    this.eliminarContenidoIndex.set(index);
  }

  protected cerrarEliminarContenido(): void {
    this.eliminarContenidoIndex.set(null);
  }

  protected readonly confirmarEliminarContenido = (): Observable<void> => {
    const index = this.eliminarContenidoIndex();
    if (index !== null) {
      this.contenidos.removeAt(index);
    }
    return of(undefined);
  };

  private readonly subirImagenAction = asyncAction(
    (index: number, archivo: File) => {
      const idContenidoNodo = this.contenidos.at(index).get('idContenidoNodo')!.value as number;
      return this.autorService.subirImagenContenidoNodo(idContenidoNodo, archivo);
    },
    {
      onSuccess: (contenido, index) => this.contenidos.at(index).patchValue({ imagenUrl: contenido.imagenUrl }),
      defaultErrorMessage: 'No se ha podido subir la imagen.',
    },
  );
  protected readonly subiendoImagen = this.subirImagenAction.loading;
  protected readonly errorImagen = this.subirImagenAction.error;

  private readonly subirAudioAction = asyncAction(
    (index: number, archivo: File) => {
      const idContenidoNodo = this.contenidos.at(index).get('idContenidoNodo')!.value as number;
      return this.autorService.subirAudioContenidoNodo(idContenidoNodo, archivo);
    },
    {
      onSuccess: (contenido, index) => this.contenidos.at(index).patchValue({ audioUrl: contenido.audioUrl }),
      defaultErrorMessage: 'No se ha podido subir el audio.',
    },
  );
  protected readonly subiendoAudio = this.subirAudioAction.loading;
  protected readonly errorAudio = this.subirAudioAction.error;

  protected seleccionarImagen(index: number, files: FileList | null): void {
    const archivo = files?.[0];
    if (archivo) {
      this.subirImagenAction.run(index, archivo);
    }
  }

  protected seleccionarAudio(index: number, files: FileList | null): void {
    const archivo = files?.[0];
    if (archivo) {
      this.subirAudioAction.run(index, archivo);
    }
  }

  private readonly eliminarImagenAction = asyncAction(
    (index: number) => {
      const idContenidoNodo = this.contenidos.at(index).get('idContenidoNodo')!.value as number;
      return this.autorService.eliminarImagenContenidoNodo(idContenidoNodo);
    },
    {
      onSuccess: (_contenido, index) => this.contenidos.at(index).patchValue({ imagenUrl: null }),
      defaultErrorMessage: 'No se ha podido quitar la imagen.',
    },
  );
  protected readonly eliminandoImagen = this.eliminarImagenAction.loading;
  protected readonly errorEliminarImagen = this.eliminarImagenAction.error;

  private readonly eliminarAudioAction = asyncAction(
    (index: number) => {
      const idContenidoNodo = this.contenidos.at(index).get('idContenidoNodo')!.value as number;
      return this.autorService.eliminarAudioContenidoNodo(idContenidoNodo);
    },
    {
      onSuccess: (_contenido, index) => this.contenidos.at(index).patchValue({ audioUrl: null }),
      defaultErrorMessage: 'No se ha podido quitar el audio.',
    },
  );
  protected readonly eliminandoAudio = this.eliminarAudioAction.loading;
  protected readonly errorEliminarAudio = this.eliminarAudioAction.error;

  protected eliminarImagenContenido(index: number): void {
    this.eliminarImagenAction.run(index);
  }

  protected eliminarAudioContenido(index: number): void {
    this.eliminarAudioAction.run(index);
  }

  protected agregarOpcion(): void {
    if (this.esLibro()) {
      return;
    }
    this.opciones.push(this.crearOpcionGroup());
  }

  protected pedirEliminarOpcion(index: number): void {
    if (this.esLibro()) {
      return;
    }
    this.eliminarOpcionIndex.set(index);
  }

  protected cerrarEliminarOpcion(): void {
    this.eliminarOpcionIndex.set(null);
  }

  protected readonly confirmarEliminarOpcion = (): Observable<void> => {
    const index = this.eliminarOpcionIndex();
    if (index !== null) {
      this.opciones.removeAt(index);
    }
    return of(undefined);
  };

  protected resultadoGroupDe(opcionIndex: number, rama: Rama): FormGroup {
    return this.opciones.at(opcionIndex).get(rama) as FormGroup;
  }

  protected onSeleccionNodoDestino(opcionIndex: number, rama: Rama, valor: string): void {
    if (valor === this.CREAR_NODO_DESTINO) {
      this.resultadoGroupDe(opcionIndex, rama).get('idNodoDestino')!.setValue(null);
      this.opcionIndexCreandoDestino.set({ opcionIndex, rama });
    }
  }

  protected onNodoDestinoCreado(nodo: NodoAutorResumen): void {
    this.nodosDisponibles.update((lista) => [...lista, nodo]);
    const destino = this.opcionIndexCreandoDestino();
    if (destino) {
      this.resultadoGroupDe(destino.opcionIndex, destino.rama).get('idNodoDestino')!.setValue(nodo.idNodo);
    }
    this.opcionIndexCreandoDestino.set(null);
  }

  protected cerrarModalNodoDestino(): void {
    this.opcionIndexCreandoDestino.set(null);
  }

  protected onCambioTipoEfecto(opcionIndex: number, rama: Rama, efectoIndex: number): void {
    const grupo = this.efectosDe(opcionIndex, rama).at(efectoIndex);
    const tipoVariable = grupo.get('tipoVariable')!.value as 'caracteristica' | 'evento';
    grupo.patchValue({
      idCaracteristica: tipoVariable === 'caracteristica' ? this.primeraCaracteristica() : null,
      idEvento: tipoVariable === 'evento' ? this.primerEvento() : null,
      operacionEfecto: EnumOperacionEfecto.Sumar,
      marcado: true,
    });
  }

  protected abrirCrearCaracteristica(opcionIndex: number, rama: Rama, efectoIndex: number): void {
    this.efectoCreandoVariable.set({ opcionIndex, rama, efectoIndex, tipo: 'caracteristica' });
  }

  protected abrirCrearEvento(opcionIndex: number, rama: Rama, efectoIndex: number): void {
    this.efectoCreandoVariable.set({ opcionIndex, rama, efectoIndex, tipo: 'evento' });
  }

  protected onSeleccionCaracteristica(opcionIndex: number, rama: Rama, efectoIndex: number, valor: string): void {
    if (valor === this.CREAR_CARACTERISTICA) {
      this.efectosDe(opcionIndex, rama).at(efectoIndex).get('idCaracteristica')!.setValue(this.primeraCaracteristica());
      this.abrirCrearCaracteristica(opcionIndex, rama, efectoIndex);
    }
  }

  protected onSeleccionEvento(opcionIndex: number, rama: Rama, efectoIndex: number, valor: string): void {
    if (valor === this.CREAR_EVENTO) {
      this.efectosDe(opcionIndex, rama).at(efectoIndex).get('idEvento')!.setValue(this.primerEvento());
      this.abrirCrearEvento(opcionIndex, rama, efectoIndex);
    }
  }

  protected cerrarModalVariable(): void {
    this.efectoCreandoVariable.set(null);
  }

  protected onCaracteristicaCreada(caracteristica: CaracteristicaAutor): void {
    this.caracteristicasResource.value.update((lista) => [...(lista ?? []), caracteristica]);
    const destino = this.efectoCreandoVariable();
    if (destino) {
      this.efectosDe(destino.opcionIndex, destino.rama)
        .at(destino.efectoIndex)
        .get('idCaracteristica')!
        .setValue(caracteristica.idCaracteristica);
    }
    this.efectoCreandoVariable.set(null);
  }

  protected onEventoCreado(evento: EventoAutor): void {
    this.anadirEventoCreado(evento);
    const destino = this.efectoCreandoVariable();
    if (destino) {
      this.efectosDe(destino.opcionIndex, destino.rama).at(destino.efectoIndex).get('idEvento')!.setValue(evento.idEvento);
    }
    this.efectoCreandoVariable.set(null);
  }

  protected onSeleccionCaracteristicaTirada(opcionIndex: number, valor: string): void {
    if (valor === this.CREAR_CARACTERISTICA) {
      this.opciones.at(opcionIndex).get('idCaracteristicaTirada')!.setValue(null);
      this.opcionIndexCreandoCaracteristicaTirada.set(opcionIndex);
    }
  }

  protected onCaracteristicaTiradaCreada(caracteristica: CaracteristicaAutor): void {
    this.caracteristicasResource.value.update((lista) => [...(lista ?? []), caracteristica]);
    const opcionIndex = this.opcionIndexCreandoCaracteristicaTirada();
    if (opcionIndex !== null) {
      this.opciones.at(opcionIndex).get('idCaracteristicaTirada')!.setValue(caracteristica.idCaracteristica);
    }
    this.opcionIndexCreandoCaracteristicaTirada.set(null);
  }

  protected cerrarModalCaracteristicaTirada(): void {
    this.opcionIndexCreandoCaracteristicaTirada.set(null);
  }

  protected gruposCondicionDe(control: AbstractControl): FormArray {
    return control.get('gruposCondicion') as FormArray;
  }

  protected agregarGrupoCondicion(grupos: FormArray): void {
    grupos.push(this.crearGrupoCondicionGroup());
  }

  protected quitarGrupoCondicion(grupos: FormArray, grupoIndex: number): void {
    grupos.removeAt(grupoIndex);
  }

  protected condicionesDe(grupos: FormArray, grupoIndex: number): FormArray {
    return (grupos.at(grupoIndex) as FormGroup).get('condiciones') as FormArray;
  }

  protected agregarCondicion(grupos: FormArray, grupoIndex: number): void {
    this.condicionesDe(grupos, grupoIndex).push(this.crearCondicionGroup());
  }

  protected quitarCondicion(grupos: FormArray, grupoIndex: number, condicionIndex: number): void {
    this.condicionesDe(grupos, grupoIndex).removeAt(condicionIndex);
  }

  protected onCambioTipoCondicion(grupos: FormArray, grupoIndex: number, condicionIndex: number): void {
    const condicion = this.condicionesDe(grupos, grupoIndex).at(condicionIndex);
    const tipoVariable = condicion.get('tipoVariable')!.value as 'caracteristica' | 'evento';
    condicion.patchValue({
      idCaracteristica: tipoVariable === 'caracteristica' ? this.primeraCaracteristica() : null,
      idEvento: tipoVariable === 'evento' ? this.primerEventoCondicion() : null,
      operacion: EnumOperacionCondicion.Igual,
      marcado: true,
    });
  }

  protected abrirCrearCaracteristicaCondicion(grupos: FormArray, grupoIndex: number, condicionIndex: number): void {
    this.condicionCreandoVariable.set({ grupos, grupoIndex, condicionIndex, tipo: 'caracteristica' });
  }

  protected abrirCrearEventoCondicion(grupos: FormArray, grupoIndex: number, condicionIndex: number): void {
    this.condicionCreandoVariable.set({ grupos, grupoIndex, condicionIndex, tipo: 'evento' });
  }

  protected onSeleccionCaracteristicaCondicion(
    grupos: FormArray,
    grupoIndex: number,
    condicionIndex: number,
    valor: string,
  ): void {
    if (valor === this.CREAR_CARACTERISTICA) {
      this.condicionesDe(grupos, grupoIndex)
        .at(condicionIndex)
        .get('idCaracteristica')!
        .setValue(this.primeraCaracteristica());
      this.abrirCrearCaracteristicaCondicion(grupos, grupoIndex, condicionIndex);
    }
  }

  protected onSeleccionEventoCondicion(
    grupos: FormArray,
    grupoIndex: number,
    condicionIndex: number,
    valor: string,
  ): void {
    if (valor === this.CREAR_EVENTO) {
      this.condicionesDe(grupos, grupoIndex).at(condicionIndex).get('idEvento')!.setValue(this.primerEventoCondicion());
      this.abrirCrearEventoCondicion(grupos, grupoIndex, condicionIndex);
    }
  }

  protected cerrarModalVariableCondicion(): void {
    this.condicionCreandoVariable.set(null);
  }

  protected onCaracteristicaCreadaCondicion(caracteristica: CaracteristicaAutor): void {
    this.caracteristicasResource.value.update((lista) => [...(lista ?? []), caracteristica]);
    const destino = this.condicionCreandoVariable();
    if (destino) {
      this.condicionesDe(destino.grupos, destino.grupoIndex)
        .at(destino.condicionIndex)
        .get('idCaracteristica')!
        .setValue(caracteristica.idCaracteristica);
    }
    this.condicionCreandoVariable.set(null);
  }

  protected onEventoCreadoCondicion(evento: EventoAutor): void {
    this.anadirEventoCreado(evento);
    const destino = this.condicionCreandoVariable();
    if (destino) {
      this.condicionesDe(destino.grupos, destino.grupoIndex)
        .at(destino.condicionIndex)
        .get('idEvento')!
        .setValue(evento.idEvento);
    }
    this.condicionCreandoVariable.set(null);
  }

  protected efectosDe(opcionIndex: number, rama: Rama): FormArray {
    return this.resultadoGroupDe(opcionIndex, rama).get('efectos') as FormArray;
  }

  protected agregarEfecto(opcionIndex: number, rama: Rama): void {
    this.efectosDe(opcionIndex, rama).push(this.crearEfectoGroup());
  }

  protected quitarEfecto(opcionIndex: number, rama: Rama, efectoIndex: number): void {
    this.efectosDe(opcionIndex, rama).removeAt(efectoIndex);
  }

  protected marcarInicial(): void {
    this.autorService.marcarNodoInicial(this.idNodo).subscribe(() => this.nodoResource.reload());
  }

  private readonly guardarAction = asyncAction(
    () => {
      const raw = this.form.getRawValue();

      // Los <select> nativos entregan el valor elegido como string aunque el FormControl
      // esté tipado como number | null; aquí se normaliza antes de enviarlo al backend.
      const toNum = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number(v));

      const mapResultado = (r: (typeof raw.opciones)[number]['resultado']) => ({
        idNodoDestino: r.tipoDestino === 'nodo' ? toNum(r.idNodoDestino) : null,
        idFinal: r.tipoDestino === 'final' ? toNum(r.idFinal) : null,
        efectos: r.efectos.map((e) =>
          e.tipoVariable === 'evento'
            ? {
                idCaracteristica: null,
                idEvento: toNum(e.idEvento),
                operacionEfecto: e.marcado ? EnumOperacionEfecto.AnadirEvento : EnumOperacionEfecto.EliminarEvento,
                valor: null,
              }
            : {
                idCaracteristica: toNum(e.idCaracteristica),
                idEvento: null,
                operacionEfecto: toNum(e.operacionEfecto)!,
                valor: e.valor,
              },
        ),
      });

      const mapCondicion = (cond: (typeof raw.contenidos)[number]['gruposCondicion'][number]['condiciones'][number]) =>
        cond.tipoVariable === 'evento'
          ? {
              idCaracteristica: null,
              idEvento: toNum(cond.idEvento),
              operacion: EnumOperacionCondicion.Igual,
              valor: cond.marcado ? 1 : 0,
            }
          : { idCaracteristica: toNum(cond.idCaracteristica), idEvento: null, operacion: toNum(cond.operacion)!, valor: cond.valor };

      const dto = {
        titulo: raw.titulo,
        contenidos: raw.contenidos.map((c, index) => ({
          orden: index + 1,
          texto: c.texto,
          imagenUrl: c.imagenUrl,
          audioUrl: c.audioUrl,
          gruposCondicion: c.gruposCondicion.map((g) => ({
            condiciones: g.condiciones.map(mapCondicion),
          })),
        })),
        opciones: raw.opciones.map((o) => ({
          texto: o.texto,
          gruposCondicion: o.gruposCondicion.map((g) => ({
            condiciones: g.condiciones.map(mapCondicion),
          })),
          idCaracteristicaTirada: o.tieneTirada ? toNum(o.idCaracteristicaTirada) : null,
          idCaracteristicaModificador: o.tieneTirada ? toNum(o.idCaracteristicaModificador) : null,
          dificultad: o.tieneTirada ? o.dificultad : null,
          resultadoVisible: o.tieneTirada ? o.resultadoVisible : false,
          resultado: mapResultado(o.resultado),
          resultadoFracaso: o.tieneTirada ? mapResultado(o.resultadoFracaso) : null,
        })),
      };

      return this.autorService.guardarArbolNodo(this.idNodo, dto);
    },
    {
      onSuccess: () => this.nodoResource.reload(),
      defaultErrorMessage: 'No se ha podido guardar el nodo.',
    },
  );
  protected readonly guardando = this.guardarAction.loading;
  protected readonly error = this.guardarAction.error;

  protected guardar(): void {
    this.errorValidacion.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.opciones.length === 0) {
      this.errorValidacion.set('El nodo debe tener al menos una opción.');
      return;
    }

    const raw = this.form.getRawValue();

    const faltaTirada = raw.opciones.some((o) => o.tieneTirada && o.dificultad == null);
    if (faltaTirada) {
      this.errorValidacion.set('Cada opción con tirada debe tener una dificultad.');
      return;
    }

    const faltaDestino = (r: { tipoDestino: 'nodo' | 'final'; idNodoDestino: number | null; idFinal: number | null }) =>
      r.tipoDestino === 'nodo' ? r.idNodoDestino == null : r.idFinal == null;
    if (raw.opciones.some((o) => faltaDestino(o.resultado) || (o.tieneTirada && faltaDestino(o.resultadoFracaso)))) {
      this.errorValidacion.set('Cada resultado debe llevar a un nodo o a un final.');
      return;
    }

    const faltaVariable = (
      efectos: { tipoVariable: 'caracteristica' | 'evento'; idCaracteristica: number | null; idEvento: number | null }[],
    ) => efectos.some((e) => (e.tipoVariable === 'evento' ? e.idEvento == null : e.idCaracteristica == null));
    if (
      raw.opciones.some(
        (o) => faltaVariable(o.resultado.efectos) || (o.tieneTirada && faltaVariable(o.resultadoFracaso.efectos)),
      )
    ) {
      this.errorValidacion.set('Cada efecto debe tener una característica o un evento seleccionado.');
      return;
    }

    const gruposCondicionTodos = [
      ...raw.contenidos.flatMap((c) => c.gruposCondicion),
      ...raw.opciones.flatMap((o) => o.gruposCondicion),
    ];
    if (gruposCondicionTodos.some((g) => faltaVariable(g.condiciones))) {
      this.errorValidacion.set('Cada condición debe tener una característica o un evento seleccionado.');
      return;
    }

    this.guardarAction.run();
  }

  protected volver(): void {
    // Quien abre el nodo puede pedir volver a otro sitio (p. ej. a las alertas desde las que se abrió).
    // Solo rutas del autor, para que un enlace manipulado no saque de la aplicación.
    const volverA = this.route.snapshot.queryParamMap.get('volver');
    if (volverA?.startsWith('/autor/')) {
      void this.router.navigateByUrl(volverA);
      return;
    }
    void this.router.navigate(['/autor/aventura', this.idAventura], { queryParams: { tab: 'contenido' } });
  }
}
