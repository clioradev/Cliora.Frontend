import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../../../core/api/api-base-url.token';
import { AventuraInicio, LecturaAbiertaService } from './lectura-abierta.service';

const aventura = { idAventura: 1, idVersionAventura: 10 } as AventuraInicio;

function crear(): { servicio: LecturaAbiertaService; http: HttpTestingController } {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }],
  });
  return { servicio: TestBed.inject(LecturaAbiertaService), http: TestBed.inject(HttpTestingController) };
}

describe('Lectura sin cuenta', () => {
  beforeEach(() => localStorage.clear());

  function leerHastaElFinal(): void {
    const { servicio, http } = crear();
    servicio.abrir(aventura).subscribe();
    http.expectOne('/api/LecturaAbierta/Nodo').flush({ idNodo: 1 });
    servicio.elegirOpcion(5).subscribe();
    http.expectOne('/api/LecturaAbierta/ElegirOpcion').flush({ idResultado: 6, idNodo: null, idFinal: 7, tirada: null });
  }

  it('recuerda las decisiones al recargar y las olvida al vincularlas a la cuenta', () => {
    leerHastaElFinal();

    const { servicio, http } = crear(); // Como al recargar la página.
    expect(servicio.lectura(1)).toMatchObject({ terminada: true, pasos: [{ idOpcion: 5, idResultado: 6 }] });

    const vinculado = vi.fn();
    servicio.vincular().subscribe(vinculado);
    const peticion = http.expectOne('/api/Partida/Vincular');
    expect(peticion.request.body).toMatchObject({ idVersionAventura: 10, pasos: [{ idOpcion: 5, idResultado: 6 }] });
    peticion.flush(null);
    expect(vinculado).toHaveBeenCalledOnce();
    expect(crear().servicio.lectura(1)).toBeUndefined();
  });

  it('si no se puede vincular, el registro sigue y la lectura no se pierde', () => {
    vi.useFakeTimers();
    leerHastaElFinal();
    const { servicio, http } = crear();
    const vinculado = vi.fn();
    servicio.vincular().subscribe(vinculado);
    for (let intento = 0; intento < 3; intento++) {
      http.expectOne('/api/Partida/Vincular').flush(null, { status: 500, statusText: 'Error' });
      vi.advanceTimersByTime(1000);
    }
    vi.useRealTimers();
    expect(vinculado).toHaveBeenCalledOnce();
    expect(servicio.lectura(1)).toBeDefined();
  });

  it('olvida un recorrido que el servidor ya no reconoce', () => {
    const { servicio, http } = crear();
    servicio.abrir(aventura).subscribe({ error: () => undefined });
    http.expectOne('/api/LecturaAbierta/Nodo').flush(null, { status: 409, statusText: 'Conflict' });
    expect(servicio.lectura(1)).toBeUndefined();
  });
});
