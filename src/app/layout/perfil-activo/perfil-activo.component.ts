import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { PerfilesVinculadosService } from '../../core/auth/perfiles-vinculados.service';
import { inicialPerfil, nombreCatalogo } from '../../core/auth/usuario.model';

/** Quién está leyendo y en qué catálogo. Si hay más perfiles, lleva al selector. */
@Component({
  selector: 'app-perfil-activo',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './perfil-activo.component.html',
  styleUrl: './perfil-activo.component.scss',
})
export class PerfilActivoComponent {
  protected readonly usuario = inject(AuthService).currentUser;
  protected readonly puedeCambiar = inject(PerfilesVinculadosService).puedeCambiar;
  protected readonly inicial = inicialPerfil;
  protected readonly catalogo = nombreCatalogo;
}
