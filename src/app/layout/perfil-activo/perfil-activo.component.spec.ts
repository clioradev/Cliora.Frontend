import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { Usuario } from '../../core/auth/usuario.model';
import { PerfilActivoComponent } from './perfil-activo.component';

const ana = { idUsuario: 1, nombre: 'Ana', esInfantil: false, esHijo: false } as Usuario;
const leo = { idUsuario: 2, nombre: 'leo', esInfantil: true, esHijo: true } as Usuario;

describe('Perfil activo en la cabecera', () => {
  const usuario = signal<Usuario | null>(ana);
  const perfiles = vi.fn();

  async function crear() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { currentUser: usuario, perfiles } }],
    });
    const fixture = TestBed.createComponent(PerfilActivoComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const raiz: HTMLElement = fixture.nativeElement;
    return {
      fixture,
      enlace: () => raiz.querySelector('a')?.getAttribute('href') ?? null,
      textos: () => ['avatar', 'nombre', 'catalogo'].map((c) => raiz.querySelector('.perfil-activo__' + c)?.textContent.trim()),
    };
  }

  beforeEach(() => {
    usuario.set(ana);
    perfiles.mockReset();
  });

  it('sin más perfiles, o si no se sabe, solo identifica', async () => {
    perfiles.mockReturnValue(of([ana]));
    let vista = await crear();
    expect(vista.textos()).toEqual(['A', 'Ana', 'Cliora']);
    expect(vista.enlace()).toBeNull();

    TestBed.resetTestingModule();
    perfiles.mockReturnValue(throwError(() => new Error()));
    vista = await crear();
    expect(vista.textos()).toEqual(['A', 'Ana', 'Cliora']);
    expect(vista.enlace()).toBeNull();
  });

  it('con más perfiles lleva al selector y se actualiza al cambiar', async () => {
    perfiles.mockReturnValue(of([ana, leo]));
    const vista = await crear();
    expect(vista.enlace()).toBe('/perfiles');

    // Renovar la sesión no vuelve a pedir los perfiles.
    usuario.set({ ...ana });
    await vista.fixture.whenStable();
    expect(perfiles).toHaveBeenCalledOnce();

    usuario.set(leo);
    await vista.fixture.whenStable();
    expect(vista.textos()).toEqual(['L', 'leo', 'Cliora Kids']);
    expect(vista.enlace()).toBe('/perfiles');
  });
});
