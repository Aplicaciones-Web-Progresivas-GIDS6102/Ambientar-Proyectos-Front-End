import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CreditCard,
  Grid,
  History,
  LayoutDashboard,
  LogOut,
  LockKeyhole,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, getInitials } from '../utils/formatters';

export const DashboardLayout: React.FC = () => {
  const {
    user,
    cuentas,
    cuentaActiva,
    selectCuenta,
    refreshCuentas,
    loadingCuentas,
    logout,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: '/dashboard', label: 'Panel Principal', icon: LayoutDashboard },
    { path: '/catalogo', label: 'Catálogo de Servicios', icon: Grid },
    { path: '/pagar', label: 'Realizar un Pago', icon: CreditCard },
    { path: '/historial', label: 'Historial de Pagos', icon: History },
    { path: '/seguridad', label: 'Seguridad', icon: LockKeyhole },
  ];

  const handleNav = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      {/* Menú Lateral */}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand-mark">GP</div>
          <div style={{ flex: 1 }}>
            <div className="brand-title">GESTO PAGO</div>
            <div className="brand-subtitle">Banca &amp; Servicios</div>
          </div>
          <button
            className="mobile-menu-btn"
            style={{ color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.2)' }}
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Navegación principal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
            return (
              <button
                key={item.path}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => handleNav(item.path)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div
            style={{
              backgroundColor: 'rgba(255,255,255,0.06)',
              borderRadius: 10,
              padding: '12px 14px',
              marginBottom: 12,
              fontSize: 12,
              color: 'rgba(255,255,255,0.75)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <ShieldCheck size={18} color="#19B6A4" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 600, color: '#FFFFFF' }}>Sesión Protegida JWT</div>
              <div>Cierre automático tras 5 min de inactividad</div>
            </div>
          </div>

          <button
            type="button"
            className="nav-item"
            onClick={handleLogout}
            style={{ color: '#FCA5A5' }}
          >
            <LogOut size={18} />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={20} />
            </button>

            {cuentas.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--gp-text-secondary)' }}>
                  Cuenta Activa:
                </span>
                <select
                  className="form-select"
                  style={{ width: 'auto', padding: '6px 12px', fontSize: 13, fontWeight: 600 }}
                  value={cuentaActiva?.numeroCuenta || ''}
                  onChange={(e) => selectCuenta(e.target.value)}
                  aria-label="Seleccionar cuenta bancaria"
                >
                  {cuentas.map((c) => (
                    <option key={c.numeroCuenta} value={c.numeroCuenta}>
                      N° {c.numeroCuenta} —{' '}
                      {c.saldo
                        ? formatCurrency(c.saldo.saldoDisponible, c.saldo.moneda)
                        : 'Saldo pendiente'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  onClick={refreshCuentas}
                  disabled={loadingCuentas}
                  title="Actualizar saldo desde el servidor"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            )}
          </div>

          {/* Usuario Autenticado y Cerrar Sesión */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--gp-text-main)' }}>
                {user?.username || 'Usuario'}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--gp-text-secondary)' }}>
                ID Cliente #{user?.clienteId ?? '—'}
              </div>
            </div>

            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                backgroundColor: 'var(--gp-navy)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 14,
              }}
              title={`Usuario autenticado: ${user?.username}`}
            >
              {getInitials(user?.username || 'GP')}
            </div>

            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '8px 12px', fontSize: 13 }}
              onClick={handleLogout}
            >
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
