import { HttpClient } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api-base-url.token';
import { AuthService } from '../../../core/auth/auth.service';
import { Aventura, Campana } from '../../home/models/universo.model';
import { Carrito, CompraRealizada, ElementoRechazado, EstadoPago, Presupuesto } from '../models/tienda.model';

const CLAVE_ALMACENAMIENTO = 'cliora.carrito';

const CARRITO_VACIO: Carrito = { idsAventura: [], idsCampana: [] };

/**
 * Carrito guardado en el dispositivo (localStorage; en las apps de Capacitor también persiste).
 * Se guarda por usuario para que dos cuentas en el mismo navegador no compartan carrito.
 */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly authService = inject(AuthService);

  private readonly _carrito = signal<Carrito>(CARRITO_VACIO);
  readonly carrito = this._carrito.asReadonly();
  readonly cantidad = computed(() => this._carrito().idsAventura.length + this._carrito().idsCampana.length);

  /** Último aviso ("¡Aventura añadida!") para la burbuja del menú inferior; el id distingue avisos repetidos. */
  private readonly _aviso = signal<{ id: number; texto: string } | null>(null);
  readonly aviso = this._aviso.asReadonly();

  private readonly clave = computed(() => {
    const idUsuario = this.authService.currentUser()?.idUsuario;
    return idUsuario === undefined ? null : `${CLAVE_ALMACENAMIENTO}.${idUsuario}`;
  });

  constructor() {
    // Al cambiar de usuario (login, logout) se carga su carrito y se le quita lo que ya es suyo: una
    // compra confirmada por Stripe mientras no estaba en la web, o una aventura que ya pasó a gratis.
    effect(() => {
      const carrito = this.leer(this.clave());
      this._carrito.set(carrito);
      if (carrito.idsAventura.length + carrito.idsCampana.length > 0) {
        untracked(() =>
          this.obtenerPresupuesto(carrito).subscribe({
            next: (presupuesto) => this.quitarLoQueYaEsTuyo(presupuesto.rechazados),
            error: () => undefined,
          }),
        );
      }
    });
  }

  /** Saca del carrito lo que ya se puede leer y devuelve lo que ha quitado, para avisar. */
  quitarLoQueYaEsTuyo(rechazados: ElementoRechazado[]): ElementoRechazado[] {
    const tuyos = rechazados.filter((r) => r.yaEsTuyo);
    if (tuyos.length === 0) {
      return [];
    }
    const idsAventura = new Set(tuyos.map((r) => r.idAventura));
    const idsCampana = new Set(tuyos.map((r) => r.idCampana));
    this.guardar({
      idsAventura: this._carrito().idsAventura.filter((id) => !idsAventura.has(id)),
      idsCampana: this._carrito().idsCampana.filter((id) => !idsCampana.has(id)),
    });
    return tuyos;
  }

  contieneAventura(idAventura: number): boolean {
    return this._carrito().idsAventura.includes(idAventura);
  }

  contieneCampana(idCampana: number): boolean {
    return this._carrito().idsCampana.includes(idCampana);
  }

  anadirAventura(idAventura: number): void {
    if (!this.contieneAventura(idAventura)) {
      this.guardar({ ...this._carrito(), idsAventura: [...this._carrito().idsAventura, idAventura] });
    }
  }

  anadirCampana(idCampana: number): void {
    if (!this.contieneCampana(idCampana)) {
      this.guardar({ ...this._carrito(), idsCampana: [...this._carrito().idsCampana, idCampana] });
    }
  }

  /**
   * Una aventura continúa la anterior: si la anterior (que no sea un libro) también está bloqueada
   * y no va en el carrito, se añade con ella. Los libros se compran sueltos.
   */
  anadirAventuraConAnteriores(campana: Campana, aventura: Aventura): void {
    let anadidas = 0;
    if (!aventura.esLibro) {
      const indice = campana.aventuras.findIndex((a) => a.idAventura === aventura.idAventura);
      for (const anterior of campana.aventuras.slice(0, indice)) {
        if (anterior.bloqueada && !anterior.esLibro && !this.contieneAventura(anterior.idAventura)) {
          this.anadirAventura(anterior.idAventura);
          anadidas++;
        }
      }
    }
    this.anadirAventura(aventura.idAventura);
    this.avisar(anadidas > 0 ? '¡Aventuras añadidas!' : '¡Aventura añadida!');
  }

  /** La campaña ya incluye sus aventuras sueltas: se quitan para no cobrarlas dos veces. */
  anadirCampanaEntera(campana: Campana): void {
    for (const aventura of campana.aventuras) {
      this.quitarAventura(aventura.idAventura);
    }
    this.anadirCampana(campana.idCampana);
    this.avisar('¡Campaña añadida!');
  }

  avisar(texto: string): void {
    this._aviso.set({ id: Date.now(), texto });
  }

  quitarAventura(idAventura: number): void {
    this.guardar({ ...this._carrito(), idsAventura: this._carrito().idsAventura.filter((id) => id !== idAventura) });
  }

  quitarCampana(idCampana: number): void {
    this.guardar({ ...this._carrito(), idsCampana: this._carrito().idsCampana.filter((id) => id !== idCampana) });
  }

  vaciar(): void {
    this.guardar(CARRITO_VACIO);
  }

  obtenerPresupuesto(carrito: Carrito): Observable<Presupuesto> {
    return this.http.post<Presupuesto>(`${this.baseUrl}/Tienda/Presupuesto`, carrito);
  }

  /**
   * Compra el carrito. Con Stripe devuelve la URL de su página de pago (la compra queda pendiente);
   * si sale gratis o el pago es simulado, la compra ya está hecha.
   */
  comprar(carrito: Carrito, aceptaCondiciones: boolean): Observable<CompraRealizada> {
    return this.http.post<CompraRealizada>(`${this.baseUrl}/Tienda/Comprar`, { ...carrito, aceptaCondiciones });
  }

  /** Al volver de la página de pago: el servidor pregunta a Stripe y activa la compra si está pagada. */
  confirmarPago(idCompra: number): Observable<EstadoPago> {
    return this.http.post<EstadoPago>(`${this.baseUrl}/Tienda/Compras/Pago/${idCompra}/Confirmar`, {});
  }

  /** Al volver sin pagar: se anula la compra pendiente. */
  cancelarPago(idCompra: number): Observable<EstadoPago> {
    return this.http.post<EstadoPago>(`${this.baseUrl}/Tienda/Compras/Pago/${idCompra}/Cancelar`, {});
  }

  private guardar(carrito: Carrito): void {
    this._carrito.set(carrito);
    const clave = this.clave();
    if (clave === null) {
      return;
    }
    try {
      localStorage.setItem(clave, JSON.stringify(carrito));
    } catch {
      // Sin almacenamiento (modo privado, bloqueado...): el carrito vive solo en memoria.
    }
  }

  private leer(clave: string | null): Carrito {
    if (clave === null) {
      return CARRITO_VACIO;
    }
    try {
      const guardado = JSON.parse(localStorage.getItem(clave) ?? 'null') as Partial<Carrito> | null;
      return {
        idsAventura: Array.isArray(guardado?.idsAventura) ? guardado.idsAventura.filter(Number.isInteger) : [],
        idsCampana: Array.isArray(guardado?.idsCampana) ? guardado.idsCampana.filter(Number.isInteger) : [],
      };
    } catch {
      return CARRITO_VACIO;
    }
  }
}
