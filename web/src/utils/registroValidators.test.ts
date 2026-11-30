import { describe, expect, it } from 'vitest';
import { RangoSalarialDTO } from '../interfaces/api.types';
import {
  CAMPOS_POR_ETAPA,
  construirSolicitudRegistro,
  datosClaveValidos,
  erroresDesdeBackend,
  etapaDeCampo,
  firmaDatosClave,
  FORMULARIO_VACIO,
  RegistroForm,
  validarCampo,
  validarEtapa,
  validarFechaNacimiento,
  validarNombrePropio,
} from './registroValidators';

const HOY = new Date(2026, 10, 29);

const RANGOS: RangoSalarialDTO[] = [
  { clave: 'RS01', descripcion: 'Hasta $10,000.00 MXN', montoMinimo: 0.01, montoMaximo: 10000 },
  { clave: 'RS02', descripcion: 'De $10,000.01 a $20,000.00 MXN', montoMinimo: 10000.01, montoMaximo: 20000 },
  { clave: 'RS06', descripcion: 'Más de $80,000.00 MXN', montoMinimo: 80000.01, montoMaximo: null },
];

const COMPLETO: RegistroForm = {
  ...FORMULARIO_VACIO,
  nombre: 'Juan',
  apellidoPaterno: 'Pérez',
  apellidoMaterno: 'López',
  fechaNacimiento: '1990-05-15',
  sexo: 'M',
  entidadNacimiento: 'DF',
  estadoCivil: 'SOLTERO(A)',
  correo: 'juan.perez@correo.com',
  telefonoMovil: '5512345678',
  curp: 'PELJ900515HDFRPN07',
  rfc: 'PELJ900515AB1',
  codigoPostal: '03100',
  estado: 'Ciudad de México',
  municipio: 'Benito Juárez',
  ciudad: 'Ciudad de México',
  localidad: 'Ciudad de México',
  colonia: 'Del Valle Centro',
  calle: 'Avenida Insurgentes',
  numeroExterior: '123',
  profesionClave: '22',
  empresa: 'ACME',
  rangoSalarialClave: 'RS02',
  ingresoMensual: '15000',
  username: 'juanp',
  password: 'Mx#9vLq2Tz',
  confirmacionPassword: 'Mx#9vLq2Tz',
};

describe('Validación de nombres y apellidos (3 a 62 caracteres)', () => {
  it('rechaza nombres de menos de 3 caracteres con mensaje específico', () => {
    expect(validarNombrePropio('Al', 'El nombre')).toBe('El nombre debe contener entre 3 y 62 caracteres.');
    expect(validarCampo('apellidoPaterno', { ...COMPLETO, apellidoPaterno: 'Li' })).toContain('entre 3 y 62');
  });

  it('rechaza más de 62 caracteres, vacíos, espacios sobrantes y caracteres no permitidos', () => {
    expect(validarNombrePropio('A'.repeat(63), 'El nombre')).toContain('entre 3 y 62');
    expect(validarNombrePropio('', 'El nombre')).toBe('El nombre es obligatorio.');
    expect(validarNombrePropio('   ', 'El nombre')).toContain('solo espacios');
    expect(validarNombrePropio(' Ana', 'El nombre')).toContain('iniciar ni terminar');
    expect(validarNombrePropio('Ana  María', 'El nombre')).toContain('espacios dobles');
    expect(validarNombrePropio('Ana3', 'El nombre')).toContain('solo debe contener letras');
    expect(validarNombrePropio('Ana_María', 'El nombre')).toContain('solo debe contener letras');
  });

  it('acepta nombres válidos con acentos, ñ y palabras compuestas; segundo nombre es opcional', () => {
    expect(validarNombrePropio('José Ángel', 'El nombre')).toBeUndefined();
    expect(validarNombrePropio('Muñoz', 'El apellido')).toBeUndefined();
    expect(validarCampo('segundoNombre', { ...COMPLETO, segundoNombre: '' })).toBeUndefined();
    expect(validarCampo('segundoNombre', { ...COMPLETO, segundoNombre: 'Lu' })).toContain('entre 3 y 62');
  });
});

