import type { Universo } from './universo.model';

export interface Agrupacion {
  clave: string;
  nombre: string;
  imagen: string | null;
  universos: Universo[];
}

export function agrupar(
  catalogo: Universo[],
  autenticado: boolean,
  favorito: (u: Universo) => boolean,
  idAventura?: number,
  infantil = false,
): Agrupacion[] {
  const grupos: Agrupacion[] = [];
  const publicados = catalogo.filter((u) => u.fechaPublicacion);
  const imagen = (lista: Universo[]) =>
    lista.reduce<Universo | undefined>((ultimo, u) => {
      const fecha = u.primeraPublicacion ?? '';
      const anterior = ultimo?.primeraPublicacion ?? '';
      return !ultimo || fecha > anterior || (fecha === anterior && u.idUniverso > ultimo.idUniverso)
        ? u
        : ultimo;
    }, undefined)?.imagenUrl ?? null;

  if (autenticado) {
    const favoritos = catalogo.filter(favorito);
    if (favoritos.length) {
      grupos.push({
        clave: 'favoritos',
        nombre: 'Favoritos',
        imagen: imagen(favoritos),
        universos: favoritos,
      });
    }
    const actual =
      idAventura == null
        ? undefined
        : catalogo.find((u) =>
            u.campanas.some((c) => c.aventuras.some((a) => a.idAventura === idAventura)),
          );
    grupos.push({
      clave: 'continuar',
      nombre: 'Continuar',
      imagen: actual?.imagenUrl ?? null,
      universos: [],
    });
  }

  // El catálogo contiene una entrada por universo, con la última publicación accesible ya calculada.
  const disponibles = publicados.filter((u) => u.ultimaAventuraDisponible);
  if (!infantil) {
    const novedades = [...disponibles]
      .sort(
        (a, b) =>
          b.ultimaAventuraDisponible!.localeCompare(a.ultimaAventuraDisponible!) ||
          b.idUniverso - a.idUniverso,
      )
      .slice(0, 4);
    grupos.push({
      clave: 'novedades',
      nombre: 'Novedades',
      imagen: novedades[0]?.imagenUrl ?? null,
      universos: novedades,
    });
  }
  const categorias = new Map<number, { nombre: string; orden: number; universos: Universo[] }>();
  // En Kids se conservan también las portadas visibles con candado o alerta de spoiler.
  for (const u of infantil ? catalogo : disponibles) {
    const edad = u.franjaEdad;
    const opciones = infantil
      ? edad
        ? [
            {
              id: edad.idCatUniversoEdad,
              nombre: edad.edadMinima + '–' + edad.edadMaxima + ' años',
              orden: edad.edadMinima,
            },
          ]
        : []
      : (u.categorias ?? []);
    for (const categoria of opciones) {
      const grupo = categorias.get(categoria.id) ?? { ...categoria, universos: [] as Universo[] };
      grupo.universos.push(u);
      categorias.set(categoria.id, grupo);
    }
  }
  for (const [id, grupo] of [...categorias].sort(
    ([, a], [, b]) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'),
  )) {
    grupos.push({
      clave: (infantil ? 'edad-' : 'categoria-') + id,
      nombre: grupo.nombre,
      imagen: imagen(grupo.universos),
      universos: grupo.universos,
    });
  }
  if (!infantil)
    grupos.push({
      clave: 'todos',
      nombre: 'Todos los universos',
      imagen: imagen(publicados),
      universos: catalogo,
    });
  return grupos;
}
