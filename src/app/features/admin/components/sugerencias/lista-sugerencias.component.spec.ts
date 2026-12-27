import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../../data-access/admin.service';
import { ListaSugerenciasComponent } from './lista-sugerencias.component';

const SUGERENCIA = {
  idSugerencia: 7,
  nombre: 'Ana',
  email: 'ana@test.com',
  texto: 'Más dragones',
  fecha: '2026-12-27T10:00:00',
  revisada: false,
};

async function crear(marcarSugerencia = vi.fn(() => of(undefined))) {
  const obtenerSugerencias = vi.fn(() => of([SUGERENCIA]));
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AdminService, useValue: { obtenerSugerencias, marcarSugerencia } }],
  });
  const fixture = TestBed.createComponent(ListaSugerenciasComponent);
  await fixture.whenStable();
  return { fixture, elemento: fixture.nativeElement as HTMLElement, obtenerSugerencias, marcarSugerencia };
}

describe('Lista de sugerencias', () => {
  it('las pide todas al entrar y filtra por revisadas', async () => {
    const { fixture, elemento, obtenerSugerencias } = await crear();
    expect(elemento.textContent).toContain('Más dragones');
    expect(obtenerSugerencias).toHaveBeenLastCalledWith('', '', 0);

    const estado = elemento.querySelector('select')!;
    estado.value = 'true';
    estado.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(obtenerSugerencias).toHaveBeenLastCalledWith('', 'true', 0);
  });

  it('marca como revisada y recarga la lista', async () => {
    const { fixture, elemento, obtenerSugerencias, marcarSugerencia } = await crear();
    elemento.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    await fixture.whenStable();
    expect(marcarSugerencia).toHaveBeenCalledWith(7, true);
    expect(obtenerSugerencias).toHaveBeenCalledTimes(2);
  });

  it('si no se puede guardar, desmarca la casilla y avisa', async () => {
    const { fixture, elemento } = await crear(vi.fn(() => throwError(() => new Error('500'))));
    const casilla = elemento.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    casilla.click();
    await fixture.whenStable();
    expect(casilla.checked).toBe(false);
    expect(elemento.textContent).toContain('No se ha podido guardar el cambio.');
  });
});
