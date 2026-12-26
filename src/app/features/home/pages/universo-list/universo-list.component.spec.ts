import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../core/auth/auth.service';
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
    categorias: [{ id: 8, nombre: 'B', principal: true }],
    tipos: [],
    esInfantil: false,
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
            esGratis: true,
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

  it('en Kids agrupa por tema, conserva las portadas y permite quitar el último favorito', async () => {
    const lista = [universo(1), universo(2), universo(3)];
    for (const u of lista) u.esInfantil = true;
    lista[0].categorias = [{ id: 2, nombre: 'Cuentos', principal: true }];
    lista.push(universo(4)); // Un resultado ajeno al perfil queda fuera incluso en Todos.
    const marcarFavorito = vi.fn(() => of(null));
    const continuar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: UniversoListComponent }]),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: signal(true),
            currentUser: signal({ esHijo: true, esInfantil: true }),
          },
        },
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
    ).toEqual(['Favoritos', 'Continuar', 'Novedades', 'B', 'Cuentos', 'Todos los universos']);
    expect(root().querySelector('[data-tutorial="categoria-8"] img')?.getAttribute('src')).toBe(
      '/3',
    );
    expect(
      ['favoritos', 'novedades', 'todos'].map((g) =>
        root().querySelector(`[data-tutorial="${g}"] img`)?.getAttribute('src'),
      ),
    ).toEqual(['favoritos', 'novedades', 'todos'].map((g) => `/media/portada/${g}-infantil.jpg`));
    await pulsar('[data-tutorial="continuar"]');
    expect(continuar).toHaveBeenCalledOnce();
    await pulsar('[data-tutorial="todos"]');
    expect(root().querySelectorAll('.portada')).toHaveLength(3);
    const buscar = root().querySelector('input')!;
    buscar.value = 'Historia 3';
    buscar.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(root().querySelectorAll('.portada')).toHaveLength(1);
    await pulsar('.grupo-titulo a');
    await pulsar('[data-tutorial="categoria-8"]');
    expect(root().querySelectorAll('.portada')).toHaveLength(2);
    await pulsar('.portada');
    expect(root().querySelector('.aventura')).toBeTruthy();
    await pulsar('button.volver');
    await pulsar('.grupo-titulo a');
    await pulsar('[data-tutorial="favoritos"]');
    expect(root().querySelectorAll('.portada')).toHaveLength(1);
    await pulsar('.favorito');
    expect(marcarFavorito).toHaveBeenCalledWith(1, false);
    expect(root().querySelector('[data-tutorial="favoritos"]')).toBeNull();
    await pulsar('[data-tutorial="categoria-2"]');
    await pulsar('.favorito');
    expect(marcarFavorito).toHaveBeenCalledWith(1, true);
  });

  it('en Kids ordena por franja de edad y, dentro de ella, como siempre', async () => {
    const tipos = [['12-14 Años'], ['5-7 Años', 'ABC'], [], ['1-4 Años'], ['8-11 Años'], ['5-7 Años']];
    const lista = tipos.map((t, i) => ({ ...universo(i + 1), tipos: t, esInfantil: true, esFavorito: i === 1 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: UniversoListComponent }]),
        {
          provide: AuthService,
          useValue: { isAuthenticated: signal(true), currentUser: signal({ esHijo: true, esInfantil: true }) },
        },
        { provide: ContinuarService, useValue: { destino: signal(null) } },
        { provide: UniversoService, useValue: { getUniversos: () => of(lista) } },
      ],
    });
    const harness = await RouterTestingHarness.create('/?grupo=todos');
    await harness.fixture.whenStable();
    harness.detectChanges();
    const titulos = Array.from(harness.routeNativeElement!.querySelectorAll('.portada'), (p) => p.getAttribute('aria-label'));
    // El 2 es favorito: va antes que el 6, de su misma edad y más reciente.
    expect(titulos).toEqual([4, 2, 6, 5, 1, 3].map((id) => 'Universo ' + id));
  });

  it('al terminar un cuento abre su universo por su campaña y deja volver al catálogo', async () => {
    const scroll = vi.fn();
    vi.stubGlobal('scrollTo', vi.fn());
    Element.prototype.scrollIntoView = scroll;
    const lista = [universo(1), universo(2)];
    for (const u of lista) u.esInfantil = true;
    const [primera] = lista[1].campanas;
    const cuento = { ...primera.aventuras[0], idAventura: 21, titulo: 'Cuento', estadoPartida: 'Finalizada' as const };
    lista[1].campanas.push({ ...primera, idCampana: 20, titulo: 'Cuentos sueltos', aventuras: [cuento] });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: UniversoListComponent }]),
        {
          provide: AuthService,
          useValue: { isAuthenticated: signal(true), currentUser: signal({ esHijo: true, esInfantil: true }) },
        },
        { provide: ContinuarService, useValue: { destino: signal(null) } },
        { provide: UniversoService, useValue: { getUniversos: () => of(lista) } },
      ],
    });
    const harness = await RouterTestingHarness.create('/?grupo=todos&terminada=21');
    const root = () => harness.routeNativeElement!;
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(scroll.mock.contexts.map((e) => (e as Element).querySelector('h2')?.textContent)).toEqual(['Cuentos sueltos']);
    expect(root().querySelector('.aventura--terminada')?.getAttribute('aria-label')).toBe('Cuento');
    root().querySelector<HTMLElement>('button.volver')!.click();
    harness.detectChanges();
    expect(root().querySelectorAll('.portada')).toHaveLength(2);
    // La campaña ya no está disponible.
    await harness.navigateByUrl('/');
    await harness.navigateByUrl('/?grupo=todos&terminada=99');
    harness.detectChanges();
    expect(root().querySelectorAll('.portada')).toHaveLength(2);
  });

  it('distingue primera publicación de novedad y respeta visibilidad, orden y sesión', () => {
    const lista = [5, 3, 1, 2, 4, 6].map(universo);
    lista[0].campanas[0].aventuras = [10, 11].map((idAventura) => ({ idAventura }) as any);
    lista[0].categorias.push(
      { id: 1, nombre: 'A', principal: true },
      { id: 3, nombre: 'Secundaria', principal: false },
    );
    lista[5].fechaPublicacion = null;
    lista[5].categorias = [{ id: 9, nombre: 'Sin publicar', principal: true }];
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
    expect(grupos.map((g) => g.imagen)).toEqual([
      '/media/portada/favoritos-adulto.jpg',
      '/5',
      '/media/portada/novedades-adulto.jpg',
      '/5',
      '/4',
      '/media/portada/todos-adulto.jpg',
    ]);
    expect(grupos[2].universos.map((u) => u.idUniverso)).toEqual([2, 3, 4, 5]);
    expect(agrupar(lista, false, () => true)[0].clave).toBe('novedades');
    expect(agrupar([], true, () => false).map((g) => g.clave)).toEqual([
      'continuar',
      'novedades',
      'todos',
    ]);
  });

  it('al buscar, cada aventura conserva su número y el total de la campaña', async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    const u = universo(1);
    const base = u.campanas[0].aventuras[0];
    u.campanas[0].titulo = 'Cámara cero';
    u.campanas[0].aventuras = ['Uno', 'Dos par', 'Tres', 'Cuatro par', 'Cinco'].map((titulo, i) => ({
      ...base,
      idAventura: 10 + i,
      titulo,
    }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', component: UniversoListComponent }]),
        { provide: AuthService, useValue: { isAuthenticated: signal(true), currentUser: signal({}) } },
        { provide: ContinuarService, useValue: { destino: signal(null) } },
        { provide: UniversoService, useValue: { getUniversos: () => of([u]) } },
      ],
    });
    const harness = await RouterTestingHarness.create('/?grupo=todos');
    const root = () => harness.routeNativeElement!;
    const abierta = () => root().querySelector('.libro-abierto__resumen')!.textContent.trim().split(' · ')[0];
    const lomos = () => Array.from(root().querySelectorAll('.libro-lomo__numero'), (e) => e.textContent.trim());
    function buscar(texto: string): void {
      const input = root().querySelector('input')!;
      input.value = texto;
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();
    }
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(abierta()).toBe('1 de 5');
    buscar('uno');
    expect(abierta()).toBe('1 de 5');
    buscar('tres');
    expect([abierta(), lomos()]).toEqual(['3 de 5', []]);
    buscar('par');
    expect([abierta(), lomos()]).toEqual(['2 de 5', ['4']]);
    root().querySelector<HTMLElement>('.libro-lomo')!.click();
    harness.detectChanges();
    expect([abierta(), lomos()]).toEqual(['4 de 5', ['2']]);
    // Tildes, mayúsculas y espacios de alrededor no cuentan, ni al escribir ni en los títulos.
    for (const texto of ['CUATRO PAR', '  cuátro par ', 'Cuatro Pár']) {
      buscar(texto);
      expect([abierta(), lomos(), root().querySelectorAll('.universo-card').length]).toEqual(['4 de 5', [], 1]);
    }
    buscar('camara cero');
    expect([abierta(), root().textContent.includes('Cámara cero')]).toEqual(['4 de 5', true]);
    // Al quitar el filtro sigue abierta la misma aventura.
    buscar('');
    expect([abierta(), lomos()]).toEqual(['4 de 5', ['1', '2', '3', '5']]);
    await harness.navigateByUrl('/?grupo=novedades');
    harness.detectChanges();
    expect(abierta()).toBe('4 de 5');
    buscar('cinco');
    expect(abierta()).toBe('5 de 5');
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
