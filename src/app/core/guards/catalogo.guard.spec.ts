import { describe, expect, it } from 'vitest';
import { admitePerfil } from './catalogo.guard';

describe('Catálogo configurado', () => {
  it('solo abre el catálogo compatible con la sesión', () => {
    for (const infantil of [true, false]) {
      expect(admitePerfil('perfil', infantil)).toBe(true);
      expect(admitePerfil('general', infantil)).toBe(!infantil);
      expect(admitePerfil('kids', infantil)).toBe(infantil);
      expect(admitePerfil('otro', infantil)).toBe(false);
    }
  });
});
