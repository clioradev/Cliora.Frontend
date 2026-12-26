import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { SuscripcionService } from '../../../tienda/data-access/suscripcion.service';
import { PartidaService } from '../../data-access/partida.service';
import { UniversoService } from '../../data-access/universo.service';
import { Aventura } from '../../models/universo.model';
import { DesbloquearModalComponent } from './desbloquear-modal.component';

const premium = { idAventura: 7, idVersionAventura: 70, bloqueada: true, requiereSuscripcion: true } as Aventura;

describe('Desbloquear una aventura premium', () => {
  const activarPrueba = vi.fn();
  const getUniversos = vi.fn();
  const empezar = vi.fn();
  const desbloqueado = vi.fn();
  const cerrado = vi.fn();
  let navegar: ReturnType<typeof vi.spyOn>;
  let fixture: ComponentFixture<DesbloquearModalComponent>;

  async function pulsar(texto: string): Promise<void> {
    await fixture.whenStable();
    Array.from(document.querySelectorAll<HTMLButtonElement>('app-modal button'))
      .find((b) => b.textContent.trim() === texto)!
      .click();
    await fixture.whenStable();
  }

  /** Lo que devuelve el catálogo una vez activada la prueba. */
  function conAcceso(cambios: Partial<Aventura>): void {
    const aventura = { ...premium, bloqueada: false, requiereSuscripcion: false, estadoPartida: null, ...cambios };
    getUniversos.mockReturnValue(of([{ campanas: [{ aventuras: [aventura] }] }]));
  }

  beforeEach(() => {
    vi.resetAllMocks();
    activarPrueba.mockReturnValue(of(undefined));
    empezar.mockReturnValue(of({ idNodoActual: 100 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser: () => null } },
        {
          provide: SuscripcionService,
          useValue: { obtenerEstadoPrueba: () => of({ pruebaDisponible: true, diasPrueba: 9 }), activarPrueba },
        },
        { provide: UniversoService, useValue: { getUniversos } },
        { provide: PartidaService, useValue: { empezar } },
      ],
    });
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(DesbloquearModalComponent);
    fixture.componentRef.setInput('aventura', premium);
    fixture.componentInstance.desbloqueado.subscribe(desbloqueado);
    fixture.componentInstance.cerrado.subscribe(cerrado);
    fixture.autoDetectChanges();
  });

  it('empieza la aventura que se quería leer', async () => {
    conAcceso({ puedeEmpezarPartida: true });
    await pulsar('Activar la prueba gratuita');
    await pulsar('Continuar');
    expect(empezar).toHaveBeenCalledExactlyOnceWith(70);
    expect(navegar).toHaveBeenCalledWith(['/partida', 100], { queryParams: { idAventura: 7 } });
  });

  it('recupera la partida a medias sin crear otra', async () => {
    conAcceso({ estadoPartida: 'En curso', idNodoActual: 55 });
    await pulsar('Activar la prueba gratuita');
    await pulsar('Continuar');
    expect(empezar).not.toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith(['/partida', 55], { queryParams: { idAventura: 7 } });
  });

  it('si falta terminar la anterior, se queda en la pantalla con los datos al día', async () => {
    conAcceso({ puedeEmpezarPartida: false });
    await pulsar('Activar la prueba gratuita');
    await pulsar('Continuar');
    expect(navegar).not.toHaveBeenCalled();
    expect(desbloqueado).toHaveBeenCalledWith(expect.objectContaining({ idAventura: 7, bloqueada: false }));
    expect(cerrado).toHaveBeenCalledOnce();
  });

  it('si no se abre, avisa y deja reintentar', async () => {
    getUniversos.mockReturnValueOnce(throwError(() => new Error()));
    await pulsar('Activar la prueba gratuita');
    await pulsar('Continuar');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('No se ha podido abrir');
    conAcceso({ puedeEmpezarPartida: true });
    await pulsar('Continuar');
    expect(navegar).toHaveBeenCalledOnce();
  });

  it('si falla la activación o se cancela, no toca nada', async () => {
    activarPrueba.mockReturnValue(throwError(() => new Error()));
    await pulsar('Activar la prueba gratuita');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('No se ha podido desbloquear');
    await pulsar('Cerrar');
    expect(cerrado).toHaveBeenCalledOnce();
    for (const accion of [desbloqueado, empezar, getUniversos, navegar]) expect(accion).not.toHaveBeenCalled();
  });
});
