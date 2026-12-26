import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { API_BASE_URL } from '../../../../core/api/api-base-url.token';
import { AuthService } from '../../../../core/auth/auth.service';
import { authInterceptor } from '../../../../core/interceptors/auth.interceptor';
import { AdminService } from '../../../admin/data-access/admin.service';
import { AutorService } from '../../../autor/data-access/autor.service';
import { PreferenciasAplicadasService } from '../../../configuracion/data-access/preferencias-aplicadas.service';
import { FinalComponent } from '../final/final.component';
import { PartidaComponent } from './partida.component';

@Component({ template: '' })
class VaciaComponent {}

const NODO = { idNodo: 5, titulo: 'La plaza', contenidos: [{ idContenidoNodo: 1, texto: 'Había una vez' }], opciones: [] };
const FINAL = { idFinal: 5, texto: 'Había una vez', imagenUrl: null, esInfantil: false };

async function abrir(ruta: string) {
  const clearSession = vi.fn();
  vi.stubGlobal('scrollTo', vi.fn());
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'partida/:idNodo', component: PartidaComponent },
        { path: 'final/:idFinal', component: FinalComponent },
        { path: '**', component: VaciaComponent },
      ]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: '/api' },
      {
        provide: AuthService,
        useValue: { tieneRol: () => false, accessToken: () => 'a', refresh: () => of({ accessToken: 'b' }), clearSession },
      },
      { provide: AdminService, useValue: {} },
      { provide: AutorService, useValue: {} },
      { provide: PreferenciasAplicadasService, useValue: { lecturaAutomatica: signal(false), manosLibres: signal(false) } },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(ruta);
  const http = TestBed.inject(HttpTestingController);
  const texto = () => harness.routeNativeElement!.parentElement!.textContent;
  const boton = () => [...harness.fixture.nativeElement.querySelectorAll('button')].find((b) => b.textContent === 'Reintentar');
  async function responder(cuerpo: object | null, status = 200) {
    const peticion = http.expectOne((r) => r.url.startsWith('/api/Partida/'));
    if (status === 0) peticion.error(new ProgressEvent('error'));
    else peticion.flush(cuerpo, { status, statusText: 'x' });
    await new Promise((r) => setTimeout(r));
    harness.detectChanges();
  }
  return { harness, texto, boton, responder, clearSession };
}

describe.each([
  ['/partida/5?idAventura=15', NODO, 'Esta partida no está disponible.'],
  ['/final/5?idAventura=15', FINAL, 'Este final no está disponible.'],
])('Errores al cargar %s', (ruta, valido, aviso) => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([403, 404])('con un %i avisa, deja volver al catálogo y no ofrece reintentar', async (status) => {
    const { harness, texto, boton, responder } = await abrir(ruta);
    expect(texto()).toContain('Cargando…');
    await responder(null, status);
    expect(texto()).not.toContain('Cargando…');
    expect(texto()).toContain(aviso);
    expect(harness.fixture.nativeElement.querySelector('a[href="/"]')?.textContent).toBe('Volver al catálogo');
    expect(boton()).toBeUndefined();
  });

  it.each([0, 500])('con un %i se puede reintentar y se recupera', async (status) => {
    const { texto, boton, responder } = await abrir(ruta);
    await responder(null, status);
    expect(texto()).toContain('Comprueba tu conexión');
    boton()!.click();
    await new Promise((r) => setTimeout(r));
    await responder(valido);
    expect(texto()).toContain('Había una vez');
    expect(texto()).not.toContain('Comprueba tu conexión');
  });

  it('un 404 tras renovar la sesión no la cierra', async () => {
    const { texto, responder, clearSession } = await abrir(ruta);
    await responder(null, 401);
    await responder(null, 404);
    expect(texto()).toContain(aviso);
    expect(clearSession).not.toHaveBeenCalled();
    expect(TestBed.inject(Router).url).toBe(ruta);
  });
});
