import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { AdminService } from '../../../admin/data-access/admin.service';
import { AutorService } from '../../../autor/data-access/autor.service';
import { PreferenciasAplicadasService } from '../../../configuracion/data-access/preferencias-aplicadas.service';
import { PartidaService } from '../../data-access/partida.service';
import { UniversoService } from '../../data-access/universo.service';
import { FinalComponent } from './final.component';

const AVENTURAS = [
  { idAventura: 7, titulo: 'Primera' },
  { idAventura: 8, titulo: 'Segunda', idVersionAventura: 80, puedeEmpezarPartida: true },
];

it.each([
  ['un cuento infantil vuelve al listado de su campaña', true, '/?grupo=todos&terminada=7'],
  ['una aventura adulta se queda y propone la siguiente', false, '/final/3'],
])('al finalizar, %s', async (_, esInfantil, url) => {
  Element.prototype.scrollIntoView = vi.fn();
  const empezar = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'final/:idFinal', component: FinalComponent },
        { path: '', children: [] },
      ]),
      { provide: AuthService, useValue: { tieneRol: () => false } },
      { provide: AdminService, useValue: {} },
      { provide: AutorService, useValue: {} },
      { provide: PreferenciasAplicadasService, useValue: { lecturaAutomatica: signal(false), manosLibres: signal(false) } },
      {
        provide: PartidaService,
        useValue: {
          recogerTirada: () => null,
          getFinal: () => of({ idFinal: 3, texto: 'Fin', imagenUrl: null, esInfantil }),
          finalizarAventura: () => of({ idAventura: 7, esInfantil }),
          empezar,
        },
      },
      { provide: UniversoService, useValue: { getUniversos: () => of([{ campanas: [{ titulo: 'C', aventuras: AVENTURAS }] }]) } },
    ],
  });
  const harness = await RouterTestingHarness.create('/final/3');
  await harness.fixture.whenStable();
  harness.detectChanges();
  const nativo = harness.fixture.nativeElement as HTMLElement;
  [...nativo.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Finalizar')!.click();
  await harness.fixture.whenStable();
  harness.detectChanges();

  expect(TestBed.inject(Router).url).toBe(url);
  expect(nativo.textContent.includes('Empezar «Segunda»')).toBe(!esInfantil);
  expect(empezar).not.toHaveBeenCalled();
});
