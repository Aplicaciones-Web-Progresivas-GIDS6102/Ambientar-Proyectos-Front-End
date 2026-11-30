import React from 'react';
import { Download, Info, Printer, XOctagon } from 'lucide-react';
import { ComprobantePagoDTO } from '../interfaces/api.types';
import { formatCurrency, formatDateTime } from '../utils/formatters';
import { descargarTicketPdf, seccionValidacion, ticketDesdeComprobante, TITULO_VALIDACION } from '../utils/ticketPdf';
import { TITULO_INFORMACION_PRODUCTO } from '../utils/leyendaProducto';
import { LeyendaProducto } from './LeyendaProducto';

interface Props {
  comprobante: ComprobantePagoDTO;
  servicio?: string;
  cuenta?: string;
  referencia?: string;
  /** Leyenda del producto del catálogo, si el backend no la incluyó en el comprobante. */
  leyendaProducto?: string;
}

/**
 * Ticket de una operación rechazada por GestoPago (p. ej. código '01', operación no válida).
 * Muestra solo datos reales devueltos por el backend: el UPC de nuestro sistema, la fecha, el resultado,
 * la respuesta de GestoPago, el número de autorización únicamente si el proveedor lo envió y la leyenda
 * del producto solicitado. Se puede descargar en PDF.
 */
export const ComprobantePagoNoValido: React.FC<Props> = ({ comprobante, servicio, cuenta, referencia, leyendaProducto }) => {
  const producto = comprobante.producto ?? servicio;
  const leyenda = comprobante.leyendaProducto || leyendaProducto;

  const filas: Array<[string, React.ReactNode]> = [
    ['Folio de operación (UPC)', <code key="upc">{comprobante.upc}</code>],
    ['Fecha y hora', formatDateTime(comprobante.fechaHora)],
    ['Resultado', comprobante.resultado],
    ['Código de GestoPago', comprobante.codigoProveedor ?? 'No informado'],
    ['Respuesta de GestoPago', comprobante.mensajeProveedor || 'Sin descripción'],
    [
      'Número de autorización',
      comprobante.numAutorizacion ?? <em key="sin-aut">GestoPago no envió número de autorización</em>,
    ],
  ];
  if (producto) filas.push(['Compañía / paquete', producto]);
  if (cuenta) filas.push(['Cuenta', `N° ${cuenta}`]);
  if (referencia) filas.push(['Número / referencia', referencia]);
  if (comprobante.monto !== undefined && comprobante.monto !== null) {
    filas.push(['Importe (no cobrado)', formatCurrency(comprobante.monto, comprobante.moneda || 'MXN')]);
  }

  const validacion = seccionValidacion(comprobante.upc, comprobante.fechaHora, comprobante.validacionServicio);

  const descargar = () =>
    descargarTicketPdf(
      ticketDesdeComprobante(comprobante, { servicio, cuenta: cuenta ? `N° ${cuenta}` : undefined, referencia, leyendaProducto })
    );

  return (
    <div
      className="comprobante-no-valido"
      role="region"
      aria-label="Comprobante de pago no válido"
      style={{
        border: '2px dashed var(--gp-danger)',
        borderRadius: 12,
        padding: 20,
        marginBottom: 22,
        backgroundColor: 'var(--gp-danger-bg)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <XOctagon size={22} color="var(--gp-danger)" />
        <strong style={{ fontSize: 16, color: 'var(--gp-danger)', letterSpacing: 0.5 }}>
          COMPROBANTE DE PAGO NO VÁLIDO
        </strong>
      </div>
      <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(150px, 220px) 1fr', gap: '6px 14px', fontSize: 13.5, margin: 0 }}>
        {filas.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt style={{ color: 'var(--gp-text-secondary)' }}>{k}</dt>
            <dd style={{ margin: 0, fontWeight: 600, wordBreak: 'break-word' }}>{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      <p
        style={{
          marginTop: 14,
          padding: 10,
          borderRadius: 8,
          backgroundColor: 'var(--gp-surface)',
          color: 'var(--gp-danger)',
          fontWeight: 700,
          fontSize: 13,
        }}
      >
        {comprobante.leyenda}
      </p>
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginTop: 10,
          padding: 10,
          borderRadius: 8,
          backgroundColor: 'var(--gp-surface)',
          fontSize: 13,
        }}
      >
        <Info size={16} color="var(--gp-primary)" style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>{TITULO_INFORMACION_PRODUCTO}{leyenda ? ': ' : ''}</strong>
          {leyenda}
          <LeyendaProducto />
        </div>
      </div>
      {validacion && (
        <section
          aria-label="Información de validación del servicio"
          style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--gp-border)', fontSize: 12.5 }}
        >
          <div style={{ fontWeight: 700, color: 'var(--gp-navy)', marginBottom: 6, letterSpacing: 0.3 }}>{TITULO_VALIDACION}</div>
          <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(150px, 220px) 1fr', gap: '3px 14px', margin: 0 }}>
            {validacion.filas.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt style={{ color: 'var(--gp-text-secondary)' }}>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 600, wordBreak: 'break-word' }}>{v}</dd>
              </React.Fragment>
            ))}
          </dl>
          <p style={{ margin: '6px 0 0', color: 'var(--gp-text-secondary)', fontStyle: 'italic' }}>{validacion.leyenda}</p>
        </section>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
        <button type="button" className="btn btn-primary" onClick={descargar}>
          <Download size={15} /> Descargar ticket PDF
        </button>
        <button type="button" className="btn btn-outline" onClick={() => window.print()}>
          <Printer size={15} /> Imprimir
        </button>
      </div>
    </div>
  );
};
