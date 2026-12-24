export const EDAD_ADULTA = 18;

/** Fecha 'yyyy-MM-dd' de un input type="date" → edad hoy; null si no hay fecha válida. */
export function edad(fecha: string | null | undefined, hoy = new Date()): number | null {
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return null;
  }
  const [anio, mes, dia] = fecha.split('-').map(Number);
  let anios = hoy.getFullYear() - anio;
  if (hoy.getMonth() + 1 < mes || (hoy.getMonth() + 1 === mes && hoy.getDate() < dia)) {
    anios--;
  }
  return anios;
}

/** Hoy como 'yyyy-MM-dd' (hora local), para el atributo max de los input type="date". */
export function hoyIso(): string {
  const hoy = new Date();
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${hoy.getFullYear()}-${dos(hoy.getMonth() + 1)}-${dos(hoy.getDate())}`;
}
