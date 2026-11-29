import type { jsPDF } from 'jspdf';
import { ComprobantePagoDTO } from '../interfaces/api.types';
import { formatCurrency, formatDateTime } from './formatters';

export interface TicketPago {
  titulo: string;
  /** Leyenda de estado destacada (p. ej. PAGO NO VÁLIDO). */
  leyendaEstado?: string;
  filas: Array<[string, string]>;
  /** Leyenda del producto tal como viene del catálogo de GestoPago. */
  leyendaProducto?: string;
  nombreArchivo: string;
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
    nombreArchivo: `ticket-${datos.upc}.pdf`,
  };
}

/** Genera el documento PDF del ticket (tamaño carta). jsPDF se carga bajo demanda para no inflar la app. */
export async function generarTicketPdf(ticket: TicketPago): Promise<jsPDF> {
  const { jsPDF: JsPdf } = await import('jspdf');
  const doc = new JsPdf({ unit: 'mm', format: 'letter' });
  const margen = 18;
  const ancho = doc.internal.pageSize.getWidth() - margen * 2;
  let y = 22;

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

  if (ticket.leyendaProducto) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(32, 43, 60);
    doc.text('Información del producto', margen, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    const lineas = doc.splitTextToSize(textoPdf(ticket.leyendaProducto), ancho);
    doc.text(lineas, margen, y);
    y += lineas.length * 5.5;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(119, 131, 151);
  doc.text(textoPdf(`Generado el ${formatDateTime(new Date().toISOString())}`), margen, Math.max(y + 12, 250));
  return doc;
}

export async function descargarTicketPdf(ticket: TicketPago): Promise<void> {
  const doc = await generarTicketPdf(ticket);
  doc.save(ticket.nombreArchivo);
}
