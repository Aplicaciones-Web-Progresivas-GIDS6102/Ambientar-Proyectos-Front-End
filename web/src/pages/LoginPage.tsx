import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { esCodigoTotpValido, requiereCodigoTotp } from '../services/totpService';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LoginPage: React.FC = () => {
  const { login, sessionExpiredMessage, clearSessionExpiredMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ correo?: string; password?: string }>({});
  // Segundo paso: código de Google Authenticator cuando la cuenta lo tiene activo
  const [requiereTotp, setRequiereTotp] = useState(false);
  const [codigoTotp, setCodigoTotp] = useState('');
  const [errorTotp, setErrorTotp] = useState<string | null>(null);

  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/dashboard';

  const validate = (): boolean => {
    const errors: { correo?: string; password?: string } = {};
    const correoLimpio = correo.trim();
    if (!correoLimpio) {
      errors.correo = 'Ingrese su correo electrónico.';
    } else if (correoLimpio.length > 100) {
      errors.correo = 'El correo no puede exceder 100 caracteres.';
    } else if (!EMAIL_REGEX.test(correoLimpio)) {
      errors.correo = 'Ingrese un correo electrónico válido, por ejemplo nombre@dominio.com.';
    }
    if (!password) {
      errors.password = 'Ingrese su contraseña.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearSessionExpiredMessage();
    setErrorMsg(null);

    if (!validate()) return;
    if (requiereTotp && !esCodigoTotpValido(codigoTotp)) {
      setErrorTotp('Escribe los 6 dígitos que muestra Google Authenticator.');
      return;
    }

    setLoading(true);
    setErrorTotp(null);
    try {
      await login({
        correo: correo.trim(),
        password,
        ...(requiereTotp ? { codigoTotp } : {}),
      });
      navigate(fromPath, { replace: true });
    } catch (err) {
      if (requiereCodigoTotp(err)) {
        // Credenciales correctas: falta el código de Google Authenticator.
        setRequiereTotp(true);
        setCodigoTotp('');
        return;
      }
      if (requiereTotp) {
        setCodigoTotp('');
        setErrorTotp(err instanceof Error ? err.message : 'Código de Google Authenticator inválido.');
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No fue posible iniciar sesión. Verifique sus credenciales.'
      );
    } finally {
      setLoading(false);
    }
  };

  const fillSeedUser = () => {
    setCorreo('rmm.che@gmail.com');
    setPassword('Password123!');
    setFieldErrors({});
    setErrorMsg(null);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
        backgroundColor: 'var(--gp-bg)',
      }}
    >
      {/* Panel Informativo Izquierdo */}
      <div
        style={{
          backgroundColor: 'var(--gp-navy)',
          color: '#FFFFFF',
          padding: '48px 44px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 40 }}>
            <div className="brand-mark" style={{ width: 46, height: 46, fontSize: 18 }}>
              GP
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '0.4px' }}>
                GESTO PAGO
              </div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.68)' }}>
                PLATAFORMA FINTECH DE PAGO DE SERVICIOS
              </div>
            </div>
          </div>

          <h1
            style={{
              fontSize: 34,
              fontWeight: 800,
              lineHeight: 1.2,
              marginBottom: 18,
              maxWidth: 480,
            }}
          >
            Tus pagos de servicios y recargas en un solo lugar, con seguridad bancaria.
          </h1>
          <p
            style={{
              fontSize: 15,
              color: 'rgba(255,255,255,0.78)',
              maxWidth: 460,
              lineHeight: 1.65,
            }}
          >
            Consulta el catálogo oficial de Gesto Pago, verifica referencias, recibe tu código de
            comprobación en dos pasos (2FA) por correo electrónico y ejecuta tus pagos con cifrado
            AES.
          </p>
        </div>

        <div
          style={{
            marginTop: 40,
            padding: 20,
            borderRadius: 12,
            backgroundColor: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 14,
          }}
        >
          <ShieldCheck size={24} color="#19B6A4" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.82)' }}>
            <div style={{ fontWeight: 700, color: '#FFFFFF', marginBottom: 4 }}>
              ¿Dónde se solicita el código de verificación en 2 pasos (2FA)?
            </div>
            Al iniciar sesión obtienes tu token JWT. Cuando seleccionas un servicio en{' '}
            <strong>Realizar un Pago</strong> y validas tu referencia (Etapa 3), el sistema envía el
            código de 6 dígitos a tu correo (<code>rmm.che@gmail.com</code>) y habilita la casilla
            para ingresarlo.
          </div>
        </div>
      </div>

      {/* Panel de Formulario de Autenticación */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '36px 24px',
        }}
      >
        <div className="gp-card" style={{ width: '100%', maxWidth: 450, padding: '34px 30px' }}>
          <div style={{ marginBottom: 20 }}>
            <span className="badge badge-info" style={{ marginBottom: 10 }}>
              Acceso Seguro JWT
            </span>
            <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--gp-text-main)' }}>
              Iniciar Sesión
            </h2>
            <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginTop: 4 }}>
              Ingresa tu usuario y contraseña asociados a tu cuenta bancaria.
            </p>
          </div>

          {/* Tarjeta de Autocompletado del Usuario de Prueba (Migración V8) */}
          <div
            style={{
              backgroundColor: 'var(--gp-light-blue)',
              border: '1px solid rgba(23, 105, 170, 0.25)',
              borderRadius: 10,
              padding: '12px 14px',
              marginBottom: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12.5 }}>
              <div style={{ fontWeight: 700, color: 'var(--gp-navy)' }}>
                Usuario de Pruebas (V8 — 2FA Brevo)
              </div>
              <div style={{ color: 'var(--gp-text-secondary)' }}>
                Usuario: <code>lizet</code> • Cuenta: <code>4000123456</code>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={fillSeedUser}
            >
              <KeyRound size={14} />
              <span>Cargar datos</span>
            </button>
          </div>

          {sessionExpiredMessage && (
            <div className="alert alert-warning" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>{sessionExpiredMessage}</div>
            </div>
          )}

          {errorMsg && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>{errorMsg}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-correo">
                Correo electrónico
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={17}
                  color="#778397"
                  style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="login-correo"
                  type="email"
                  autoComplete="email"
                  className={`form-input ${fieldErrors.correo ? 'input-error' : ''}`}
                  style={{ paddingLeft: 38 }}
                  placeholder="Ej. nombre@dominio.com"
                  value={correo}
                  onChange={(e) => {
                    setCorreo(e.target.value);
                    setRequiereTotp(false);
                    if (fieldErrors.correo) setFieldErrors({ ...fieldErrors, correo: undefined });
                  }}
                  disabled={loading}
                />
              </div>
              {fieldErrors.correo && <span className="form-error">{fieldErrors.correo}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                Contraseña
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={17}
                  color="#778397"
                  style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`form-input ${fieldErrors.password ? 'input-error' : ''}`}
                  style={{ paddingLeft: 38, paddingRight: 42 }}
                  placeholder="Ingresa tu contraseña"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setRequiereTotp(false);
                    if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: undefined });
                  }}
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--gp-text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 4,
                  }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fieldErrors.password && <span className="form-error">{fieldErrors.password}</span>}
            </div>

            {requiereTotp && (
              <div className="form-group">
                <label className="form-label" htmlFor="login-totp">
                  Código de Google Authenticator
                </label>
                <input
                  id="login-totp"
                  className={`form-input ${errorTotp ? 'input-error' : ''}`}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  autoFocus
                  value={codigoTotp}
                  onChange={(e) => {
                    setCodigoTotp(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (errorTotp) setErrorTotp(null);
                  }}
                  disabled={loading}
                  style={{ fontFamily: 'monospace', fontSize: 18, letterSpacing: 6, textAlign: 'center' }}
                />
                {errorTotp ? (
                  <span className="form-error" role="alert">{errorTotp}</span>
                ) : (
                  <span className="form-hint">
                    Tu cuenta tiene verificación en dos pasos. Abre la app y escribe el código de 6 dígitos.
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px 18px', marginTop: 8, fontSize: 15 }}
              disabled={loading}
            >
              {loading ? (
                <span>Autenticando con el servidor...</span>
              ) : (
                <>
                  <span>{requiereTotp ? 'Verificar código' : 'Iniciar Sesión'}</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <div
            style={{
              marginTop: 24,
              paddingTop: 18,
              borderTop: '1px solid var(--gp-border)',
              textAlign: 'center',
              fontSize: 13.5,
              color: 'var(--gp-text-secondary)',
            }}
          >
            ¿Deseas registrar otro cliente o usuario?{' '}
            <Link to="/registro" style={{ fontWeight: 700 }}>
              Registrar cliente / usuario
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
