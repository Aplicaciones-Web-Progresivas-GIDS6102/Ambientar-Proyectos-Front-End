import { describe, expect, it } from 'vitest';
import { ValidacionServicioDTO } from '../interfaces/api.types';
import { mensajeCorreoNoRealizada } from './formatters';
import { filasRespuestaServicio, seccionValidacion } from './ticketPdf';

const RESPUESTA_REAL: ValidacionServicioDTO = {
  codigoRespuesta: '05',
  resultado: 'No validado',
  numAutorizacion: '-1',
  validacionCompletada: false,
  isValid: false,
  mensajeProveedor: 'Origen Valido',
  idDistribuidor: '83',
  ipOrigen: '52.9.155.108',
  codigoDispositivo: 'GPS83-TPV-17',
};

describe('Operación no realizada: desglose de la respuesta de GestoPago', () => {
  it('muestra desglosados NUM_AUTORIZACION, MENSAJE, message, isValid, validationCompleted, distribuidor, IP y dispositivo', () => {
    expect(Object.fromEntries(filasRespuestaServicio(RESPUESTA_REAL))).toEqual({
      NUM_AUTORIZACION: '-1',
      MENSAJE: 'Origen Valido',
      message: 'Origen Valido',
      isValid: 'false',
      validationCompleted: 'false',
      idDistribuidor: '83',
      'IP de origen': '52.9.155.108',
      codigoDispositivo: 'GPS83-TPV-17',
    });
    // Nunca aparece la lista de IP autorizadas
    expect(JSON.stringify(seccionValidacion('GP7K2M9QX4', '2026-12-01T10:15:00', RESPUESTA_REAL))).not.toContain('validIPS');
  });

  it('las operaciones anteriores sin esos datos no muestran filas inventadas', () => {
    const sinDetalle = Object.fromEntries(filasRespuestaServicio({ codigoRespuesta: '05' }));
    expect(Object.keys(sinDetalle)).toEqual(['NUM_AUTORIZACION', 'MENSAJE']);
  });

  it('el aviso del correo solo afirma que se envió cuando el backend lo confirmó', () => {
    expect(mensajeCorreoNoRealizada(true, 'a***z@gmail.com')).toBe(
      'Te enviamos un correo a a***z@gmail.com con la explicación y el detalle de la respuesta de GestoPago.'
    );
    expect(mensajeCorreoNoRealizada(true)).toContain('Te enviamos un correo con la explicación');
    expect(mensajeCorreoNoRealizada(false)).toContain('No pudimos enviarte el correo');
    expect(mensajeCorreoNoRealizada(undefined)).not.toContain('Te enviamos');
    expect(mensajeCorreoNoRealizada(undefined)).toContain('está abajo y en el ticket');
  });
});
