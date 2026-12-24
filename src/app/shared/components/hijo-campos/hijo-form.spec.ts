import { describe, expect, it } from 'vitest';
import { crearHijoForm, datosDeHijoForm } from './hijo-form';

describe('Usuarios vinculados', () => {
  it('permite credenciales propias y una selección independiente de la edad', () => {
    for (const esInfantil of [true, false]) {
      const datos = {
        nombre: 'Ana',
        fechaNacimiento: '1995-03-02',
        esInfantil,
        password: 'mipass123',
        lecturaAutomatica: false,
      };
      const form = crearHijoForm(datos);
      expect(form.valid).toBe(true);
      expect(datosDeHijoForm(form)).toEqual(datos);
      form.controls.password.setValue('abc');
      expect(form.invalid).toBe(true);
      form.controls.accesoPropio.setValue(false);
      expect(datosDeHijoForm(form).password).toBeNull();
    }
  });
});