describe('Validación de fecha, teléfono, correo y CP', () => {
  it('valida fecha real, pasada, mayoría de edad y límite de 120 años', () => {
    expect(validarFechaNacimiento('', HOY)).toContain('obligatoria');
    expect(validarFechaNacimiento('1990-02-30', HOY)).toContain('no es válida');
    expect(validarFechaNacimiento('2027-01-01', HOY)).toContain('pasada');
    expect(validarFechaNacimiento('2010-01-01', HOY)).toContain('mayor de edad');
    expect(validarFechaNacimiento('1900-01-01', HOY)).toContain('120');
    expect(validarFechaNacimiento('1990-05-15', HOY)).toBeUndefined();
  });

  it('valida teléfono de 10 dígitos, correo y CP de 5 dígitos', () => {
    expect(validarCampo('telefonoMovil', { ...COMPLETO, telefonoMovil: '55123' })).toContain('10 dígitos');
    expect(validarCampo('telefonoMovil', { ...COMPLETO, telefonoMovil: '55123abc90' })).toContain('10 dígitos');
    expect(validarCampo('correo', { ...COMPLETO, correo: 'juan@correo' })).toContain('usuario@dominio.ext');
    expect(validarCampo('correo', { ...COMPLETO, correo: ' juan@correo.com' })).toContain('espacios');
    expect(validarCampo('codigoPostal', { ...COMPLETO, codigoPostal: '031' })).toContain('5 dígitos');
    expect(validarCampo('codigoPostal', COMPLETO)).toBeUndefined();
  });
});

describe('Catálogos: colonia del CP y tabulador salarial', () => {
  it('cuando hay varias colonias el usuario debe elegir una de la lista', () => {
    const ctx = { colonias: ['Del Valle Centro', 'Del Valle Norte'] };
    expect(validarCampo('colonia', { ...COMPLETO, colonia: '' }, ctx)).toContain('Selecciona');
    expect(validarCampo('colonia', { ...COMPLETO, colonia: 'Narvarte' }, ctx)).toContain('registradas para el código postal');
    expect(validarCampo('colonia', COMPLETO, ctx)).toBeUndefined();
  });

  it('valida rango salarial contra las opciones permitidas y el ingreso dentro del rango', () => {
    const ctx = { rangos: RANGOS };
    expect(validarCampo('rangoSalarialClave', { ...COMPLETO, rangoSalarialClave: 'RS99' }, ctx)).toContain('no es una opción permitida');
    expect(validarCampo('ingresoMensual', { ...COMPLETO, ingresoMensual: '25000' }, ctx)).toContain('no corresponde al rango');
    expect(validarCampo('ingresoMensual', { ...COMPLETO, ingresoMensual: '0' }, ctx)).toContain('mayor que cero');
    expect(validarCampo('ingresoMensual', { ...COMPLETO, ingresoMensual: '12.345' }, ctx)).toContain('2 decimales');
    expect(validarCampo('ingresoMensual', COMPLETO, ctx)).toBeUndefined();
    expect(validarCampo('ingresoMensual', { ...COMPLETO, rangoSalarialClave: 'RS06', ingresoMensual: '150000' }, ctx)).toBeUndefined();
  });
});

describe('Stepper: no se avanza con errores y los datos se conservan', () => {
  it('cada etapa reporta los errores de sus campos', () => {
    const errores = validarEtapa(1, { ...FORMULARIO_VACIO, nombre: 'Al' }, { hoy: HOY });
    expect(errores.nombre).toContain('entre 3 y 62');
    expect(errores.apellidoPaterno).toBeDefined();
    expect(errores.curp).toBeDefined();
    expect(Object.keys(validarEtapa(4, { ...COMPLETO, confirmacionPassword: 'otra' })).length).toBe(1);
  });

  it('un formulario completo no tiene errores en ninguna etapa', () => {
    const ctx = { rangos: RANGOS, colonias: ['Del Valle Centro'], hoy: HOY };
    for (const etapa of [1, 2, 3, 4]) {
      expect(validarEtapa(etapa, COMPLETO, ctx)).toEqual({});
    }
  });

  it('valida credenciales: usuario 4-50 sin espacios, contraseña mínima de 6 y confirmación', () => {
    expect(validarCampo('username', { ...COMPLETO, username: 'abc' })).toContain('entre 4 y 50');
    expect(validarCampo('username', { ...COMPLETO, username: 'juan perez' })).toContain('sin espacios');
    expect(validarCampo('password', { ...COMPLETO, password: '12345' })).toContain('Al menos 8 caracteres');
    expect(validarCampo('password', { ...COMPLETO, password: 'Password123!' })).toContain('común o predecible');
    expect(validarCampo('password', { ...COMPLETO, password: 'Juanp#9vLq2' })).toContain('usuario, nombre ni correo');
    expect(validarCampo('password', { ...COMPLETO, password: 'Mx#9vLq2Tz' })).toBeUndefined();
    expect(validarCampo('confirmacionPassword', { ...COMPLETO, confirmacionPassword: 'x' })).toContain('no coinciden');
  });

  it('todas las etapas de captura tienen campos asignados y cada campo pertenece a su etapa', () => {
    expect(etapaDeCampo('colonia')).toBe(2);
    expect(etapaDeCampo('ingresoMensual')).toBe(3);
    expect(etapaDeCampo('username')).toBe(4);
    expect(CAMPOS_POR_ETAPA[1]).toContain('curp');
  });
});

