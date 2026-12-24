import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/auth/auth.service';
import { CarritoService } from '../../../tienda/data-access/carrito.service';
import { PartidaService } from '../../data-access/partida.service';
import { ContinuarService } from '../../data-access/continuar.service';
import { UniversoService } from '../../data-access/universo.service';
import { agrupar } from '../../models/agrupaciones';
import { Universo } from '../../models/universo.model';
import { UniversoListComponent } from './universo-list.component';

function universo(id: number): Universo {
  return {
    idUniverso: id,
    titulo: 'Universo ' + id,
    imagenUrl: '/' + id,
    esFavorito: id === 1,
    fechaPublicacion: '2026-01-0' + id,
    primeraPublicacion: '2026-01-0' + id,
    ultimaAventuraDisponible: '2026-02-0' + (7 - id),
    categorias: [{ id: 8, nombre: 'B', orden: 2 }],
    tipos: [],
    ordenEdad: 0,
    campanas: [
      {
        idCampana: id,
        titulo: 'Campaña',
        puntuacionMedia: null,
        aventuras: [
          {
            idAventura: id,
            titulo: 'Historia ' + id,
            estadoPartida: null,
            precio: null,
            puntuacionMedia: null,
            duracion: null,
            cantidadDecision: null,
            puedeEmpezarPartida: true,
          },
        ],
      },
    ],
  } as unknown as Universo;
}

describe('Explorar universos', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('en Kids agrupa por edad, conserva las portadas y permite quitar el último favorito', async () => {
    const lista = [universo(1), universo(2), universo(3)];
    lista[0].franjaEdad = { idCatUniversoEdad: 2, edadMinima: 6, edadMaxima: 7 };
    lista[1].franjaEdad = lista[2].franjaEdad = {
      idCatUniversoEdad: 1,
      edadMinima: 1,
      edadMaxima: 5,
    };
    const marcarFavorito = vi.fn(() => of(null));
    const continuar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: UniversoListComponent }]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: signal(true),
            currentUser: signal({ esHijo: true, tipoUsuario: 'Infantil' }),
          },
        },
        { provide: CarritoService, useValue: {} },
        { provide: PartidaService, useValue: {} },
        { provide: ContinuarService, useValue: { destino: signal({ idAventura: 2 }), continuar } },
        { provide: UniversoService, useValue: { getUniversos: () => of(lista), marcarFavorito } },
      ],
    });
    const harness = await RouterTestingHarness.create('/');
    const root = () => harness.routeNativeElement!;
    async function pulsar(selector: string) {
      root().querySelector<HTMLElement>(selector)!.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(
      Array.from(root().querySelectorAll('button.grupo'), (b) => b.textContent.trim()),
    ).toEqual(['Favoritos', 'Continuar', '1–5 años', '6–7 años']);
    expect(root().querySelector('[data-tutorial="edad-1"] img')?.getAttribute('src')).toBe('/3');
    await pulsar('[data-tutorial="continuar"]');
    expect(continuar).toHaveBeenCalledOnce();
    await pulsar('[data-tutorial="edad-1"]');
    expect(root().querySelectorAll('.portada')).toHaveLength(2);
    await pulsar('.portada');
    expect(root().querySelector('.aventura')).toBeTruthy();
    await pulsar('button.volver');
    await pulsar('a.volver');
    await pulsar('[data-tutorial="favoritos"]');
    expect(root().querySelectorAll('.portada')).toHaveLength(1);
    await pulsar('.favorito');
    expect(marcarFavorito).toHaveBeenCalledWith(1, false);
    expect(root().querySelector('[data-tutorial="favoritos"]')).toBeNull();
    await pulsar('[data-tutorial="edad-2"]');
    await pulsar('.favorito');
    expect(marcarFavorito).toHaveBeenCalledWith(1, true);
  });

  it('distingue primera publicación de novedad y respeta visibilidad, orden y sesión', () => {
    const lista = [5, 3, 1, 2, 4, 6].map(universo);
    lista[0].campanas[0].aventuras = [10, 11].map((idAventura) => ({ idAventura }) as any);
    lista[0].categorias.push({ id: 1, nombre: 'A', orden: 1 });
    lista[5].fechaPublicacion = null;
    lista[5].categorias = [{ id: 9, nombre: 'Sin publicar', orden: 0 }];
    lista[2].ultimaAventuraDisponible = null;
    const grupos = agrupar(lista, true, (u) => u.idUniverso <= 2, 11);
    expect(grupos.map((g) => g.nombre)).toEqual([
      'Favoritos',
      'Continuar',
      'Novedades',
      'A',
      'B',
      'Todos los universos',
    ]);
    expect(grupos.map((g) => g.imagen)).toEqual(['/2', '/5', '/2', '/5', '/5', '/5']);
    expect(grupos[2].universos.map((u) => u.idUniverso)).toEqual([2, 3, 4, 5]);
    expect(agrupar(lista, false, () => true)[0].clave).toBe('novedades');
    expect(agrupar([], true, () => false).map((g) => g.clave)).toEqual([
      'continuar',
      'novedades',
      'todos',
    ]);
  });

  it('navega desde las tarjetas, busca y retira el último favorito', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const continuar = vi.fn();
    const marcarFavorito = vi.fn(() => of(null));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: UniversoListComponent }]),
        {
          provide: AuthService,
          useValue: { isAuthenticated: signal(true), currentUser: signal({}) },
        },
        {
          provide: CarritoService,
          useValue: { contieneCampana: () => false, contieneAventura: () => false },
        },
        { provide: ContinuarService, useValue: { destino: signal({ idAventura: 1 }), continuar } },
        {
          provide: UniversoService,
          useValue: { getUniversos: () => of([universo(1), universo(2)]), marcarFavorito },
        },
      ],
    });
    const harness = await RouterTestingHarness.create('/');
    const root = () => harness.routeNativeElement!;
    async function pulsar(selector: string) {
      root().querySelector<HTMLElement>(selector)!.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(root().querySelector('.universo-card')).toBeNull();
    const imagen = root().querySelector<HTMLImageElement>('[data-tutorial="todos"] img')!;
    imagen.dispatchEvent(new Event('error'));
    expect(imagen.hidden).toBe(true);
    await pulsar('[data-tutorial="continuar"]');
    expect(continuar).toHaveBeenCalledOnce();
    for (const clave of ['categoria-8', 'novedades', 'todos']) {
      await pulsar('[data-tutorial="' + clave + '"]');
      expect(TestBed.inject(Router).url).toBe('/?grupo=' + clave);
      expect(root().querySelectorAll('.universo-card')).toHaveLength(2);
      const input = root().querySelector('input')!;
      input.value = 'universo 2';
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();
      expect(root().querySelectorAll('.universo-card')).toHaveLength(1);
      await pulsar('.grupo-titulo a');
    }
    await pulsar('[data-tutorial="favoritos"]');
    expect(root().querySelectorAll('.universo-card')).toHaveLength(1);
    await pulsar('[data-tutorial="favorito"]');
    expect(marcarFavorito).toHaveBeenCalledWith(1, false);
    expect(root().querySelector('[data-tutorial="favoritos"]')).toBeNull();
    expect(root().querySelector('[data-tutorial="todos"]')).toBeTruthy();
    await pulsar('[data-tutorial="todos"]');
    await pulsar('[data-tutorial="favorito"]');
    await pulsar('.grupo-titulo a');
    expect(root().querySelector('[data-tutorial="favoritos"]')).toBeTruthy();
  });
});
