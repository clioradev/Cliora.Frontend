import { agrupar } from './agrupaciones';
import { Universo } from './universo.model';

it('los grupos por tipo salen por orden alfabético y las edades, por su número', () => {
  const nombres = ['Terror', '12-14', 'Épica', '5-7', 'Fantasía', '1-4', '8-11'];
  const universo = {
    idUniverso: 1,
    fechaPublicacion: '2026-01-01',
    ultimaAventuraDisponible: '2026-01-01',
    categorias: nombres.map((nombre, i) => ({ id: i, nombre, principal: true })),
    campanas: [],
  } as unknown as Universo;

  expect(agrupar([universo], false, () => false).map((g) => g.nombre)).toEqual([
    'Novedades', '1-4', '5-7', '8-11', '12-14', 'Épica', 'Fantasía', 'Terror', 'Todos los universos',
  ]);
});

it.each([
  ['cada una con la suya, la más reciente', { A: [1, 3], B: [2] }, ['/3', '/2']],
  ['la segunda pone su siguiente imagen', { A: [1, 3], B: [2, 3] }, ['/3', '/2']],
  ['cede la que tiene más universos, aunque vaya antes', { A: [1, 3], B: [3] }, ['/1', '/3']],
  ['cede en cadena', { A: [2, 3], B: [1, 2], C: [3] }, ['/2', '/1', '/3']],
  ['se repite si no hay otra', { A: [3], B: [3] }, ['/3', '/3']],
])('imágenes de las categorías: %s', (_, categorias, esperadas) => {
  const universos = [1, 2, 3].map((id) => ({
    idUniverso: id,
    imagenUrl: '/' + id,
    fechaPublicacion: '2026-01-01',
    primeraPublicacion: '2026-01-0' + id,
    ultimaAventuraDisponible: '2026-01-01',
    categorias: Object.entries(categorias)
      .filter(([, ids]) => ids.includes(id))
      .map(([nombre]) => ({ id: nombre.charCodeAt(0), nombre, principal: true })),
    campanas: [],
  })) as unknown as Universo[];

  const grupos = agrupar(universos, false, () => false).filter((g) => g.clave.startsWith('categoria-'));
  expect(grupos.map((g) => g.imagen)).toEqual(esperadas);
});
