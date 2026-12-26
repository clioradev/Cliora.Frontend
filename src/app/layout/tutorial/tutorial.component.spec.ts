import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { TutorialService } from '../../core/tutorial/tutorial.service';
import { PreferenciasAplicadasService } from '../../features/configuracion/data-access/preferencias-aplicadas.service';
import { PreferenciasService } from '../../features/configuracion/data-access/preferencias.service';
import { TutorialComponent } from './tutorial.component';

@Component({
  imports: [RouterLink, TutorialComponent],
  template: `
    @if (conObjetivo()) {
      <button data-tutorial="todos" routerLink="/" [queryParams]="{ grupo: 'todos' }">Todos los universos</button>
    }
    <app-tutorial />
  `,
})
class PaginaComponent {
  readonly conObjetivo = signal(true);
}

describe('Tutorial', () => {
  const marcarTutorialVisto = vi.fn(() => of(undefined));
  const tutorialVisto = signal<boolean | null>(false);
  let fixture: ComponentFixture<PaginaComponent>;
  let tutorial: TutorialService;

  const boton = (texto: string) =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('.tutorial__pie button')).find(
      (b) => b.textContent.trim() === texto,
    );
  const enPaso = (paso: number) => vi.waitFor(() => expect(tutorial.indice()).toBe(paso - 1));

  beforeEach(async () => {
    marcarTutorialVisto.mockClear();
    tutorialVisto.set(false);
    // jsdom no maqueta: sin esto, ningún elemento parecería visible.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    HTMLElement.prototype.scrollIntoView = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '', children: [] }]),
        { provide: AuthService, useValue: { isAuthenticated: signal(true), currentUser: signal({ esHijo: false }) } },
        { provide: PreferenciasAplicadasService, useValue: { tutorialVisto } },
        { provide: PreferenciasService, useValue: { marcarTutorialVisto } },
      ],
    });
    fixture = TestBed.createComponent(PaginaComponent);
    fixture.autoDetectChanges();
    tutorial = TestBed.inject(TutorialService);
    await TestBed.inject(Router).navigateByUrl('/');
    await enPaso(1);
  });

  afterEach(() => vi.restoreAllMocks());

  it('avanza aunque el elemento se active sin pasar por la capa del tutorial, y se completa', async () => {
    boton('Siguiente')!.click();
    await enPaso(2);
    await vi.waitFor(() => expect(boton('Siguiente')?.disabled).toBe(true));
    expect(boton('Saltar')).toBeDefined();

    document.querySelector<HTMLElement>('[data-tutorial="todos"]')!.click(); // Lo que hace Intro con el teclado.
    await enPaso(3);
    expect(tutorial.paso()?.titulo).toBe('Universos');

    for (let paso = 3; paso <= 8; paso++) tutorial.siguiente();
    expect(tutorial.indice()).toBeNull();
    expect(marcarTutorialVisto).toHaveBeenCalledOnce();
  });

  it('si el elemento desaparece, «Siguiente» deja de estar bloqueado y lleva al catálogo', async () => {
    tutorial.siguiente();
    await vi.waitFor(() => expect(boton('Siguiente')?.disabled).toBe(true));
    fixture.componentInstance.conObjetivo.set(false);
    await vi.waitFor(() => expect(boton('Siguiente')?.disabled).toBe(false), 4500);

    boton('Siguiente')!.click();
    await enPaso(3);
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/?grupo=todos'));
  });

  it('se puede saltar y repetir desde el principio', async () => {
    boton('Saltar')!.click();
    expect(tutorial.indice()).toBeNull();
    expect(tutorialVisto()).toBe(true);

    tutorial.repetir();
    await enPaso(1);
  });
});
