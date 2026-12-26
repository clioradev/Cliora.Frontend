import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncAction } from '../../../../core/utils/async-action';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { PrecioPipe } from '../../../../shared/pipes/precio.pipe';
import { SuscripcionService } from '../../../tienda/data-access/suscripcion.service';
import { AccesoCatalogo, NOMBRE_PLAN, PlanDisponible, PlanSuscripcion, Suscripcion } from '../../../tienda/models/suscripcion.model';

const MS_POR_DIA = 86_400_000;

/**
 * La cuenta principal gestiona aquí su suscripción. Un perfil adulto vinculado solo consulta, y uno infantil
 * ve únicamente si puede leer las aventuras premium.
 */
@Component({
  selector: 'app-suscripciones-cuenta',
  imports: [DatePipe, NgTemplateOutlet, ModalComponent, PrecioPipe],
  templateUrl: './suscripciones-cuenta.component.html',
  styleUrl: './suscripciones-cuenta.component.scss',
})
export class SuscripcionesCuentaComponent {
  private readonly suscripcionService = inject(SuscripcionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly estadoResource = rxResource({ stream: () => this.suscripcionService.obtenerEstado() });
  // value() lanza una excepción si la carga ha fallado.
  protected readonly estado = computed(() => (this.estadoResource.hasValue() ? this.estadoResource.value() : undefined));
  protected readonly cargando = this.estadoResource.isLoading;
  protected readonly errorCarga = computed(() => this.estadoResource.error() !== undefined);

  private readonly usuario = inject(AuthService).currentUser();
  protected readonly vinculado = this.usuario?.esHijo ?? false;
  protected readonly infantil = this.vinculado && (this.usuario?.esInfantil ?? false);
  protected readonly nombrePlan = NOMBRE_PLAN;
  protected readonly catalogoPlan: Record<PlanSuscripcion, string> = {
    Infantil: 'Todo el catálogo infantil',
    Juvenil: 'Todo el catálogo general',
    Ambas: 'El catálogo infantil y el general, cada lector el suyo',
  };

  protected readonly anual = signal(false);
  protected readonly actual = computed(() => this.estado()?.activas.find((s) => !s.esPrueba));

  protected readonly catalogos = computed(() => {
    const estado = this.estado();
    return (estado?.catalogos ?? []).map((c) => ({
      ...c,
      dias: diasRestantes(c),
      pruebaUsada: estado?.pruebasUsadas.includes(c.catalogo) ?? false,
      perfiles: estado?.perfiles.filter((p) => p.esInfantil === (c.catalogo === 'Infantil')).map((p) => p.nombre) ?? [],
    }));
  });

  /** Plan que se va a contratar, a la espera de confirmar. */
  protected readonly confirmando = signal<PlanDisponible | null>(null);
  protected readonly mensaje = signal<string | null>(null);

  private readonly suscribirAction = asyncAction((plan: PlanSuscripcion) => this.suscripcionService.suscribir(plan, this.anual()), {
    onSuccess: (respuesta, plan) => {
      if (respuesta.urlPago) {
        // Stripe: se paga en su página y se vuelve aquí (?suscripcion=ok&sesion=…).
        window.location.href = respuesta.urlPago;
        return;
      }
      this.terminar(`Ya tienes ${NOMBRE_PLAN[plan]}.`);
    },
    defaultErrorMessage: 'No se ha podido activar la suscripción.',
  });
  private readonly confirmarPagoAction = asyncAction((idSesion: string) => this.suscripcionService.confirmarPago(idSesion), {
    onSuccess: () => this.terminar('¡Suscripción activada! El acceso se comparte con tus perfiles.'),
    defaultErrorMessage: 'No se ha podido comprobar el pago. Si se ha cobrado, la suscripción aparecerá en unos minutos.',
  });
  private readonly cancelarAction = asyncAction(
    (suscripcion: Suscripcion) => this.suscripcionService.cancelarRenovacion(suscripcion.idSuscripcion),
    {
      onSuccess: () => this.terminar('Renovación cancelada. Seguirá activa hasta el final del periodo pagado.'),
      defaultErrorMessage: 'No se ha podido cancelar.',
    },
  );
  protected readonly ocupado = computed(
    () => this.suscribirAction.loading() || this.cancelarAction.loading() || this.confirmarPagoAction.loading(),
  );
  protected readonly error = computed(
    () => this.suscribirAction.error() ?? this.cancelarAction.error() ?? this.confirmarPagoAction.error(),
  );

  constructor() {
    // Vuelta de la página de pago de Stripe.
    const parametros = this.route.snapshot.queryParamMap;
    const resultado = parametros.get('suscripcion');
    if (resultado) {
      const idSesion = parametros.get('sesion');
      if (resultado === 'ok' && idSesion) {
        this.confirmarPagoAction.run(idSesion);
      } else if (resultado === 'cancelada') {
        this.mensaje.set('No se ha completado el pago: no se ha cobrado nada.');
      }
      void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
  }

  /** Recarga el estado (p. ej. tras añadir o dar de baja un perfil). */
  recargar(): void {
    this.estadoResource.reload();
  }

  protected esActual(plan: PlanSuscripcion): boolean {
    const actual = this.actual();
    return actual?.plan === plan && actual.anual === this.anual();
  }

  protected precio(plan: PlanDisponible): number {
    return this.anual() ? plan.precioAnual : plan.precioMensual;
  }

  protected cambiarPeriodicidad(anual: boolean): void {
    this.anual.set(anual);
    this.confirmando.set(null);
  }

  protected elegir(plan: PlanDisponible): void {
    this.suscribirAction.reset();
    this.cancelarAction.reset();
    this.mensaje.set(null);
    this.confirmando.set(plan);
  }

  protected confirmar(): void {
    const plan = this.confirmando();
    if (plan) {
      this.suscribirAction.run(plan.plan);
    }
  }

  protected cancelarRenovacion(suscripcion: Suscripcion): void {
    this.mensaje.set(null);
    this.cancelarAction.run(suscripcion);
  }

  private terminar(mensaje: string): void {
    this.confirmando.set(null);
    this.mensaje.set(mensaje);
    this.estadoResource.reload();
  }
}

function diasRestantes(catalogo: AccesoCatalogo): number {
  return catalogo.finPrueba ? Math.max(0, Math.ceil((Date.parse(catalogo.finPrueba) - Date.now()) / MS_POR_DIA)) : 0;
}
