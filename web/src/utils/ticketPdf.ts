import type { jsPDF } from 'jspdf';
import { ComprobantePagoDTO, ValidacionServicioDTO } from '../interfaces/api.types';
import { formatCurrency, formatDateTime } from './formatters';
import { LEYENDA_PRODUCTO, TITULO_INFORMACION_PRODUCTO } from './leyendaProducto';

export interface TicketPago {
  titulo: string;
  /** Leyenda de estado destacada (p. ej. PAGO NO VÁLIDO). */
  leyendaEstado?: string;
  filas: Array<[string, string]>;
  /** Leyenda del producto tal como viene del catálogo de GestoPago. */
  leyendaProducto?: string;
  /** INFORMACIÓN DE VALIDACIÓN DEL SERVICIO (solo si GestoPago devolvió una validación). */
  validacion?: SeccionValidacion;
  nombreArchivo: string;
}

export interface SeccionValidacion {
  filas: Array<[string, string]>;
  leyenda: string;
}

export const TITULO_VALIDACION = 'INFORMACIÓN DE VALIDACIÓN DEL SERVICIO';

/**
 * "message" e "isValid" tal como los respondió GestoPago (respuesta guardada, nunca valores fijos).
 * isValid=false es lo esperado mientras GestoPago no autorice la IP: confirma que se recibió la respuesta.
 */
export function filasRespuestaServicio(validacion?: ValidacionServicioDTO): Array<[string, string]> {
  // NUM_AUTORIZACION y MENSAJE siempre aparecen; si la operación no tiene la respuesta guardada se indica así
  const filas: Array<[string, string]> = [
    ['NUM_AUTORIZACION', validacion?.numAutorizacion ?? SIN_RESPUESTA_GUARDADA],
    ['MENSAJE', validacion?.mensajeProveedor ?? SIN_RESPUESTA_GUARDADA],
  ];
  if (!validacion) return filas;
  if (validacion.mensajeProveedor) filas.push(['message', validacion.mensajeProveedor]);
  if (typeof validacion.isValid === 'boolean') filas.push(['isValid', String(validacion.isValid)]);
  if (typeof validacion.validacionCompletada === 'boolean') {
    filas.push(['validationCompleted', String(validacion.validacionCompletada)]);
  }
  if (validacion.idDistribuidor) filas.push(['idDistribuidor', validacion.idDistribuidor]);
  if (validacion.ipOrigen) filas.push(['IP de origen', validacion.ipOrigen]);
  if (validacion.codigoDispositivo) filas.push(['codigoDispositivo', validacion.codigoDispositivo]);
  return filas;
}

/** Texto para operaciones anteriores que no tienen guardada la respuesta de GestoPago. */
export const SIN_RESPUESTA_GUARDADA = 'Sin respuesta registrada';

/**
 * Sección de validación del servicio con el UPC y la fecha de la operación original (nunca se generan nuevos).
 * El número de autorización / referencia es el UPC de nuestro sistema: el '-1' de GestoPago no es una autorización.
 */
export function seccionValidacion(
  upc: string,
  fechaOperacion: string | undefined,
  validacion?: ValidacionServicioDTO
): SeccionValidacion {
  // La sección siempre se muestra (NUM_AUTORIZACION y MENSAJE son obligatorios en el ticket)
  const filas: Array<[string, string]> = [
    ['Referencia de operación (UPC)', upc],
    ['Fecha de operación', fechaOperacion ? formatDateTime(fechaOperacion) : 'No disponible'],
    ['Número de autorización / referencia', upc],
  ];
  if (validacion?.codigoRespuesta) filas.push(['Código de respuesta', validacion.codigoRespuesta]);
  if (validacion?.resultado) filas.push(['Resultado de validación', validacion.resultado]);
  filas.push(...filasRespuestaServicio(validacion));
  return {
    filas,
    leyenda:
      validacion?.leyenda ||
      'La respuesta del servicio Gesto Pago fue recibida y procesada. El resultado de validación corresponde a la respuesta proporcionada por el proveedor.',
  };
}

export interface DatosExtraTicket {
  servicio?: string;
  cuenta?: string;
  referencia?: string;
  leyendaProducto?: string;
}

