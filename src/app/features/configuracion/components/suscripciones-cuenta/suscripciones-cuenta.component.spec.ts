import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/auth/auth.service';
import { SuscripcionService } from '../../../tienda/data-access/suscripcion.service';
import { EstadoSuscripciones } from '../../../tienda/models/suscripcion.model';
import { SuscripcionesCuentaComponent } from './suscripciones-cuenta.component';

const ESTADO: EstadoSuscripciones = {
  diasPrueba: 9,
  planes: [
    { plan: 'Infantil', precioMensual: 5, precioAnual: 45 },
    { plan: 'Juvenil', precioMensual: 6, precioAnual: 54 },
    { plan: 'Ambas', precioMensual: 9, precioAnual: 81 },
  ],
  activas: [],
  pruebasUsadas: ['Infantil'],
  perfiles: [{ nombre: 'Lucía', esInfantil: true }],
  esColaborador: false,
  pasarelaActiva: true,
  pasarelaEnPruebas: false,
};

async function crear(obtenerEstado: SuscripcionService['obtenerEstado'], esHijo = false) {
  const suscribir = vi.fn(() => of({ urlPago: null }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { currentUser: () => ({ esHijo }) } },
      { provide: SuscripcionService, useValue: { obtenerEstado, suscribir } },
    ],
  });
  const fixture = TestBed.createComponent(SuscripcionesCuentaComponent);
  await fixture.whenStable();
  const elemento: HTMLElement = fixture.nativeElement;
  // El modal de confirmación se cuelga de body, fuera del componente.
  const pulsar = async (texto: string) => {
    [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(texto))!.click();
    await fixture.whenStable();
  };
  return { elemento, suscribir, pulsar };
}

describe('Suscripciones de la cuenta', () => {
  it('contrata el plan anual con el precio del servidor y avisa del desistimiento', async () => {
    const { elemento, suscribir, pulsar } = await crear(() => of(ESTADO));
    await pulsar('Anual');
    await pulsar('Contratar');
    expect(elemento.textContent).toContain('45,00');
    expect(document.body.textContent).toContain('desistimiento de 14 días');
    await pulsar('Ir al pago');
    expect(suscribir).toHaveBeenCalledWith('Infantil', true);
  });

  it('un perfil vinculado consulta los planes, pero no puede contratar', async () => {
    const { elemento } = await crear(() => of(ESTADO), true);
    expect(elemento.textContent).toContain('Cliora Family');
    expect(elemento.textContent).toContain('la gestiona la cuenta principal');
    expect(elemento.textContent).not.toContain('Contratar');
  });

  it('si no se puede cargar, ofrece reintentar', async () => {
    const { elemento } = await crear(() => throwError(() => new Error('sin conexión')));
    expect(elemento.textContent).toContain('Reintentar');
  });
});
