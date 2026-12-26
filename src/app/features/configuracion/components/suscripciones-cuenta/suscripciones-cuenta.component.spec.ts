import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/auth/auth.service';
import { SuscripcionService } from '../../../tienda/data-access/suscripcion.service';
import { EstadoSuscripciones, Suscripcion } from '../../../tienda/models/suscripcion.model';
import { SuscripcionesCuentaComponent } from './suscripciones-cuenta.component';

const ESTADO: EstadoSuscripciones = {
  catalogos: [
    { catalogo: 'Infantil', acceso: 'Caducado', finPrueba: null },
    { catalogo: 'Juvenil', acceso: 'Gratuito', finPrueba: null },
  ],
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

async function crear(obtenerEstado: SuscripcionService['obtenerEstado'], esHijo = false, esInfantil = false) {
  const suscribir = vi.fn(() => of({ urlPago: null }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { currentUser: () => ({ esHijo, esInfantil }) } },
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

  it('la suscripción oculta la cuenta atrás del catálogo que cubre y mantiene la del otro', async () => {
    const finPrueba = new Date(Date.now() + 4.5 * 86_400_000).toISOString();
    const { elemento } = await crear(() =>
      of({
        ...ESTADO,
        catalogos: [
          { catalogo: 'Infantil', acceso: 'Premium', finPrueba: null },
          { catalogo: 'Juvenil', acceso: 'Prueba', finPrueba },
        ],
        activas: [{ plan: 'Infantil', esPrueba: false, renovacionAutomatica: true, importeMensual: 5, fechaFin: finPrueba } as Suscripcion],
      }),
    );
    const [kids, general] = Array.from(elemento.querySelectorAll('.pruebas > li'), (li) => li.textContent);
    expect(kids).toContain('incluido en Cliora Kids');
    expect(kids).not.toContain('quedan');
    expect(general).toContain('quedan 5 días');
  });

  it.each([
    ['Gratuito', 'Puedes leer las aventuras gratuitas'],
    ['Prueba', 'Te quedan 3 días'],
    ['Premium', 'todo el catálogo de Cliora Kids'],
    ['Caducado', 'La cuenta principal puede gestionarlo'],
  ] as const)('un perfil infantil con acceso %s solo ve su acceso', async (acceso, texto) => {
    const finPrueba = acceso === 'Prueba' ? new Date(Date.now() + 2.5 * 86_400_000).toISOString() : null;
    // Con los planes incluidos: la pantalla no los enseña aunque llegaran.
    const { elemento } = await crear(() => of({ ...ESTADO, catalogos: [{ catalogo: 'Infantil', acceso, finPrueba }] }), true, true);
    expect(elemento.textContent).toContain(texto);
    expect(elemento.textContent).toContain('las gestiona la cuenta principal de tu familia');
    expect(elemento.textContent).not.toMatch(/€|Family|Mensual|Anual|renueva/);
    expect(elemento.querySelector('button')).toBeNull();
  });

  it('si no se puede cargar, ofrece reintentar', async () => {
    const { elemento } = await crear(() => throwError(() => new Error('sin conexión')));
    expect(elemento.textContent).toContain('Reintentar');
  });
});