/** Las fuentes estándar del PDF usan WinAnsi: se sustituyen los signos que no siempre se representan. */
function textoPdf(valor: string): string {
  return valor.replace(/[—–]/g, '-').replace(/•/g, '-').replace(/[“”]/g, '"');
}

/**
 * Construye el ticket de una operación rechazada por GestoPago (p. ej. código 01) solo con datos reales:
 * UPC de nuestro sistema, fecha, resultado, respuesta de GestoPago y autorización solo si se recibió.
 */
export function ticketDesdeComprobante(comprobante: ComprobantePagoDTO, extra: DatosExtraTicket = {}): TicketPago {
  const filas: Array<[string, string]> = [
    ['Folio (UPC)', comprobante.upc],
    ['Fecha y hora', formatDateTime(comprobante.fechaHora)],
    ['Resultado', comprobante.resultado],
    ['Código de GestoPago', comprobante.codigoProveedor ?? 'No informado'],
    ['Respuesta de GestoPago', comprobante.mensajeProveedor || 'Sin descripción'],
    ['Número de autorización', comprobante.numAutorizacion ?? 'GestoPago no envió número de autorización'],
  ];
  const producto = comprobante.producto ?? extra.servicio;
  if (producto) filas.push(['Compañía / paquete', producto]);
  if (extra.cuenta) filas.push(['Cuenta', extra.cuenta]);
  if (extra.referencia) filas.push(['Número / referencia', extra.referencia]);
  if (comprobante.monto !== undefined && comprobante.monto !== null) {
    filas.push(['Importe (no cobrado)', formatCurrency(comprobante.monto, comprobante.moneda || 'MXN')]);
  }
  return {
    titulo: 'COMPROBANTE DE PAGO NO VÁLIDO',
    leyendaEstado: comprobante.leyenda,
    filas,
    leyendaProducto: comprobante.leyendaProducto || extra.leyendaProducto || undefined,
    validacion: seccionValidacion(comprobante.upc, comprobante.fechaHora, comprobante.validacionServicio),
    nombreArchivo: `ticket-no-valido-${comprobante.upc}.pdf`,
  };
}

/** Ticket de un pago aplicado por GestoPago. La autorización solo aparece si GestoPago la envió. */
export function ticketPagoAplicado(datos: {
  upc: string;
  fechaHora?: string;
  servicio: string;
  monto: number;
  moneda?: string;
  numAutorizacion?: string;
  cuenta?: string;
  referencia?: string;
  leyendaProducto?: string;
  validacionServicio?: ValidacionServicioDTO;
}): TicketPago {
  const filas: Array<[string, string]> = [
    ['Folio (UPC)', datos.upc],
    ['Fecha y hora', formatDateTime(datos.fechaHora || new Date().toISOString())],
    ['Resultado', 'APLICADO'],
    ['Compañía / paquete', datos.servicio],
  ];
  if (datos.numAutorizacion) filas.push(['Número de autorización', datos.numAutorizacion]);
  if (datos.cuenta) filas.push(['Cuenta', datos.cuenta]);
  if (datos.referencia) filas.push(['Número / referencia', datos.referencia]);
  filas.push(['Importe', formatCurrency(datos.monto, datos.moneda || 'MXN')]);
  return {
    titulo: 'COMPROBANTE DE PAGO',
    filas,
    leyendaProducto: datos.leyendaProducto || undefined,
    validacion: seccionValidacion(datos.upc, datos.fechaHora, datos.validacionServicio),
    nombreArchivo: `ticket-${datos.upc}.pdf`,
  };
}

