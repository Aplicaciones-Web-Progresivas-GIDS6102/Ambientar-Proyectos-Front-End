import {
  ClavesIdentidadRequestDTO,
  RangoSalarialDTO,
  RegistroClienteRequestDTO,
} from '../interfaces/api.types';
import { errorContrasena } from './passwordPolicy';

/** Mensaje cuando el correo ya pertenece a otra cuenta (mismo texto que el backend). */
export const MENSAJE_CORREO_REGISTRADO = 'Este correo ya está registrado. Usa otro correo o inicia sesión.';

/** Correo tal como se envía al backend (sin espacios y en minúsculas). */
export const normalizarCorreo = (correo: string) => correo.trim().toLowerCase();

/** Datos que la contraseña no debe contener (mismo criterio que el backend). */
export const datosPersonalesContrasena = (form: Pick<RegistroForm, 'username' | 'correo' | 'nombre' | 'apellidoPaterno'>) => [
  form.username.trim(),
  form.correo.trim(),
  form.nombre.trim(),
  form.apellidoPaterno.trim(),
];

/**
 * Reglas de validación del registro integral. Reproducen las validaciones Bean Validation del backend
 * (ClienteRequestDTO, DomicilioDTO, InformacionLaboralDTO, RegistroClienteRequestDTO) para dar
 * retroalimentación en tiempo real; el backend vuelve a validar todo al enviar.
 */

export interface RegistroForm {
  // Etapa 1: datos personales
  nombre: string;
  segundoNombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string; // AAAA-MM-DD
  sexo: '' | 'M' | 'F' | 'X';
  entidadNacimiento: string;
  estadoCivil: string;
  correo: string;
  telefonoMovil: string;
  curp: string;
  rfc: string;
  // Etapa 2: domicilio
  codigoPostal: string;
  estado: string;
  municipio: string;
  ciudad: string;
  localidad: string;
  colonia: string;
  calle: string;
  numeroExterior: string;
  numeroInterior: string;
  // Etapa 3: información laboral y financiera
  profesionClave: string;
  empresa: string;
  rangoSalarialClave: string;
  ingresoMensual: string;
  // Etapa 4: credenciales
  username: string;
  password: string;
  confirmacionPassword: string;
}

export type CampoRegistro = keyof RegistroForm;
export type ErroresRegistro = Partial<Record<CampoRegistro, string>>;

export interface ContextoValidacion {
  rangos?: RangoSalarialDTO[];
  /** Colonias devueltas por SEPOMEX para el CP capturado (vacío si se captura manualmente). */
  colonias?: string[];
  /** Municipios del estado elegido cuando el domicilio se captura por estado y municipio (sin CP de SEPOMEX). */
  municipios?: string[];
  hoy?: Date;
}

export const FORMULARIO_VACIO: RegistroForm = {
  nombre: '',
  segundoNombre: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  fechaNacimiento: '',
  sexo: '',
  entidadNacimiento: '',
  estadoCivil: '',
  correo: '',
  telefonoMovil: '',
  curp: '',
  rfc: '',
  codigoPostal: '',
  estado: '',
  municipio: '',
  ciudad: '',
  localidad: '',
  colonia: '',
  calle: '',
  numeroExterior: '',
  numeroInterior: '',
  profesionClave: '',
  empresa: '',
  rangoSalarialClave: '',
  ingresoMensual: '',
  username: '',
  password: '',
  confirmacionPassword: '',
};

export const ETAPAS_REGISTRO = [
  { num: 1, titulo: 'Datos personales' },
  { num: 2, titulo: 'Domicilio' },
  { num: 3, titulo: 'Información laboral' },
  { num: 4, titulo: 'Credenciales' },
  { num: 5, titulo: 'Confirmación' },
] as const;

export const CAMPOS_POR_ETAPA: Record<number, CampoRegistro[]> = {
  1: [
    'nombre',
    'segundoNombre',
    'apellidoPaterno',
    'apellidoMaterno',
    'fechaNacimiento',
    'sexo',
    'entidadNacimiento',
    'estadoCivil',
    'correo',
    'telefonoMovil',
    'curp',
    'rfc',
  ],
  2: ['codigoPostal', 'estado', 'municipio', 'ciudad', 'localidad', 'colonia', 'calle', 'numeroExterior', 'numeroInterior'],
  3: ['profesionClave', 'empresa', 'rangoSalarialClave', 'ingresoMensual'],
  4: ['username', 'password', 'confirmacionPassword'],
};

