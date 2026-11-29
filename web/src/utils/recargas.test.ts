import { describe, expect, it } from 'vitest';
import { ComprobantePagoDTO, ProductoDto } from '../interfaces/api.types';
import { agruparPorCompania, filtrarCompanias } from './companias';
import { generarTicketPdf, ticketDesdeComprobante, ticketPagoAplicado } from './ticketPdf';

const LEYENDA_ABIB =
  'Recibe soporte las 24h del dia marcando desde tu telefono al *787 o al 55 9014 9864, por WhatsApp desde la pagina de Internet abib.mx o por correo electronico al correo soporte@abib.mx. Conserva tu comprobante de pago.';

function producto(servicio: string, nombre: string, precio: number, extra: Partial<ProductoDto> = {}): ProductoDto {
  return {
    servicio,
    producto: nombre,
    idServicio: servicio === 'ABIB' ? '2284' : '1000',
    idProducto: `${nombre}-${precio}`,
    idCatTipoServicio: '1',
    tipoFront: '1',
    hasDigitoVerificador: false,
    precio,
    showAyuda: false,
    tipoReferencia: 'a',
    legend: '',
    ...extra,
  };
}

const CATALOGO: ProductoDto[] = [
  producto('ABIB', 'ABIB 200', 200, { legend: LEYENDA_ABIB }),
  producto('ABIB', 'ABIB 100', 100, { legend: LEYENDA_ABIB }),
  producto(' abib ', 'ABIB Libre', 0),
  producto('Telcel', 'Paquete Amigo 50', 50, { idCatTipoServicio: '13' }),
];

describe('Recargas y paquetes: selección por compañía', () => {
  it('agrupa por compañía sin duplicar y ordena los paquetes por precio (importe libre al final)', () => {
    const companias = agruparPorCompania(CATALOGO);
    expect(companias.map((c) => c.nombre)).toEqual(['ABIB', 'Telcel']);
    const abib = companias[0];
    expect(abib.productos.map((p) => p.producto)).toEqual(['ABIB 100', 'ABIB 200', 'ABIB Libre']);
    expect(abib.precioDesde).toBe(100);
  });

  it('filtra por texto de compañía o paquete y por categoría', () => {
    const companias = agruparPorCompania(CATALOGO);
    expect(filtrarCompanias(companias, 'amigo', 'ALL').map((c) => c.nombre)).toEqual(['Telcel']);
    expect(filtrarCompanias(companias, 'abib', 'ALL').map((c) => c.nombre)).toEqual(['ABIB']);
    expect(filtrarCompanias(companias, '', companias[1].categoria).map((c) => c.nombre)).toEqual(['Telcel']);
    expect(filtrarCompanias(companias, 'xyz', 'ALL')).toEqual([]);
  });
});

describe('Ticket de pago no válido (código 01) en PDF', () => {
  const comprobante: ComprobantePagoDTO = {
    tipo: 'PAGO_NO_VALIDO',
    upc: 'UPC-SISTEMA-01',
    fechaHora: '2026-11-29T10:30:00',
    resultado: 'RECHAZADO',
    codigoProveedor: '01',
    mensajeProveedor: 'Operacion no valida',
    producto: 'ABIB — ABIB 100',
    leyendaProducto: LEYENDA_ABIB,
    monto: 100,
    moneda: 'MXN',
    leyenda: 'PAGO NO VÁLIDO: la operación fue rechazada por GestoPago.',
  };

  it('incluye UPC, resultado, código 01, leyenda de pago no válido y la leyenda del producto', () => {
    const ticket = ticketDesdeComprobante(comprobante);
    const filas = Object.fromEntries(ticket.filas);
    expect(filas['Folio (UPC)']).toBe('UPC-SISTEMA-01');
    expect(filas['Resultado']).toBe('RECHAZADO');
    expect(filas['Código de GestoPago']).toBe('01');
    expect(filas['Número de autorización']).toBe('GestoPago no envió número de autorización');
    expect(filas['Compañía / paquete']).toBe('ABIB — ABIB 100');
    expect(ticket.leyendaEstado).toContain('PAGO NO VÁLIDO');
    expect(ticket.leyendaProducto).toBe(LEYENDA_ABIB);
    expect(ticket.nombreArchivo).toBe('ticket-no-valido-UPC-SISTEMA-01.pdf');
  });

  it('usa la leyenda del catálogo local si el backend no la envió, y muestra la autorización solo si existe', () => {
    const ticket = ticketDesdeComprobante(
      { ...comprobante, leyendaProducto: undefined, numAutorizacion: '778899' },
      { leyendaProducto: 'Leyenda local' }
    );
    expect(ticket.leyendaProducto).toBe('Leyenda local');
    expect(Object.fromEntries(ticket.filas)['Número de autorización']).toBe('778899');
  });

  it('genera un PDF válido con el contenido del ticket', async () => {
    const doc = await generarTicketPdf(ticketDesdeComprobante(comprobante));
    const pdf = doc.output();
    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pdf).toContain('COMPROBANTE DE PAGO NO V');
    expect(pdf).toContain('UPC-SISTEMA-01');
    expect(pdf).toContain('Informaci');
    expect(pdf).toContain('soporte@abib.mx');
  });

  it('el ticket de pago aplicado no inventa número de autorización', () => {
    const ticket = ticketPagoAplicado({ upc: 'UPC2', servicio: 'ABIB — ABIB 100', monto: 100 });
    expect(ticket.filas.map(([k]) => k)).not.toContain('Número de autorización');
    expect(ticket.titulo).toBe('COMPROBANTE DE PAGO');
  });
});