describe('CURP/RFC: solo con datos válidos y se invalidan al cambiar datos de origen', () => {
  it('no se calculan mientras falte o sea inválido un dato de origen', () => {
    expect(datosClaveValidos(COMPLETO, { hoy: HOY })).toBe(true);
    expect(datosClaveValidos({ ...COMPLETO, entidadNacimiento: '' }, { hoy: HOY })).toBe(false);
    expect(datosClaveValidos({ ...COMPLETO, nombre: 'Al' }, { hoy: HOY })).toBe(false);
    expect(datosClaveValidos({ ...COMPLETO, sexo: '' }, { hoy: HOY })).toBe(false);
  });

  it('la firma cambia solo cuando cambia un dato de origen', () => {
    const base = firmaDatosClave(COMPLETO);
    expect(firmaDatosClave({ ...COMPLETO, correo: 'otro@correo.com', calle: 'Otra' })).toBe(base);
    expect(firmaDatosClave({ ...COMPLETO, fechaNacimiento: '1990-05-16' })).not.toBe(base);
    expect(firmaDatosClave({ ...COMPLETO, segundoNombre: 'Carlos' })).not.toBe(base);
  });
});

describe('Envío único y errores del backend', () => {
  it('construye una sola solicitud con cliente, domicilio, información laboral y credenciales (sin clienteId)', () => {
    const solicitud = construirSolicitudRegistro(COMPLETO, 'Investigadores y profesionistas');
    expect(solicitud).not.toHaveProperty('clienteId');
    expect(solicitud.cliente.entidadNacimiento).toBe('DF');
    expect(solicitud.cliente.domicilio.colonia).toBe('Del Valle Centro');
    expect(solicitud.cliente.domicilio.ciudad).toBe('Ciudad de México');
    expect(solicitud.cliente.informacionLaboral).toMatchObject({
      profesionClave: '22',
      rangoSalarialClave: 'RS02',
      ingresoMensual: 15000,
      ocupacion: 'Investigadores y profesionistas',
    });
    expect(solicitud.credenciales).toEqual({ username: 'juanp', password: 'Mx#9vLq2Tz', confirmacionPassword: 'Mx#9vLq2Tz' });
  });

  it('asigna los errores de validación del backend a cada campo', () => {
    const errores = erroresDesdeBackend(
      'Datos no validos: {cliente.nombre=El nombre debe contener entre 3 y 62 caracteres., cliente.domicilio.colonia=La colonia contiene caracteres inválidos., credenciales.username=El nombre de usuario debe tener entre 4 y 50 caracteres.}'
    );
    expect(errores.nombre).toContain('entre 3 y 62');
    expect(errores.colonia).toContain('caracteres inválidos');
    expect(errores.username).toContain('entre 4 y 50');
  });

  it('asigna los conflictos de duplicidad (409) al campo correspondiente', () => {
    expect(erroresDesdeBackend("La CURP 'PELJ900515HDFRPN07' ya se encuentra registrada en el sistema.").curp).toBeDefined();
    expect(erroresDesdeBackend("El RFC 'PELJ900515AB1' ya se encuentra registrado en el sistema.").rfc).toBeDefined();
    expect(erroresDesdeBackend("El correo electrónico 'a@b.com' ya está registrado.").correo).toBeDefined();
    expect(erroresDesdeBackend("El nombre de usuario 'juanp' ya está registrado.").username).toBeDefined();
    expect(erroresDesdeBackend('Error desconocido')).toEqual({});
  });
});