/** Campos de los que se calculan CURP y RFC: si cambia alguno, las claves se invalidan. */
export const CAMPOS_ORIGEN_CLAVES: CampoRegistro[] = [
  'nombre',
  'segundoNombre',
  'apellidoPaterno',
  'apellidoMaterno',
  'fechaNacimiento',
  'sexo',
  'entidadNacimiento',
];

const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
const PATRON_PALABRAS = new RegExp(`^[${LETRAS}]+( [${LETRAS}]+)*$`);
const PATRON_CARACTERES_NOMBRE = new RegExp(`^[${LETRAS} ]+$`);
const PATRON_CORREO = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const PATRON_CURP = /^[A-Z]{4}\d{6}[HMX][A-Z]{5}[A-Z0-9]\d$/;
const PATRON_RFC_FISICA = /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/;
const PATRON_CALLE = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,#-]+$/;
const PATRON_COLONIA = /^[a-zA-Z0-9áéíóúÁÉÍÓÚñÑüÜ\s.,#\-()'/°]+$/;
const PATRON_MUNICIPIO = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s.,\-()']+$/;
const PATRON_NUMERO = /^[a-zA-Z0-9\s\-/#]+$/;
const PATRON_USERNAME = /^[A-Za-z0-9._-]+$/;

/** Nombre o apellido: 3 a 62 caracteres, solo letras, un espacio entre palabras y sin espacios sobrantes. */
export function validarNombrePropio(valor: string, etiqueta: string, obligatorio = true): string | undefined {
  if (!valor) {
    return obligatorio ? `${etiqueta} es obligatorio.` : undefined;
  }
  if (valor.trim() === '') {
    return `${etiqueta} no puede contener solo espacios.`;
  }
  if (valor !== valor.trim()) {
    return `${etiqueta} no debe iniciar ni terminar con espacios.`;
  }
  if (/\s{2,}/.test(valor)) {
    return `${etiqueta} no debe contener espacios dobles.`;
  }
  if (!PATRON_CARACTERES_NOMBRE.test(valor) || !PATRON_PALABRAS.test(valor)) {
    return `${etiqueta} solo debe contener letras (se permiten acentos y ñ).`;
  }
  if (valor.length < 3 || valor.length > 62) {
    return `${etiqueta} debe contener entre 3 y 62 caracteres.`;
  }
  return undefined;
}

function parsearFecha(valor: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const [a, m, d] = valor.split('-').map(Number);
  const fecha = new Date(a, m - 1, d);
  if (fecha.getFullYear() !== a || fecha.getMonth() !== m - 1 || fecha.getDate() !== d) return null;
  return fecha;
}

export function calcularEdad(fecha: Date, hoy: Date): number {
  let edad = hoy.getFullYear() - fecha.getFullYear();
  const m = hoy.getMonth() - fecha.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < fecha.getDate())) edad--;
  return edad;
}

export function validarFechaNacimiento(valor: string, hoy: Date = new Date()): string | undefined {
  if (!valor) return 'La fecha de nacimiento es obligatoria.';
  const fecha = parsearFecha(valor);
  if (!fecha) return 'La fecha de nacimiento no es válida (AAAA-MM-DD).';
  if (fecha.getTime() >= hoy.getTime()) return 'La fecha de nacimiento debe ser una fecha pasada.';
  const edad = calcularEdad(fecha, hoy);
  if (edad < 18) return 'Debes ser mayor de edad (mínimo 18 años) para registrarte.';
  if (edad > 120) return 'La fecha de nacimiento no es válida (edad mayor a 120 años).';
  return undefined;
}

function requerido(valor: string, mensaje: string): string | undefined {
  return valor.trim() === '' ? mensaje : undefined;
}

function rangoSeleccionado(form: RegistroForm, ctx: ContextoValidacion): RangoSalarialDTO | undefined {
  return ctx.rangos?.find((r) => r.clave === form.rangoSalarialClave);
}

