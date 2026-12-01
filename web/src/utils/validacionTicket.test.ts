import { afterEach, describe, expect, it, vi } from 'vitest';
import { ComprobantePagoDTO, ValidacionServicioDTO } from '../interfaces/api.types';
import { descargarTicketPdf, filasRespuestaServicio, SIN_RESPUESTA_GUARDADA, generarTicketPdf, seccionValidacion, ticketDesdeComprobante, ticketPagoAplicado } from './ticketPdf';
import { LEYENDA_PRODUCTO } from './leyendaProducto';
import { FORMULARIO_VACIO, validarCampo } from './registroValidators';
import { formatDateTime } from './formatters';

const VALIDACION_05: ValidacionServicioDTO = {
  codigoRespuesta: '05',
  resultado: 'No validado',
  validacionCompletada: false,
  isValid: false,
  mensajeProveedor: 'Origen Valido',
  numAutorizacion: '-1',
  leyenda:
    'La respuesta del servicio Gesto Pago fue recibida y procesada. El resultado de validación corresponde a la respuesta proporcionada por el proveedor.',
};

const COMPROBANTE: ComprobantePagoDTO = {
  tipo: 'PAGO_NO_VALIDO',
  upc: 'UPC-ORIGINAL-77',
  fechaHora: '2026-11-30T10:15:30',
  resultado: 'RECHAZADO',
  codigoProveedor: '01',
  mensajeProveedor: 'Operacion no valida',
  leyenda: 'PAGO NO VÁLIDO: la operación fue rechazada por GestoPago.',
  validacionServicio: VALIDACION_05,
};

describe('Información de validación del servicio (código 05)', () => {
  it('muestra el código 05 y "No validado" con el UPC y la fecha de la operación original', () => {
    const ticket = ticketDesdeComprobante(COMPROBANTE);
    const filas = Object.fromEntries(ticket.validacion!.filas);
    expect(filas['Referencia de operación (UPC)']).toBe('UPC-ORIGINAL-77');
    expect(filas['Número de autorización / referencia']).toBe('UPC-ORIGINAL-77');
    expect(filas['Fecha de operación']).toBe(formatDateTime('2026-11-30T10:15:30'));
    expect(filas['Código de respuesta']).toBe('05');
    expect(filas['Resultado de validación']).toBe('No validado');
    expect(ticket.validacion!.leyenda).toContain('fue recibida y procesada');
    // Los datos anteriores del ticket se conservan y el resultado del pago no cambia
    expect(Object.fromEntries(ticket.filas)['Resultado']).toBe('RECHAZADO');
    expect(Object.fromEntries(ticket.filas)['Código de GestoPago']).toBe('01');
    // Nunca se presenta el -1 ni datos internos
    expect(JSON.stringify(ticket)).not.toMatch(/Bearer|"IP"|52\.9\./);
    // -1 aparece solo como NUM_AUTORIZACION del proveedor, nunca como número de autorización del pago
    expect(filas['NUM_AUTORIZACION']).toBe('-1');
    expect(Object.fromEntries(ticket.filas)['Número de autorización']).toBe('GestoPago no envió número de autorización');
  });

  it('sin respuesta guardada la sección aparece igual, sin inventar valores', () => {
    const sinDatos = Object.fromEntries(seccionValidacion('U', '2026-11-30T10:00:00', undefined).filas);
    expect(sinDatos['NUM_AUTORIZACION']).toBe(SIN_RESPUESTA_GUARDADA);
    expect(sinDatos['MENSAJE']).toBe(SIN_RESPUESTA_GUARDADA);
    expect(sinDatos['Código de respuesta']).toBeUndefined();
    const ticket = ticketDesdeComprobante({ ...COMPROBANTE, validacionServicio: undefined });
    expect(Object.fromEntries(ticket.validacion!.filas)['NUM_AUTORIZACION']).toBe(SIN_RESPUESTA_GUARDADA);
    const valido = seccionValidacion('U', undefined, { codigoRespuesta: '01', resultado: 'Validado' })!;
    expect(Object.fromEntries(valido.filas)['Resultado de validación']).toBe('Validado');
  });

  it('el ticket de pago aplicado también incluye la sección', () => {
    const ticket = ticketPagoAplicado({
      upc: 'UPC-A1', fechaHora: '2026-11-30T09:00:00', servicio: 'ABIB — ABIB 100', monto: 100,
      validacionServicio: VALIDACION_05,
    });
    expect(Object.fromEntries(ticket.validacion!.filas)['Código de respuesta']).toBe('05');
    expect(ticket.nombreArchivo).toBe('ticket-UPC-A1.pdf');
  });

  it('el PDF conserva el diseño previo y agrega la sección de validación', async () => {
    const doc = await generarTicketPdf(ticketDesdeComprobante(COMPROBANTE));
    const pdf = doc.output();
    expect(pdf.startsWith('%PDF')).toBe(true);
    for (const texto of ['COMPROBANTE DE PAGO NO V', 'UPC-ORIGINAL-77', 'INFORMACI', 'VALIDACI', 'No validado', '(05)']) {
      expect(pdf).toContain(texto);
    }
  });
});

