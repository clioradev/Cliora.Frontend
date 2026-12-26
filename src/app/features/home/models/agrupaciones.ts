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
  const fija = (clave: 'favoritos' | 'novedades' | 'todos') =>
    `/media/portada/${clave}-${infantil ? 'infantil' : 'adulto'}.jpg`;

  if (autenticado) {
    const favoritos = catalogo.filter(favorito);
    if (favoritos.length) {
      grupos.push({
        clave: 'favoritos',
        nombre: 'Favoritos',
        imagen: fija('favoritos'),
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
    imagen: fija('novedades'),
    universos: novedades,
  });
  const categorias = new Map<number, { nombre: string; universos: Universo[] }>();
  for (const u of disponibles) {
    for (const categoria of (u.categorias ?? []).filter((c) => c.principal)) {
      const grupo = categorias.get(categoria.id) ?? { nombre: categoria.nombre, universos: [] as Universo[] };
      grupo.universos.push(u);
      categorias.set(categoria.id, grupo);
    }
  }
  // Con «numeric», las franjas de edad van por su número: «5-7» antes que «12-14».
  const ordenadas = [...categorias].sort(([, a], [, b]) =>
    a.nombre.localeCompare(b.nombre, 'es', { numeric: true }),
  );
  const imagenes = repartirImagenes(ordenadas.map(([, grupo]) => grupo.universos));
  for (const [i, [id, grupo]] of ordenadas.entries()) {
    grupos.push({
      clave: 'categoria-' + id,
      nombre: grupo.nombre,
      imagen: imagenes[i],
      universos: grupo.universos,
    });
  }
  grupos.push({
    clave: 'todos',
    nombre: 'Todos los universos',
    imagen: fija('todos'),
    universos: catalogo,
  });
  return grupos;
}

/** La imagen del universo más reciente de cada lista, sin repetir ninguna mientras haya otra que poner. */
function repartirImagenes(listas: Universo[][]): (string | null)[] {
  const candidatas = listas.map((lista) =>
    [...lista]
      .sort(
        (a, b) =>
          (b.primeraPublicacion ?? '').localeCompare(a.primeraPublicacion ?? '') || b.idUniverso - a.idUniverso,
      )
      .flatMap((u) => u.imagenUrl ?? []),
  );
  const usadaPor = new Map<string, number>();
  const asignar = (lista: number, probadas: Set<string>): boolean => {
    const libre = candidatas[lista].find((imagen) => !usadaPor.has(imagen));
    // Sin ninguna libre, pide a otra lista que ceda la suya: así una con un solo universo conserva su imagen.
    const elegida =
      libre ??
      candidatas[lista].find(
        (imagen) => !probadas.has(imagen) && asignar(usadaPor.get(imagen)!, probadas.add(imagen)),
      );
    if (elegida === undefined) return false;
    usadaPor.set(elegida, lista);
    return true;
  };
  listas.forEach((_, i) => asignar(i, new Set()));

  const repartidas = new Map([...usadaPor].map(([imagen, lista]) => [lista, imagen]));
  return candidatas.map((imagenes, i) => repartidas.get(i) ?? imagenes[0] ?? null);
}