export function ingresoDentroDeRango(ingreso: number, rango: RangoSalarialDTO): boolean {
  const sobreMinimo = ingreso >= Number(rango.montoMinimo);
  const bajoMaximo = rango.montoMaximo === null || rango.montoMaximo === undefined || ingreso <= Number(rango.montoMaximo);
  return sobreMinimo && bajoMaximo;
}

/** Valida un campo y devuelve el mensaje específico, o undefined si es válido. */
export function validarCampo(
  campo: CampoRegistro,
  form: RegistroForm,
  ctx: ContextoValidacion = {}
): string | undefined {
  const v = form[campo] ?? '';
  switch (campo) {
    case 'nombre':
      return validarNombrePropio(v, 'El nombre');
    case 'segundoNombre':
      return validarNombrePropio(v, 'El segundo nombre', false);
    case 'apellidoPaterno':
      return validarNombrePropio(v, 'El apellido paterno');
    case 'apellidoMaterno':
      return validarNombrePropio(v, 'El apellido materno');
    case 'fechaNacimiento':
      return validarFechaNacimiento(v, ctx.hoy);
    case 'sexo':
      return ['M', 'F', 'X'].includes(v) ? undefined : 'Selecciona el sexo.';
    case 'entidadNacimiento':
      return /^[A-Z]{2}$/.test(v) ? undefined : 'Selecciona la entidad de nacimiento.';
    case 'estadoCivil':
      return v ? undefined : 'Selecciona tu estado civil.';
    case 'correo':
      if (!v.trim()) return 'El correo electrónico es obligatorio.';
      if (v !== v.trim()) return 'El correo no debe contener espacios.';
      if (v.length > 100) return 'El correo no puede exceder 100 caracteres.';
      return PATRON_CORREO.test(v) ? undefined : 'Ingresa un correo válido con formato usuario@dominio.ext.';
    case 'telefonoMovil':
      if (!v) return 'El teléfono móvil es obligatorio.';
      return /^\d{10}$/.test(v) ? undefined : 'El teléfono móvil debe contener exactamente 10 dígitos numéricos.';
    case 'curp':
      if (!v) return 'La CURP se genera al completar correctamente los datos personales.';
      return PATRON_CURP.test(v) ? undefined : 'El formato de la CURP es inválido (18 caracteres).';
    case 'rfc':
      if (!v) return 'El RFC se genera al completar correctamente los datos personales.';
      return PATRON_RFC_FISICA.test(v) ? undefined : 'El RFC debe tener 13 caracteres (persona física con homoclave).';
    case 'codigoPostal':
      if (!v) return 'El código postal es obligatorio.';
      return /^\d{5}$/.test(v) ? undefined : 'El código postal debe contener exactamente 5 dígitos.';
    case 'estado':
      return requerido(v, 'El estado es obligatorio.') ?? (PATRON_MUNICIPIO.test(v) ? undefined : 'El estado contiene caracteres no permitidos.');
    case 'municipio': {
      const err =
        requerido(v, 'El municipio o alcaldía es obligatorio.') ??
        (PATRON_MUNICIPIO.test(v) ? undefined : 'El municipio contiene caracteres no permitidos.');
      if (err) return err;
      if (ctx.municipios && ctx.municipios.length > 0 && !ctx.municipios.includes(v)) {
        return 'Selecciona un municipio del estado elegido.';
      }
      return undefined;
    }
    case 'ciudad':
    case 'localidad':
      return v.length > 255 ? 'No puede exceder 255 caracteres.' : undefined;
    case 'colonia': {
      const err = requerido(v, 'Selecciona o captura la colonia.');
      if (err) return err;
      if (ctx.colonias && ctx.colonias.length > 0 && !ctx.colonias.includes(v)) {
        return 'La colonia debe ser una de las registradas para el código postal.';
      }
      return PATRON_COLONIA.test(v) ? undefined : 'La colonia contiene caracteres no permitidos.';
    }
    case 'calle':
      if (!v.trim()) return 'La calle es obligatoria.';
      if (v.trim().length < 2) return 'La calle debe contener al menos 2 caracteres.';
      return PATRON_CALLE.test(v) ? undefined : 'La calle contiene caracteres no permitidos.';
    case 'numeroExterior':
      if (!v.trim()) return 'El número exterior es obligatorio.';
      if (v.length > 20) return 'El número exterior no puede exceder 20 caracteres.';
      return PATRON_NUMERO.test(v) ? undefined : 'El número exterior contiene caracteres no permitidos.';
    case 'numeroInterior':
      if (!v) return undefined;
      if (v.length > 20) return 'El número interior no puede exceder 20 caracteres.';
      return PATRON_NUMERO.test(v) ? undefined : 'El número interior contiene caracteres no permitidos.';
    case 'profesionClave':
      return v ? undefined : 'Selecciona tu profesión u ocupación.';
    case 'empresa':
      if (!v.trim()) return 'La empresa o lugar de trabajo es obligatorio.';
      if (v.trim().length < 2 || v.length > 100) return 'La empresa debe contener entre 2 y 100 caracteres.';
      return undefined;
    case 'rangoSalarialClave':
      if (!v) return 'Selecciona tu rango salarial.';
      if (ctx.rangos && !rangoSeleccionado(form, ctx)) return 'El rango salarial no es una opción permitida.';
      return undefined;
    case 'ingresoMensual': {
      if (!v.trim()) return 'El ingreso mensual es obligatorio.';
      if (!/^\d+(\.\d{1,2})?$/.test(v)) return 'El ingreso mensual debe ser un número con hasta 2 decimales.';
      const monto = Number(v);
      if (monto <= 0) return 'El ingreso mensual debe ser mayor que cero.';
      const rango = rangoSeleccionado(form, ctx);
      if (rango && !ingresoDentroDeRango(monto, rango)) {
        return `El ingreso no corresponde al rango seleccionado (${rango.descripcion}).`;
      }
      return undefined;
    }
    case 'username':
      if (!v) return 'El nombre de usuario es obligatorio.';
      if (v.length < 4 || v.length > 50) return 'El usuario debe tener entre 4 y 50 caracteres.';
      return PATRON_USERNAME.test(v)
        ? undefined
        : 'El usuario solo admite letras, números, punto, guion y guion bajo, sin espacios.';
    case 'password':
      // No se recorta: los espacios al inicio o al final son parte de la política
      return errorContrasena(form.password, datosPersonalesContrasena(form));
    case 'confirmacionPassword':
      if (!v) return 'Confirma tu contraseña.';
      return v === form.password ? undefined : 'Las contraseñas no coinciden.';
    default:
      return undefined;
  }
}

