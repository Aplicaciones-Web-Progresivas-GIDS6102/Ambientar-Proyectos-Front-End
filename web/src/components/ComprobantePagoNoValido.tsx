import React from 'react';
import { Printer, XOctagon } from 'lucide-react';
import { ComprobantePagoDTO } from '../interfaces/api.types';
import { formatCurrency, formatDateTime } from '../utils/formatters';

interface Props {
  comprobante: ComprobantePagoDTO;
  servicio?: string;
  cuenta?: string;
  referencia?: string;
}

/**
 * Comprobante de una operación rechazada por GestoPago (p. ej. código '01', operación no válida).
 * Muestra solo datos reales devueltos por el backend: el UPC de nuestro sistema, la fecha, el resultado,
 * la respuesta de GestoPago y el número de autorización únicamente si el proveedor lo envió.
 */
export const ComprobantePagoNoValido: React.FC<Props> = ({ comprobante, servicio, cuenta, referencia }) => {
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
  if (servicio) filas.push(['Servicio', servicio]);
  if (cuenta) filas.push(['Cuenta', `N° ${cuenta}`]);
  if (referencia) filas.push(['Referencia / Teléfono', referencia]);
  if (comprobante.monto !== undefined && comprobante.monto !== null) {
    filas.push(['Importe (no cobrado)', formatCurrency(comprobante.monto, comprobante.moneda || 'MXN')]);
  }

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
      <button type="button" className="btn btn-outline" style={{ marginTop: 10 }} onClick={() => window.print()}>
        <Printer size={15} /> Imprimir comprobante
      </button>
    </div>
  );
};
