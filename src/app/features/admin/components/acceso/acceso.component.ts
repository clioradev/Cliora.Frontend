import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { asyncAction } from '../../../../core/utils/async-action';
import { NOMBRE_PLAN, PlanSuscripcion, Suscripcion } from '../../../tienda/models/suscripcion.model';
import { AdminService } from '../../data-access/admin.service';
import { AccesoAventuraAdmin, CuentaSuscripcionesAdmin } from '../../models/admin.model';

const CUENTAS_POR_PAGINA = 50;

type CampoAcceso = 'esGratis' | 'enPaginaInicio';

/** Qué aventuras son gratuitas o premium, y las suscripciones y pruebas de cada cuenta principal. */
@Component({
  selector: 'app-acceso',
  imports: [DatePipe],
  templateUrl: './acceso.component.html',
  styleUrl: './acceso.component.scss',
})
export class AccesoComponent {
  private readonly adminService = inject(AdminService);

  protected readonly nombrePlan = NOMBRE_PLAN;
  protected readonly planesPrueba: PlanSuscripcion[] = ['Infantil', 'Juvenil'];
  protected readonly email = signal('');
  protected readonly pagina = signal(0);

  private readonly cuentasResource = rxResource({
    params: () => ({ email: this.email(), pagina: this.pagina() }),
    stream: ({ params }) => this.adminService.obtenerSuscripciones(params.email, params.pagina),
  });
  // value() lanza una excepción si la carga ha fallado.
  protected readonly cuentas = computed(() => (this.cuentasResource.hasValue() ? this.cuentasResource.value() : []));
  protected readonly cargandoCuentas = this.cuentasResource.isLoading;
  protected readonly errorCuentas = computed(() => this.cuentasResource.error() !== undefined);
  protected readonly hayMas = computed(() => this.cuentas().length === CUENTAS_POR_PAGINA);

  private readonly aventurasResource = rxResource({ stream: () => this.adminService.obtenerAcceso() });
  protected readonly aventuras = computed(() => (this.aventurasResource.hasValue() ? this.aventurasResource.value() : []));
  protected readonly errorAventuras = computed(() => this.aventurasResource.error() !== undefined);

  private readonly guardarAction = asyncAction(
    (aventura: AccesoAventuraAdmin, campo: CampoAcceso, casilla: HTMLInputElement) =>
      campo === 'esGratis'
        ? this.adminService.cambiarAcceso(aventura.idAventura, casilla.checked)
        : this.adminService.cambiarPaginaInicio(aventura.idAventura, casilla.checked),
    {
      // El servidor puede cambiar también la otra casilla: la de la página de inicio es siempre gratuita.
      onSuccess: () => this.aventurasResource.reload(),
      onError: (_, aventura, campo, casilla) => (casilla.checked = aventura[campo]),
      defaultErrorMessage: 'No se ha podido guardar el cambio.',
    },
  );
  protected readonly guardando = this.guardarAction.loading;
  protected readonly errorGuardar = this.guardarAction.error;

  protected buscar(email: string): void {
    this.pagina.set(0);
    this.email.set(email.trim());
  }

  protected guardar(aventura: AccesoAventuraAdmin, campo: CampoAcceso, casilla: HTMLInputElement): void {
    this.guardarAction.run(aventura, campo, casilla);
  }

  protected pruebaDisponible(cuenta: CuentaSuscripcionesAdmin, plan: PlanSuscripcion): boolean {
    return !cuenta.suscripciones.some((s) => s.esPrueba && s.plan === plan);
  }

  protected estado(suscripcion: Suscripcion): string {
    if (suscripcion.pagoPendiente) {
      return 'Pago pendiente';
    }
    if (Date.parse(suscripcion.fechaFin) <= Date.now()) {
      return suscripcion.esPrueba ? 'Usada' : 'Vencida';
    }
    return suscripcion.esPrueba || suscripcion.renovacionAutomatica ? 'Activa' : 'Cancelada, sin renovación';
  }
}
