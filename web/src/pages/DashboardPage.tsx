import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CreditCard,
  Grid,
  History,
  RefreshCw,
  Shield,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalogo } from '../hooks/useCatalogo';
import { pagoService } from '../services/pagoService';
import { ProductoDto, TransaccionRegistro } from '../interfaces/api.types';
import { formatCurrency, formatDateTime, getCategoryLabel } from '../utils/formatters';
import { ProviderAvatar } from '../components/ProviderAvatar';
import { StatusBadge } from '../components/StatusBadge';

export const DashboardPage: React.FC = () => {
  const { user, cuentas, cuentaActiva, loadingCuentas, refreshCuentas } = useAuth();
  const { productos, status: catalogoStatus } = useCatalogo();
  const navigate = useNavigate();

  const [actividadReciente, setActividadReciente] = useState<TransaccionRegistro[]>([]);

  useEffect(() => {
    if (user) {
      pagoService.obtenerHistorialUsuario(user.clienteId, user.username).then((res) => {
        setActividadReciente(res.transacciones.slice(0, 5));
      });
    }
  }, [user]);

  const handleSelectProduct = (producto: ProductoDto) => {
    navigate('/pagar', { state: { selectedProduct: producto } });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {/* Encabezado de Bienvenida + Resumen de Cuenta Real desde API */}
      <div
        className="gp-card"
        style={{
          background: 'linear-gradient(135deg, var(--gp-navy) 0%, #174372 100%)',
          color: '#FFFFFF',
          padding: '28px 30px',
          border: 'none',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 20,
        }}
      >
        <div>
          <span
            style={{
              display: 'inline-block',
              backgroundColor: 'rgba(25, 182, 164, 0.2)',
              color: '#19B6A4',
              border: '1px solid rgba(25, 182, 164, 0.4)',
              padding: '4px 10px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 10,
            }}
          >
            PANEL FINANCIERO GESTO PAGO
          </span>
          <h1 style={{ fontSize: 26, fontWeight: 800, marginBottom: 6 }}>
            Bienvenido, {user?.username}
          </h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.78)', maxWidth: 540 }}>
            Opera tus pagos de servicios conectados en tiempo real con el catálogo y pasarela
            cifrada de Gesto Pago.
          </p>
        </div>

        {/* Tarjeta de Saldo Real Obtenido de GET /cuentas/{numeroCuenta}/saldo */}
        <div
          style={{
            backgroundColor: 'rgba(255,255,255,0.09)',
            border: '1px solid rgba(255,255,255,0.16)',
            borderRadius: 14,
            padding: '18px 22px',
            minWidth: 270,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>
              {cuentaActiva
                ? `CUENTA N° ${cuentaActiva.numeroCuenta}`
                : 'ESTADO DE CUENTA BANCARIA'}
            </span>
            <button
              type="button"
              onClick={refreshCuentas}
              disabled={loadingCuentas}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#19B6A4',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
              title="Refrescar saldo desde la API"
            >
              <RefreshCw size={15} />
            </button>
          </div>

          {loadingCuentas ? (
            <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)' }}>
              Consultando saldo en servidor...
            </div>
          ) : cuentaActiva?.saldo ? (
            <>
              <div style={{ fontSize: 26, fontWeight: 800, color: '#FFFFFF' }}>
                {formatCurrency(cuentaActiva.saldo.saldoDisponible, cuentaActiva.saldo.moneda)}
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>
                Saldo contable:{' '}
                {formatCurrency(cuentaActiva.saldo.saldoContable, cuentaActiva.saldo.moneda)} •
                Estatus: {cuentaActiva.estatusCuenta?.nombre || 'ACTIVA'}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>
              {cuentas.length === 0
                ? 'Sin cuentas bancarias activas asociadas'
                : 'Seleccione una cuenta para consultar su saldo'}
            </div>
          )}
        </div>
      </div>

      {/* 3 Tarjetas de Acceso Rápido Obligatorias */}
      <div>
        <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 14, color: 'var(--gp-text-main)' }}>
          Accesos Rápidos
        </h2>
        <div className="grid-3">
          {/* 1. Consultar Servicios */}
          <div
            className="gp-card gp-card-interactive"
            style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
            onClick={() => navigate('/catalogo')}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: 'var(--gp-light-blue)',
                  color: 'var(--gp-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Grid size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                  1. Consultar Servicios
                </h3>
                <p style={{ fontSize: 13, color: 'var(--gp-text-secondary)' }}>
                  Explora el catálogo sincronizado de Gesto Pago, filtra por categoría y consulta
                  precios o tipos de referencia.
                </p>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 12,
                borderTop: '1px solid var(--gp-border)',
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--gp-primary)',
              }}
            >
              <span>
                {catalogoStatus === 'success'
                  ? `${productos.length} productos disponibles`
                  : 'Abrir catálogo'}
              </span>
              <ArrowRight size={16} />
            </div>
          </div>

          {/* 2. Realizar un Pago */}
          <div
            className="gp-card gp-card-interactive"
            style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
            onClick={() => navigate('/pagar')}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: 'var(--gp-turquoise-soft)',
                  color: '#0D9488',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <CreditCard size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                  2. Realizar un Pago
                </h3>
                <p style={{ fontSize: 13, color: 'var(--gp-text-secondary)' }}>
                  Inicia el flujo guiado en 5 etapas con validación de referencia, envío de código
                  OTP 2FA y confirmación segura.
                </p>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 12,
                borderTop: '1px solid var(--gp-border)',
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--gp-primary)',
              }}
            >
              <span>Iniciar proceso de pago</span>
              <ArrowRight size={16} />
            </div>
          </div>

          {/* 3. Consultar Historial */}
          <div
            className="gp-card gp-card-interactive"
            style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}
            onClick={() => navigate('/historial')}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  backgroundColor: '#EEF2FF',
                  color: 'var(--gp-navy)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <History size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
                  3. Consultar Historial
                </h3>
                <p style={{ fontSize: 13, color: 'var(--gp-text-secondary)' }}>
                  Revisa tus comprobantes, folios UPC, estados de transacción y concilia pagos
                  pendientes con Gesto Pago.
                </p>
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 12,
                borderTop: '1px solid var(--gp-border)',
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--gp-primary)',
              }}
            >
              <span>{actividadReciente.length} operaciones recientes</span>
              <ArrowRight size={16} />
            </div>
          </div>
        </div>
      </div>

      {/* Sección Dividida: Resumen de Actividad Reciente y Servicios Destacados del Catálogo Real */}
      <div className="grid-2">
        {/* Resumen de Actividad Reciente */}
        <div className="gp-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}
          >
            <div>
              <h2 style={{ fontSize: 16.5, fontWeight: 700 }}>Actividad Reciente</h2>
              <p style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
                Últimas operaciones procesadas por tu usuario
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => navigate('/historial')}
            >
              Ver todo
            </button>
          </div>

          {actividadReciente.length === 0 ? (
            <div
              style={{
                padding: '28px 18px',
                textAlign: 'center',
                backgroundColor: 'var(--gp-bg)',
                borderRadius: 10,
                color: 'var(--gp-text-secondary)',
                fontSize: 13.5,
              }}
            >
              <Wallet size={28} style={{ margin: '0 auto 8px', opacity: 0.6 }} />
              <div style={{ fontWeight: 600, color: 'var(--gp-text-main)', marginBottom: 4 }}>
                Aún no has registrado pagos en esta sesión
              </div>
              <div>
                Tus transacciones reales aparecerán aquí inmediatamente después de procesarlas con
                su folio UPC.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {actividadReciente.map((tx) => (
                <div
                  key={tx.upc}
                  onClick={() => navigate(`/historial?upc=${encodeURIComponent(tx.upc)}`)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: 10,
                    border: '1px solid var(--gp-border)',
                    cursor: 'pointer',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <ProviderAvatar servicio={tx.nombreServicio} size={38} />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {tx.nombreServicio} — {tx.nombreProducto}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>
                        Folio UPC: <code>{tx.upc}</code> • {formatDateTime(tx.fechaHora)}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>
                      {formatCurrency(tx.monto, tx.moneda)}
                    </div>
                    <StatusBadge estado={tx.estado} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Servicios Disponibles en Catálogo */}
        <div className="gp-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}
          >
            <div>
              <h2 style={{ fontSize: 16.5, fontWeight: 700 }}>Servicios del Catálogo Gesto Pago</h2>
              <p style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
                Selecciona un servicio para iniciar el pago directo
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => navigate('/catalogo')}
            >
              Catálogo completo
            </button>
          </div>

          {catalogoStatus === 'loading' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="skeleton" style={{ height: 58 }} />
              <div className="skeleton" style={{ height: 58 }} />
              <div className="skeleton" style={{ height: 58 }} />
            </div>
          ) : productos.length === 0 ? (
            <div
              style={{
                padding: '28px 18px',
                textAlign: 'center',
                backgroundColor: 'var(--gp-bg)',
                borderRadius: 10,
                color: 'var(--gp-text-secondary)',
                fontSize: 13.5,
              }}
            >
              <Shield size={28} style={{ margin: '0 auto 8px', opacity: 0.6 }} />
              <div>No se encontraron productos cargados actualmente.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {productos.slice(0, 4).map((prod) => (
                <div
                  key={`${prod.idServicio}-${prod.idProducto}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '11px 14px',
                    borderRadius: 10,
                    border: '1px solid var(--gp-border)',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <ProviderAvatar servicio={prod.servicio} size={38} />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {prod.servicio} — {prod.producto}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>
                        {getCategoryLabel(prod.idCatTipoServicio, prod.tipoFront)} • ID{' '}
                        {prod.idServicio}/{prod.idProducto}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ textAlign: 'right', fontSize: 13, fontWeight: 700 }}>
                      {prod.precio > 0 ? formatCurrency(prod.precio) : 'Importe variable'}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ padding: '7px 12px', fontSize: 12.5 }}
                      onClick={() => handleSelectProduct(prod)}
                    >
                      Pagar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