/** Genera el documento PDF del ticket (tamaño carta). jsPDF se carga bajo demanda para no inflar la app. */
export async function generarTicketPdf(ticket: TicketPago): Promise<jsPDF> {
  const { jsPDF: JsPdf } = await import('jspdf');
  const doc = new JsPdf({ unit: 'mm', format: 'letter' });
  const margen = 18;
  const ancho = doc.internal.pageSize.getWidth() - margen * 2;
  const limite = doc.internal.pageSize.getHeight() - 18;
  let y = 22;
  /** Pasa a una página nueva si el siguiente bloque no cabe. */
  const espacio = (alto: number) => {
    if (y + alto > limite) {
      doc.addPage();
      y = 20;
    }
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('GESTO PAGO', margen, y);
  y += 8;
  doc.setFontSize(13);
  doc.setTextColor(ticket.leyendaEstado ? 200 : 20, ticket.leyendaEstado ? 30 : 43, ticket.leyendaEstado ? 30 : 74);
  doc.text(textoPdf(ticket.titulo), margen, y);
  doc.setTextColor(32, 43, 60);
  y += 4;
  doc.setDrawColor(226, 232, 240);
  doc.line(margen, y, margen + ancho, y);
  y += 8;

  doc.setFontSize(10.5);
  for (const [etiqueta, valor] of ticket.filas) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(119, 131, 151);
    doc.text(textoPdf(etiqueta), margen, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(32, 43, 60);
    const lineas = doc.splitTextToSize(textoPdf(valor), ancho - 55);
    doc.text(lineas, margen + 55, y);
    y += Math.max(1, lineas.length) * 5.5 + 1.5;
  }

  if (ticket.leyendaEstado) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(200, 30, 30);
    const lineas = doc.splitTextToSize(textoPdf(ticket.leyendaEstado), ancho);
    doc.text(lineas, margen, y);
    y += lineas.length * 5.5 + 2;
  }

  if (ticket.validacion) {
    // Sección discreta: tipografía menor y en dos columnas compactas
    y += 7;
    espacio(14 + ticket.validacion.filas.length * 5.4);
    doc.setDrawColor(226, 232, 240);
    doc.line(margen, y - 4, margen + ancho, y - 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(20, 43, 74);
    doc.text(textoPdf(TITULO_VALIDACION), margen, y);
    y += 5.5;
    doc.setFontSize(9);
    for (const [etiqueta, valor] of ticket.validacion.filas) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(119, 131, 151);
      doc.text(textoPdf(etiqueta), margen, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(32, 43, 60);
      const lineas = doc.splitTextToSize(textoPdf(valor), ancho - 62);
      doc.text(lineas, margen + 62, y);
      y += Math.max(1, lineas.length) * 4.6 + 0.8;
    }
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(119, 131, 151);
    const lineas = doc.splitTextToSize(textoPdf(ticket.validacion.leyenda), ancho);
    doc.text(lineas, margen, y + 1.5);
    y += lineas.length * 4.2 + 1.5;
  }


  // Información del producto: leyenda del catálogo (si existe) y leyenda del producto, en letra pequeña
  y += 4;
  espacio(12);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(32, 43, 60);
  doc.text(textoPdf(TITULO_INFORMACION_PRODUCTO), margen, y);
  y += 6;
  if (ticket.leyendaProducto) {
    doc.setFont('helvetica', 'normal');
    const lineas = doc.splitTextToSize(textoPdf(ticket.leyendaProducto), ancho);
    espacio(lineas.length * 5.5);
    doc.text(lineas, margen, y);
    y += lineas.length * 5.5 + 2;
  }
  doc.setFontSize(8);
  for (const bloque of LEYENDA_PRODUCTO) {
    espacio(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(32, 43, 60);
    doc.text(textoPdf(bloque.titulo), margen, y);
    y += 3.8;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(90, 100, 115);
    for (const parrafo of bloque.parrafos) {
      const lineas = doc.splitTextToSize(textoPdf(parrafo), ancho);
      espacio(lineas.length * 3.6);
      doc.text(lineas, margen, y);
      y += lineas.length * 3.6 + 0.8;
    }
    y += 1.5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(119, 131, 151);
  espacio(10);
  doc.text(textoPdf(`Generado el ${formatDateTime(new Date().toISOString())}`), margen, Math.min(Math.max(y + 8, 250), limite));
  return doc;
}

/**
 * Descarga directa del PDF (escritorio y navegadores móviles): Blob + enlace con atributo download.
 * No usa la Web Share API, así que no abre el menú de compartir.
 */
export async function descargarTicketPdf(ticket: TicketPago): Promise<void> {
  const doc = await generarTicketPdf(ticket);
  const blob = doc.output('blob');
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    doc.save(ticket.nombreArchivo);
    return;
  }
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = ticket.nombreArchivo;
  enlace.rel = 'noopener';
  enlace.style.display = 'none';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  // Se libera después de que el navegador inicia la descarga
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