/** Valida todos los campos de una etapa. Un objeto vacío significa que se puede avanzar. */
export function validarEtapa(etapa: number, form: RegistroForm, ctx: ContextoValidacion = {}): ErroresRegistro {
  const errores: ErroresRegistro = {};
  for (const campo of CAMPOS_POR_ETAPA[etapa] ?? []) {
    const error = validarCampo(campo, form, ctx);
    if (error) errores[campo] = error;
  }
  return errores;
}

/** True si todos los datos de origen de CURP/RFC son válidos (condición para calcularlas). */
export function datosClaveValidos(form: RegistroForm, ctx: ContextoValidacion = {}): boolean {
  return CAMPOS_ORIGEN_CLAVES.every((campo) => !validarCampo(campo, form, ctx));
}

/** Huella de los datos de origen: si cambia, la CURP/RFC calculadas dejan de corresponder. */
export function firmaDatosClave(form: RegistroForm): string {
  return CAMPOS_ORIGEN_CLAVES.map((c) => form[c]).join('|');
}

export function aSolicitudClaves(form: RegistroForm): ClavesIdentidadRequestDTO {
  return {
    nombre: form.nombre,
    segundoNombre: form.segundoNombre || undefined,
    apellidoPaterno: form.apellidoPaterno,
    apellidoMaterno: form.apellidoMaterno,
    fechaNacimiento: form.fechaNacimiento,
    sexo: form.sexo as 'M' | 'F' | 'X',
    entidadNacimiento: form.entidadNacimiento,
  };
}

/**
 * Construye la solicitud única POST /api/v1/registro. La ocupación se envía con el nombre del catálogo
 * (el backend la vuelve a tomar del catálogo a partir de profesionClave).
 */
