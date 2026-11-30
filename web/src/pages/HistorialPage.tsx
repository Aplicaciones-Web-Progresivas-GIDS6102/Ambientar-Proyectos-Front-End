import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Eye,
  FileText,
  Filter,
  Info,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { pagoService } from '../services/pagoService';
import { TransaccionRegistro } from '../interfaces/api.types';
import { formatCurrency, formatDateTime, getCategoryLabel } from '../utils/formatters';
import { ProviderAvatar } from '../components/ProviderAvatar';
import { StatusBadge } from '../components/StatusBadge';
import { ComprobantePagoNoValido } from '../components/ComprobantePagoNoValido';
import { filasRespuestaServicio } from '../utils/ticketPdf';

const PAGE_SIZE = 8;

export const HistorialPage: React.FC = () => {
  const { user, cuentaActiva, refreshCuentas } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [transacciones, setTransacciones] = useState<TransaccionRegistro[]>([]);
  const [backendListAvailable, setBackendListAvailable] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  // Filtros
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // Detalle de transacción seleccionada y consulta directa de UPC
  const [selectedTx, setSelectedTx] = useState<TransaccionRegistro | null>(null);
  const [upcLookupInput, setUpcLookupInput] = useState<string>('');
  const [conciliandoUpc, setConciliandoUpc] = useState<boolean>(false);
  const [conciliacionMsg, setConciliacionMsg] = useState<string | null>(null);
  const [conciliacionErr, setConciliacionErr] = useState<string | null>(null);

  const cargarHistorial = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await pagoService.obtenerHistorialUsuario(user.clienteId, user.username);
      setTransacciones(res.transacciones);
      setBackendListAvailable(res.backendEndpointAvailable);

      const upcParam = searchParams.get('upc');
      if (upcParam) {
        const found = res.transacciones.find((t) => t.upc === upcParam);
        if (found) setSelectedTx(found);
      }
    } finally {
      setLoading(false);
    }
  }, [user, searchParams]);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  const transaccionesFiltradas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transacciones.filter((tx) => {
      if (statusFilter !== 'ALL' && tx.estado !== statusFilter) return false;

      if (dateFrom) {
        const txDate = new Date(tx.fechaHora);
        const fromDate = new Date(`${dateFrom}T00:00:00`);
        if (txDate < fromDate) return false;
      }

      if (dateTo) {
        const txDate = new Date(tx.fechaHora);
        const toDate = new Date(`${dateTo}T23:59:59`);
        if (txDate > toDate) return false;
      }

      if (!q) return true;
      return (
        tx.upc.toLowerCase().includes(q) ||
        tx.nombreServicio.toLowerCase().includes(q) ||
        tx.nombreProducto.toLowerCase().includes(q) ||
        (tx.referencia && tx.referencia.toLowerCase().includes(q)) ||
        (tx.telefono && tx.telefono.toLowerCase().includes(q))
      );
    });
  }, [transacciones, searchQuery, statusFilter, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(transaccionesFiltradas.length / PAGE_SIZE));
  const itemsPaginados = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return transaccionesFiltradas.slice(start, start + PAGE_SIZE);
  }, [transaccionesFiltradas, page]);

  // Consulta / Conciliación en vivo contra POST /api/v1/gestopago/pagos/confirmar/{upc}
  const handleVerificarUpcEnServidor = async (upcToQuery: string) => {
    const cleanUpc = upcToQuery.trim();
    if (!cleanUpc || !user) return;

    setConciliandoUpc(true);
    setConciliacionMsg(null);
    setConciliacionErr(null);

    try {
      const res = await pagoService.conciliarTransaccion(cleanUpc);
      const data = res.data;
      if (data) {
        const existing = transacciones.find((t) => t.upc === cleanUpc);
        const updatedRecord: TransaccionRegistro = {
          upc: data.upc || cleanUpc,
          clienteId: user.clienteId,
          username: user.username,
          numCuenta: existing?.numCuenta || cuentaActiva?.numeroCuenta || '—',
          idServicio: data.idServicio || existing?.idServicio || '—',
          idProducto: data.idProducto || existing?.idProducto || '—',
          nombreServicio: existing?.nombreServicio || `Servicio #${data.idServicio}`,
          nombreProducto: existing?.nombreProducto || `Producto #${data.idProducto}`,
          categoriaId: existing?.categoriaId || '0',
          referencia: existing?.referencia,
          telefono: existing?.telefono,
          monto: Number(data.monto ?? existing?.monto ?? 0),
          moneda: existing?.moneda || 'MXN',
          estado: data.estado,
          codigoRespuesta: res.codigo,
          mensaje: data.mensaje || res.mensaje,
          fechaHora: existing?.fechaHora || new Date().toISOString(),
          codigoProveedor: data.codigoProveedor ?? existing?.codigoProveedor,
          numAutorizacion: data.numAutorizacion ?? existing?.numAutorizacion,
          comprobante: data.comprobante ?? (data.estado === 'RECHAZADO' ? existing?.comprobante : undefined),
          validacionServicio: data.validacionServicio ?? existing?.validacionServicio,
        };

        pagoService.guardarTransaccionRealUsuario(updatedRecord);
        await cargarHistorial();
        await refreshCuentas();
        setSelectedTx(updatedRecord);
        setConciliacionMsg(`Folio UPC ${cleanUpc} verificado con el backend: Estado ${data.estado}.`);
      }
    } catch (err) {
      setConciliacionErr(
        err instanceof Error
          ? err.message
          : 'No se encontró o no se pudo conciliar el folio UPC especificado.'
      );
    } finally {
      setConciliandoUpc(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Encabezado */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Historial de Transacciones</h1>
          <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)' }}>
            Operaciones pertenecientes exclusivamente al usuario autenticado{' '}
            <strong>{user?.username}</strong> (ID Cliente #{user?.clienteId})
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={cargarHistorial}
          disabled={loading}
        >
          <RefreshCw size={15} />
          <span>Actualizar Lista</span>
        </button>
      </div>

      {/* Nota de transparencia sobre integración de historial y consulta directa por UPC */}
      {!backendListAvailable && (
        <div className="alert alert-info">
          <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700 }}>
              Tus pagos y consulta por folio UPC
            </div>
            <div>
              Aquí ves las operaciones que realizaste y puedes consultar el estado actualizado de cualquier
              pago con su folio UPC.
            </div>
          </div>
        </div>
      )}

      {/* Buscador directo de Folio UPC en el Backend */}
      <div className="gp-card" style={{ padding: 18 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>
              Consultar un pago por folio UPC
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
              Consulta el estado actualizado de un pago con GestoPago.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flex: 1, maxWidth: 420 }}>
            <input
              type="text"
              className="form-input"
              placeholder="Ingresa un folio UPC real..."
              value={upcLookupInput}
              onChange={(e) => setUpcLookupInput(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-navy"
              disabled={conciliandoUpc || !upcLookupInput.trim()}
              onClick={() => handleVerificarUpcEnServidor(upcLookupInput)}
            >
              <RefreshCw size={15} />
              <span>{conciliandoUpc ? 'Consultando...' : 'Consultar UPC'}</span>
            </button>
          </div>
        </div>

        {conciliacionMsg && (
          <div className="alert alert-success" style={{ marginTop: 12, marginBottom: 0 }}>
            <div>{conciliacionMsg}</div>
          </div>
        )}
        {conciliacionErr && (
          <div className="alert alert-error" style={{ marginTop: 12, marginBottom: 0 }}>
            <AlertCircle size={17} />
            <div>{conciliacionErr}</div>
          </div>
        )}
      </div>

      {/* Barra de Búsqueda y Filtros por Estado y Fecha */}
      <div className="gp-card" style={{ padding: 18 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              color="#778397"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 36 }}
              placeholder="Buscar folio UPC, proveedor o referencia..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Filter size={16} color="#778397" style={{ flexShrink: 0 }} />
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filtrar por estado"
            >
              <option value="ALL">Todos los estados</option>
              <option value="APLICADO">Exitosos (APLICADO)</option>
              <option value="PENDIENTE_CONFIRMACION">Pendientes (PENDIENTE_CONFIRMACION)</option>
              <option value="RECHAZADO">Rechazados (RECHAZADO)</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={16} color="#778397" style={{ flexShrink: 0 }} />
            <input
              type="date"
              className="form-input"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              aria-label="Fecha desde"
              title="Desde fecha"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={16} color="#778397" style={{ flexShrink: 0 }} />
            <input
              type="date"
              className="form-input"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              aria-label="Fecha hasta"
              title="Hasta fecha"
            />
          </div>
        </div>
      </div>

      {/* Tabla / Listado de Transacciones */}
      {transaccionesFiltradas.length === 0 ? (
        <div className="gp-card" style={{ textAlign: 'center', padding: 42 }}>
          <FileText
            size={42}
            color="var(--gp-text-secondary)"
            style={{ margin: '0 auto 12px', opacity: 0.65 }}
          />
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
            No hay transacciones para mostrar
          </h3>
          <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)' }}>
            {transacciones.length === 0
              ? 'Realiza un pago o consulta un folio UPC existente en el buscador superior.'
              : 'Ninguna operación coincide con los filtros seleccionados.'}
          </p>
        </div>
      ) : (
        <div className="gp-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr
                  style={{
                    backgroundColor: 'var(--gp-bg)',
                    borderBottom: '1px solid var(--gp-border)',
                    fontSize: 12,
                    color: 'var(--gp-text-secondary)',
                    textTransform: 'uppercase',
                  }}
                >
                  <th style={{ padding: '14px 18px' }}>Proveedor / Servicio</th>
                  <th style={{ padding: '14px 18px' }}>Fecha y Hora</th>
                  <th style={{ padding: '14px 18px' }}>Referencia / Tel.</th>
                  <th style={{ padding: '14px 18px' }}>Folio UPC</th>
                  <th style={{ padding: '14px 18px' }}>Importe</th>
                  <th style={{ padding: '14px 18px' }}>Estado</th>
                  <th style={{ padding: '14px 18px', textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {itemsPaginados.map((tx) => (
                  <tr
                    key={tx.upc}
                    style={{
                      borderBottom: '1px solid var(--gp-border)',
                      fontSize: 13.5,
                    }}
                  >
                    <td style={{ padding: '14px 18px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ProviderAvatar servicio={tx.nombreServicio} size={36} />
                        <div>
                          <div style={{ fontWeight: 700 }}>{tx.nombreServicio}</div>
                          <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>
                            {tx.nombreProducto}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 18px', color: 'var(--gp-text-secondary)' }}>
                      {formatDateTime(tx.fechaHora)}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <code>{tx.referencia || tx.telefono || '—'}</code>
                    </td>
                    <td style={{ padding: '14px 18px', fontWeight: 700 }}>
                      <code>{tx.upc}</code>
                    </td>
                    <td style={{ padding: '14px 18px', fontWeight: 800, color: 'var(--gp-navy)' }}>
                      {formatCurrency(tx.monto, tx.moneda)}
                    </td>
                    <td style={{ padding: '14px 18px' }}>
                      <StatusBadge estado={tx.estado} />
                    </td>
                    <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: '6px 12px', fontSize: 12.5 }}
                        onClick={() => setSelectedTx(tx)}
                      >
                        <Eye size={14} />
                        <span>Detalle</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          {totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '14px 18px',
                backgroundColor: 'var(--gp-bg)',
                fontSize: 13,
              }}
            >
              <span>
                Página {page} de {totalPages} ({transaccionesFiltradas.length} registros)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '6px 12px' }}
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '6px 12px' }}
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4.6 MODAL DE DETALLE DE TRANSACCIÓN */}
      {selectedTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalle de transacción"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(20, 43, 74, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            zIndex: 50,
          }}
          onClick={() => {
            setSelectedTx(null);
            searchParams.delete('upc');
            setSearchParams(searchParams);
          }}
        >
          <div
            className="gp-card"
            style={{ width: '100%', maxWidth: 560, padding: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 18,
                paddingBottom: 14,
                borderBottom: '1px solid var(--gp-border)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <ProviderAvatar servicio={selectedTx.nombreServicio} size={44} />
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 800 }}>Detalle de Transacción</h2>
                  <div style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
                    Folio UPC: <code>{selectedTx.upc}</code>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: 6 }}
                onClick={() => setSelectedTx(null)}
                aria-label="Cerrar detalle"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Identificador (Folio UPC):</span>
                <strong>
                  <code>{selectedTx.upc}</code>
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Estado de la Operación:</span>
                <StatusBadge estado={selectedTx.estado} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Proveedor y Servicio:</span>
                <strong>
                  {selectedTx.nombreServicio} — {selectedTx.nombreProducto}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Categoría / IDs:</span>
                <span>
                  {getCategoryLabel(selectedTx.categoriaId)} (Srv #{selectedTx.idServicio} / Prod #
                  {selectedTx.idProducto})
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Cuenta de Cargo:</span>
                <strong>N° {selectedTx.numCuenta}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Referencia / Teléfono:</span>
                <strong>
                  <code>{selectedTx.referencia || selectedTx.telefono || '—'}</code>
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Fecha y Hora:</span>
                <span>{formatDateTime(selectedTx.fechaHora)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Importe:</span>
                <strong style={{ fontSize: 17, color: 'var(--gp-navy)' }}>
                  {formatCurrency(selectedTx.monto, selectedTx.moneda)}
                </strong>
              </div>
              <div
                style={{
                  marginTop: 6,
                  padding: 12,
                  borderRadius: 8,
                  backgroundColor: 'var(--gp-bg)',
                  border: '1px solid var(--gp-border)',
                }}
              >
                <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)', marginBottom: 4 }}>
                  Respuesta del Servicio (Código {selectedTx.codigoRespuesta}):
                </div>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{selectedTx.mensaje}</div>
                {selectedTx.codigoProveedor && (
                  <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)', marginTop: 4 }}>
                    Código de GestoPago: {selectedTx.codigoProveedor}
                  </div>
                )}
              </div>
              {filasRespuestaServicio(selectedTx.validacionServicio).length > 0 && (
                <div
                  aria-label="Validación del servicio"
                  style={{
                    marginTop: 8,
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--gp-border)',
                    fontSize: 12.5,
                  }}
                >
                  <div style={{ color: 'var(--gp-text-secondary)', marginBottom: 4 }}>
                    Validación del servicio GestoPago
                    {selectedTx.validacionServicio?.codigoRespuesta
                      ? ` (código ${selectedTx.validacionServicio.codigoRespuesta})`
                      : ''}
                  </div>
                  {filasRespuestaServicio(selectedTx.validacionServicio).map(([k, v]) => (
                    <div key={k}>
                      <code>{k}</code>: <strong>{v}</strong>
                    </div>
                  ))}
                </div>
              )}
              {selectedTx.estado === 'RECHAZADO' && selectedTx.comprobante && (
                <ComprobantePagoNoValido
                  comprobante={selectedTx.comprobante}
                  servicio={`${selectedTx.nombreServicio} — ${selectedTx.nombreProducto}`}
                  cuenta={selectedTx.numCuenta}
                  referencia={selectedTx.referencia || selectedTx.telefono}
                />
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 10,
                marginTop: 22,
                paddingTop: 14,
                borderTop: '1px solid var(--gp-border)',
              }}
            >
              <button
                type="button"
                className="btn btn-navy"
                disabled={conciliandoUpc}
                onClick={() => handleVerificarUpcEnServidor(selectedTx.upc)}
              >
                <RefreshCw size={15} />
                <span>
                  {conciliandoUpc ? 'Verificando...' : 'Consultar estado del pago'}
                </span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setSelectedTx(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
