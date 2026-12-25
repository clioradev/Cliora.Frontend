import { HttpErrorResponse } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';
import { catchError, concat, EMPTY, last, map, Observable, of, retry, tap, throwError, timer } from 'rxjs';
import {
  ElegirOpcionResponse,
  Final,
  FinalizarAventuraResponse,
  Nodo,
  Personaje,
  VolverAtrasResponse,
} from '../models/partida.model';
import { PartidaService } from './partida.service';

const CLAVE = 'cliora.lectura-abierta';
const NO_VALE = 409;

/** Aventura de la página de inicio: se lee sin cuenta. */
export interface AventuraInicio {
  idAventura: number;
  idVersionAventura: number;
  titulo: string;
  descripcion: string | null;
  caratulaUrl: string | null;
  duracion: number | null;
  universo: string;
}

interface Lectura {
  idAventura: number;
  idVersionAventura: number;
  inicio: string;
  /** Todo lo decidido, en orden. El servidor rehace la partida a partir de esto. */
  pasos: { idOpcion: number; idResultado: number }[];
  terminada: boolean;
}

interface Estado {
  /** Aventura abierta ahora. */
  actual: number | null;
  lecturas: Lectura[];
}

/**
 * Sustituye a PartidaService cuando se lee sin cuenta: las mismas pantallas, pero la partida vive en
 * este navegador hasta que se crea una cuenta y se vincula a ella.
 */
@Injectable({ providedIn: 'root' })
export class LecturaAbiertaService extends PartidaService {
  private readonly url = `${this.baseUrl}/LecturaAbierta`;
  private readonly estado = signal<Estado>(leer());

  private readonly actual = computed(() => this.lectura(this.estado().actual));

  lectura(idAventura: number | null): Lectura | undefined {
    return this.estado().lecturas.find((l) => l.idAventura === idAventura);
  }

  obtenerAventuras(): Observable<AventuraInicio[]> {
    return this.http.get<AventuraInicio[]>(this.url);
  }

  /** Sigue por donde se dejó o, si no se había empezado o ya se terminó, empieza desde el principio. */
  abrir(aventura: AventuraInicio): Observable<Nodo> {
    const guardada = this.lectura(aventura.idAventura);
    this.guardar(
      guardada && !guardada.terminada
        ? guardada
        : {
            idAventura: aventura.idAventura,
            idVersionAventura: aventura.idVersionAventura,
            inicio: new Date().toISOString(),
            pasos: [],
            terminada: false,
          },
    );
    return this.getNodo();
  }

  override getNodo(): Observable<Nodo> {
    // Volver atrás en el navegador desde el final no es un recorrido estropeado: no hay que olvidarlo.
    return this.actual()?.terminada ? throwError(() => new Error('Lectura terminada')) : this.pedir<Nodo>('Nodo');
  }

  override getFinal(): Observable<Final> {
    return this.pedir<Final>('Final');
  }

  override getPersonaje(): Observable<Personaje> {
    return this.pedir<Personaje>('Personaje');
  }

  override elegirOpcion(idOpcion: number): Observable<ElegirOpcionResponse> {
    const lectura = this.actual();
    if (!lectura) {
      return throwError(() => new Error('Sin lectura abierta'));
    }
    return this.http
      .post<ElegirOpcionResponse & { idResultado: number }>(`${this.url}/ElegirOpcion`, { ...lectura, idOpcion })
      .pipe(
        tap(({ idResultado, idFinal }) =>
          this.guardar({
            ...lectura,
            pasos: [...lectura.pasos, { idOpcion, idResultado }],
            terminada: idFinal !== null,
          }),
        ),
      );
  }

  override volverAtras(): Observable<VolverAtrasResponse> {
    const lectura = this.actual();
    if (lectura) {
      this.guardar({ ...lectura, pasos: lectura.pasos.slice(0, -1) });
    }
    return this.getNodo().pipe(map((nodo) => ({ idNodoActual: nodo.idNodo })));
  }

  override finalizarAventura(): Observable<FinalizarAventuraResponse> {
    return of({ idAventura: this.estado().actual!, esInfantil: false });
  }

  /**
   * Pasa a la cuenta recién creada lo leído en este navegador. Nunca falla, para no estropear el
   * registro: lo que no se haya podido guardar se queda aquí.
   */
  vincular(): Observable<void> {
    const peticiones = this.estado()
      .lecturas.filter((l) => l.pasos.length > 0)
      .map((lectura) =>
        this.http.post<void>(`${this.baseUrl}/Partida/Vincular`, lectura).pipe(
          retry({ count: 2, delay: (error) => (noVale(error) ? throwError(() => error) : timer(1000)) }),
          tap(() => this.olvidar(lectura.idAventura)),
          catchError((error: unknown) => {
            if (noVale(error)) {
              this.olvidar(lectura.idAventura);
            }
            return EMPTY;
          }),
        ),
      );
    return concat(...peticiones).pipe(last(null, undefined));
  }

  private pedir<T>(recurso: string): Observable<T> {
    const lectura = this.actual();
    if (!lectura) {
      return throwError(() => new Error('Sin lectura abierta'));
    }
    return this.http.post<T>(`${this.url}/${recurso}`, lectura).pipe(
      catchError((error: unknown) => {
        // La aventura ha cambiado o se ha retirado: lo guardado ya no sirve y toca empezar de nuevo.
        if (noVale(error)) {
          this.olvidar(lectura.idAventura);
        }
        return throwError(() => error);
      }),
    );
  }

  private guardar(lectura: Lectura): void {
    this.escribir({
      actual: lectura.idAventura,
      lecturas: [...this.estado().lecturas.filter((l) => l.idAventura !== lectura.idAventura), lectura],
    });
  }

  private olvidar(idAventura: number): void {
    const { actual, lecturas } = this.estado();
    this.escribir({
      actual: actual === idAventura ? null : actual,
      lecturas: lecturas.filter((l) => l.idAventura !== idAventura),
    });
  }

  private escribir(estado: Estado): void {
    this.estado.set(estado);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch {
      // Modo privado o almacenamiento lleno: se puede leer igual, pero no sobrevive a recargar la página.
    }
  }
}

function noVale(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === NO_VALE;
}

function leer(): Estado {
  try {
    const estado = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Estado | null;
    if (estado && Array.isArray(estado.lecturas) && estado.lecturas.every((l) => Array.isArray(l.pasos))) {
      return estado;
    }
  } catch {
    // Sin almacenamiento o con datos estropeados: se empieza de cero.
  }
  return { actual: null, lecturas: [] };
}