export function construirSolicitudRegistro(form: RegistroForm, nombreProfesion: string): RegistroClienteRequestDTO {
  return {
    cliente: {
      nombre: form.nombre,
      segundoNombre: form.segundoNombre || undefined,
      apellidoPaterno: form.apellidoPaterno,
      apellidoMaterno: form.apellidoMaterno,
      fechaNacimiento: form.fechaNacimiento,
      curp: form.curp.toUpperCase(),
      rfc: form.rfc.toUpperCase(),
      sexo: form.sexo as 'M' | 'F' | 'X',
      entidadNacimiento: form.entidadNacimiento,
      nacionalidad: 'MEXICANA',
      estadoCivil: form.estadoCivil,
      correo: form.correo.trim().toLowerCase(),
      telefonoMovil: form.telefonoMovil,
      informacionLaboral: {
        ocupacion: nombreProfesion,
        empresa: form.empresa.trim(),
        ingresoMensual: Number(form.ingresoMensual),
        profesionClave: form.profesionClave,
        rangoSalarialClave: form.rangoSalarialClave,
      },
      domicilio: {
        calle: form.calle.trim(),
        numeroExterior: form.numeroExterior.trim(),
        numeroInterior: form.numeroInterior.trim() || undefined,
        colonia: form.colonia,
        municipio: form.municipio,
        estado: form.estado,
        ciudad: form.ciudad || undefined,
        localidad: form.localidad || undefined,
        codigoPostal: form.codigoPostal,
        pais: 'MÉXICO',
      },
    },
    credenciales: {
      username: form.username,
      password: form.password,
      confirmacionPassword: form.confirmacionPassword,
    },
  };
}

const RUTA_A_CAMPO: Record<string, CampoRegistro> = {
  'cliente.telefonoMovil': 'telefonoMovil',
  'cliente.movil': 'telefonoMovil',
  'cliente.informacionLaboral.ocupacion': 'profesionClave',
  'credenciales.confirmacionPassword': 'confirmacionPassword',
};

/**
 * Convierte el mensaje de validación del backend ("Datos no validos: {cliente.nombre=..., ...}")
 * y los conflictos 409 (CURP, RFC, correo, usuario duplicados) en errores por campo.
 */
export function erroresDesdeBackend(mensaje: string): ErroresRegistro {
  const errores: ErroresRegistro = {};
  const campos = Object.keys(FORMULARIO_VACIO) as CampoRegistro[];
  const inicio = mensaje.indexOf('{');
  if (mensaje.startsWith('Datos no validos') && inicio >= 0) {
    const cuerpo = mensaje.slice(inicio + 1, mensaje.lastIndexOf('}'));
    const partes = cuerpo.split(/, (?=[\w.]+=)/);
    for (const parte of partes) {
      const igual = parte.indexOf('=');
      if (igual < 0) continue;
      const ruta = parte.slice(0, igual).trim();
      const texto = parte.slice(igual + 1).trim();
      const ultimo = ruta.split('.').pop() as CampoRegistro;
      const campo = RUTA_A_CAMPO[ruta] ?? (campos.includes(ultimo) ? ultimo : undefined);
      if (campo) errores[campo] = texto;
    }
    return errores;
  }
  const bajo = mensaje.toLowerCase();
  if (bajo.includes('curp')) errores.curp = mensaje;
  else if (bajo.includes('rfc')) errores.rfc = mensaje;
  else if (bajo.includes('correo')) errores.correo = mensaje;
  else if (bajo.includes('usuario')) errores.username = mensaje;
  else if (bajo.includes('colonia')) errores.colonia = mensaje;
  else if (bajo.includes('código postal') || bajo.includes('municipio')) errores.codigoPostal = mensaje;
  else if (bajo.includes('ingreso')) errores.ingresoMensual = mensaje;
  return errores;
}

/** Etapa en la que está el primer campo con error (para regresar al usuario a corregirlo). */
export function etapaDeCampo(campo: CampoRegistro): number {
  for (const [etapa, campos] of Object.entries(CAMPOS_POR_ETAPA)) {
    if (campos.includes(campo)) return Number(etapa);
  }
  return 1;
}
