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
