import {
  AbstractControl,
  FormControl,
  FormGroup,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { DatosHijo } from '../../../core/auth/usuario.model';
import { hoyIso } from '../../../core/utils/tramo-edad';

export const HIJO_PASSWORD_LONGITUD_MINIMA = 6;
export const MAXIMO_HIJOS = 4;

export type HijoForm = FormGroup<{
  nombre: FormControl<string>;
  fechaNacimiento: FormControl<string>;
  esInfantil: FormControl<boolean>;
  accesoPropio: FormControl<boolean>;
  password: FormControl<string>;
  lecturaAutomatica: FormControl<boolean>;
}>;

export function crearHijoForm(valores?: Partial<DatosHijo>): HijoForm {
  return new FormGroup(
    {
      nombre: new FormControl(valores?.nombre ?? '', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100)],
      }),
      fechaNacimiento: new FormControl(valores?.fechaNacimiento ?? '', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      esInfantil: new FormControl(valores?.esInfantil ?? true, { nonNullable: true }),
      accesoPropio: new FormControl(!!valores?.password, { nonNullable: true }),
      password: new FormControl(valores?.password ?? '', { nonNullable: true }),
      lecturaAutomatica: new FormControl(valores?.lecturaAutomatica ?? false, {
        nonNullable: true,
      }),
    },
    { validators: validarHijo },
  );
}

function validarHijo(grupo: AbstractControl): ValidationErrors | null {
  const { fechaNacimiento, accesoPropio, password } = (grupo as HijoForm).getRawValue();
  if (fechaNacimiento > hoyIso()) return { fechaFutura: true };
  if (accesoPropio && password.length < HIJO_PASSWORD_LONGITUD_MINIMA) {
    return { passwordCorta: true };
  }
  return null;
}

/** Datos para el API. Sin acceso propio la contraseña va vacía. */
export function datosDeHijoForm(grupo: HijoForm): DatosHijo {
  const v = grupo.getRawValue();
  return {
    nombre: v.nombre.trim(),
    fechaNacimiento: v.fechaNacimiento,
    esInfantil: v.esInfantil,
    password: v.accesoPropio ? v.password : null,
    lecturaAutomatica: v.lecturaAutomatica,
  };
}
