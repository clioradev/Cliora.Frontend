import { computed, Resource, Signal } from '@angular/core';

/**
 * El valor de un recurso, o `siFalta` si aún no ha llegado o la petición ha fallado. Leer `value()` tras un
 * error lanza una excepción que corta el repintado, y la pantalla se queda para siempre en «Cargando…».
 */
export function valorDe<T>(recurso: Resource<T>): Signal<T | undefined>;
export function valorDe<T>(recurso: Resource<T | undefined>, siFalta: T): Signal<T>;
export function valorDe<T>(recurso: Resource<T>, siFalta?: T): Signal<T | undefined> {
  return computed(() => (recurso.hasValue() ? recurso.value() : siFalta));
}