describe('Descarga directa del comprobante (sin menú de compartir)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('descarga con un enlace download y el UPC en el nombre; nunca usa navigator.share', async () => {
    const clicks: Array<{ href: string; download: string }> = [];
    const share = vi.fn();
    const enlace = {
      href: '', download: '', rel: '', style: {} as Record<string, string>,
      click() { clicks.push({ href: this.href, download: this.download }); },
      remove: vi.fn(),
    };
    vi.stubGlobal('document', { createElement: () => enlace, body: { appendChild: vi.fn() } });
    vi.stubGlobal('navigator', { share, canShare: () => true });
    vi.stubGlobal('window', { setTimeout: vi.fn() });
    const createObjectURL = vi.fn(() => 'blob:ticket');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));

    await descargarTicketPdf(ticketDesdeComprobante(COMPROBANTE));

    expect(clicks).toEqual([{ href: 'blob:ticket', download: 'ticket-no-valido-UPC-ORIGINAL-77.pdf' }]);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(share).not.toHaveBeenCalled();
  });
});

describe('Domicilio por estado y municipio', () => {
  const base = { ...FORMULARIO_VACIO, estado: 'Ciudad de México' };
  it('solo acepta municipios del estado elegido cuando hay lista', () => {
    const ctx = { municipios: ['Benito Juárez', 'Coyoacán'] };
    expect(validarCampo('municipio', { ...base, municipio: 'Coyoacán' }, ctx)).toBeUndefined();
    expect(validarCampo('municipio', { ...base, municipio: 'Guadalajara' }, ctx)).toBe('Selecciona un municipio del estado elegido.');
    expect(validarCampo('municipio', { ...base, municipio: '' }, ctx)).toBe('El municipio o alcaldía es obligatorio.');
    // Sin lista (CP de SEPOMEX encontrado) se conserva la validación anterior
    expect(validarCampo('municipio', { ...base, municipio: 'Guadalajara' })).toBeUndefined();
  });

  it('el código postal conserva su validación de 5 dígitos', () => {
    expect(validarCampo('codigoPostal', { ...base, codigoPostal: '0310' })).toContain('5 dígitos');
    expect(validarCampo('codigoPostal', { ...base, codigoPostal: '03100' })).toBeUndefined();
    expect(validarCampo('codigoPostal', { ...base, codigoPostal: '' })).toBe('El código postal es obligatorio.');
  });
});

describe('message, isValid y leyenda del producto', () => {
  it('muestra message e isValid tal como vienen de la respuesta guardada', () => {
    const filas = Object.fromEntries(ticketDesdeComprobante(COMPROBANTE).validacion!.filas);
    expect(filas['message']).toBe('Origen Valido');
    expect(filas['isValid']).toBe('false');
    // Valores dinámicos: otro mensaje y true se muestran igual
    expect(filas['NUM_AUTORIZACION']).toBe('-1');
    expect(filas['MENSAJE']).toBe('Origen Valido');
    expect(filasRespuestaServicio({ mensajeProveedor: 'Otro', isValid: true, numAutorizacion: '123' })).toEqual([
      ['NUM_AUTORIZACION', '123'],
      ['MENSAJE', 'Otro'],
      ['message', 'Otro'],
      ['isValid', 'true'],
    ]);
    // Sin datos: NUM_AUTORIZACION y MENSAJE aparecen sin inventar valores
    expect(filasRespuestaServicio(undefined)).toEqual([
      ['NUM_AUTORIZACION', SIN_RESPUESTA_GUARDADA],
      ['MENSAJE', SIN_RESPUESTA_GUARDADA],
    ]);
  });

  it('el PDF incluye la leyenda completa en varias páginas si hace falta y conserva los datos', async () => {
    const doc = await generarTicketPdf(ticketDesdeComprobante(COMPROBANTE));
    const pdf = doc.output();
    for (const texto of ['(NUM_AUTORIZACION)', '(-1)', '(MENSAJE)', 'Declaracion bajo protesta de decir verdad', 'Aviso de Privacidad', 'Estimado cliente',
      'contacto@puntored.mx', 'registro 22477', '(message)', '(Origen Valido)', '(isValid)', '(false)', 'UPC-ORIGINAL-77']) {
      expect(pdf).toContain(texto);
    }
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(LEYENDA_PRODUCTO.map((b) => b.titulo)).toEqual([
      'Declaracion bajo protesta de decir verdad',
      'Aviso de Privacidad',
      'Advertencias para evitar fraudes al consumidor:',
      'Estimado cliente',
    ]);
  });

  it('el ticket de pago aplicado también lleva la leyenda', async () => {
    const doc = await generarTicketPdf(
      ticketPagoAplicado({ upc: 'UPC-A2', fechaHora: '2026-11-30T09:00:00', servicio: 'ABIB', monto: 50, validacionServicio: VALIDACION_05 })
    );
    expect(doc.output()).toContain('Advertencias para evitar fraudes al consumidor:');
  });
});
