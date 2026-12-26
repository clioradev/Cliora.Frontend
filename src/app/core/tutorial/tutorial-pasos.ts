export interface PasoTutorial {
  /**
   * Elementos a resaltar, por orden de preferencia (se usa el primero que exista). Sin ninguno, o
   * si no aparece a tiempo, la burbuja sale centrada.
   */
  objetivos?: string[];
  titulo?: string;
  texto: string;
  /**
   * Para seguir hay que pulsar el elemento resaltado («Siguiente» queda deshabilitado). Dice si, por la
   * ruta a la que se ha llegado, ya se ha hecho: da igual si fue con ratón, dedo, teclado o lector de pantalla.
   */
  hecho?: (url: string) => boolean;
  /**
   * Qué parte del elemento se deja a la vista si no cabe entero (en el móvil, la estantería o los
   * bloques de Preferencias son más altos que la pantalla). Por defecto, el centro.
   */
  alinear?: ScrollLogicalPosition;
  /** Adónde ir si no se ha podido pulsar (el elemento no estaba) y se sigue con «Siguiente». */
  ruta?: string;
}

const tutorial = (nombre: string) => `[data-tutorial="${nombre}"]`;

// Textos cortos: una idea por burbuja, y pocos pasos: lo importante es llegar cuanto antes a la
// primera historia. Favoritos, buscador y Preferencias se explican solos o desde «Más».
export const PASOS_TUTORIAL: PasoTutorial[] = [
  {
    titulo: '¡Te damos la bienvenida a Cliora!',
    texto: 'Aquí tú decides cómo sigue cada historia. Te enseñamos lo básico en medio minuto.',
  },
  {
    objetivos: [tutorial('todos')],
    titulo: 'Explora el catálogo',
    texto: 'Abre Todos los universos para ver el catálogo y buscar por título.',
    hecho: (url) => new URLSearchParams(url.split('?')[1]).has('grupo'),
    ruta: '/?grupo=todos',
  },
  {
    objetivos: [tutorial('universo')],
    titulo: 'Universos',
    texto: 'Un universo es un mundo con sus propias historias. Sus aventuras se agrupan en campañas, que se leen en orden.',
  },
  {
    objetivos: [tutorial('estanteria'), tutorial('aventura')],
    alinear: 'end',
    titulo: 'La estantería',
    texto:
      'Cada lomo es una entrega, numerada en orden. Verde: puedes leerla. Azul: ya la terminaste. Rojo: todavía no, porque antes va otra o porque es premium. Las doradas son libros: se leen pasando página.',
  },
  {
    objetivos: [tutorial('aventura')],
    titulo: 'Gratuitas y premium',
    texto:
      'Las gratuitas están abiertas a todos. Las premium llevan un candado: púlsalo para activar la prueba gratuita, sin tarjeta, o para ver las suscripciones.',
  },
  {
    objetivos: [tutorial('nav-continuar')],
    titulo: 'Seguir leyendo',
    texto: 'Te devuelve a la última aventura que estabas leyendo, justo donde la dejaste.',
  },
  {
    objetivos: [tutorial('nav-mas')],
    titulo: 'Más',
    texto:
      'Tu cuenta, tus suscripciones y Preferencias: tema, letra, voz y el modo manos libres, para elegir en voz alta. Mientras lees, el botón «Aa» cambia la letra al momento.',
  },
  {
    titulo: '¡Listo!',
    texto: 'Empieza por cualquier aventura con «Empezar». Si quieres repasar esto, tienes el tutorial al final de Preferencias.',
  },
];
