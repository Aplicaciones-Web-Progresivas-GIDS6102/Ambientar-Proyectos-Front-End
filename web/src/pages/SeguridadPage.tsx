import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Loader2, RefreshCw, ShieldCheck, ShieldOff, Smartphone } from 'lucide-react';
import { esCodigoTotpValido, TotpConfiguracionDTO, totpService } from '../services/totpService';

type Estado = 'cargando' | 'error' | 'inactivo' | 'configurando' | 'activo';

const Spinner: React.FC = () => <Loader2 size={16} className="gp-spin" aria-hidden="true" />;

/** Agrupa la clave en bloques de 4 para que sea fácil de capturar a mano. */
function formatearClave(secreto: string): string {
  return secreto.replace(/(.{4})/g, '$1 ').trim();
}

const CampoCodigo: React.FC<{
  id: string;
  valor: string;
  onChange: (v: string) => void;
  error?: string | null;
  disabled?: boolean;
}> = ({ id, valor, onChange, error, disabled }) => (
  <div className="form-group" style={{ maxWidth: 260 }}>
    <label className="form-label" htmlFor={id}>
      Código de 6 dígitos de la app
    </label>
    <input
      id={id}
      className={`form-input${error ? ' input-error' : ''}`}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="123456"
      value={valor}
      disabled={disabled}
      style={{ fontFamily: 'monospace', fontSize: 20, letterSpacing: 6, textAlign: 'center' }}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      aria-invalid={Boolean(error)}
    />
    {error && (
      <span className="form-error" role="alert">
        {error}
      </span>
    )}
  </div>
);

/**
 * Configuración de Google Authenticator (verificación en dos pasos al iniciar sesión).
 * Flujo: configurar (muestra QR y clave) → escanear con la app → confirmar con un código → activo.
 */
export const SeguridadPage: React.FC = () => {
  const [estado, setEstado] = useState<Estado>('cargando');
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [config, setConfig] = useState<TotpConfiguracionDTO | null>(null);
  const [codigo, setCodigo] = useState('');
  const [errorCodigo, setErrorCodigo] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const cargarEstado = useCallback(async () => {
    setEstado('cargando');
    setErrorCarga(null);
    try {
      setEstado((await totpService.estado()) ? 'activo' : 'inactivo');
    } catch (err) {
      setErrorCarga(err instanceof Error ? err.message : 'No fue posible consultar la configuración de seguridad.');
      setEstado('error');
    }
  }, []);

  useEffect(() => {
    void cargarEstado();
  }, [cargarEstado]);

  const reiniciarCodigo = () => {
    setCodigo('');
    setErrorCodigo(null);
  };

  const iniciarConfiguracion = async () => {
    setProcesando(true);
    setAviso(null);
    reiniciarCodigo();
    try {
      setConfig(await totpService.configurar());
      setEstado('configurando');
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'No fue posible generar el código QR.');
    } finally {
      setProcesando(false);
    }
  };

  const confirmar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!esCodigoTotpValido(codigo)) {
      setErrorCodigo('Escribe los 6 dígitos que muestra Google Authenticator.');
      return;
    }
    setProcesando(true);
    setErrorCodigo(null);
    try {
      setAviso(await totpService.activar(codigo));
      setConfig(null);
      reiniciarCodigo();
      setEstado('activo');
    } catch (err) {
      setErrorCodigo(err instanceof Error ? err.message : 'El código no es válido.');
    } finally {
      setProcesando(false);
    }
  };

  const desactivar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!esCodigoTotpValido(codigo)) {
      setErrorCodigo('Escribe los 6 dígitos que muestra Google Authenticator.');
      return;
    }
    setProcesando(true);
    setErrorCodigo(null);
    try {
      setAviso(await totpService.desactivar(codigo));
      reiniciarCodigo();
      setEstado('inactivo');
    } catch (err) {
      setErrorCodigo(err instanceof Error ? err.message : 'El código no es válido.');
    } finally {
      setProcesando(false);
    }
  };

  const copiarClave = async () => {
    if (!config) return;
    try {
      await navigator.clipboard.writeText(config.secreto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // El usuario puede copiarla manualmente.
    }
  };

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <h1 style={{ fontSize: 24, fontWeight: 800 }}>Seguridad de la cuenta</h1>
      <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginBottom: 20 }}>
        Protege tu inicio de sesión con Google Authenticator: además de tu contraseña se pedirá un código de 6 dígitos
        que cambia cada 30 segundos.
      </p>

      {aviso && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <div>{aviso}</div>
        </div>
      )}

      <div className="gp-card">
        {estado === 'cargando' && (
          <p style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Spinner /> Consultando tu configuración...
          </p>
        )}

        {estado === 'error' && (
          <div className="alert alert-error">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {errorCarga}
              <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={cargarEstado}>
                <RefreshCw size={12} /> Reintentar
              </button>
            </div>
          </div>
        )}

        {estado === 'inactivo' && (
          <>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
              <ShieldOff size={28} color="var(--gp-warning)" />
              <div>
                <span className="badge badge-warning">INACTIVO</span>
                <h2 style={{ fontSize: 17, fontWeight: 800, marginTop: 6 }}>Google Authenticator no está activado</h2>
              </div>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginBottom: 16 }}>
              Necesitas la app Google Authenticator (Android o iPhone) instalada en tu teléfono.
            </p>
            <button type="button" className="btn btn-primary" onClick={iniciarConfiguracion} disabled={procesando}>
              {procesando ? <Spinner /> : <Smartphone size={16} />}
              <span>{procesando ? 'Generando código QR...' : 'Configurar Google Authenticator'}</span>
            </button>
          </>
        )}

        {estado === 'configurando' && config && (
          <>
            <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 12 }}>Vincula tu teléfono</h2>
            <ol style={{ fontSize: 13.5, paddingLeft: 20, marginBottom: 16, lineHeight: 1.7 }}>
              <li>Abre Google Authenticator y toca <strong>+</strong> → <strong>Escanear un código QR</strong>.</li>
              <li>Escanea el código. Si no puedes, elige <strong>Ingresar clave de configuración</strong> y escribe la clave.</li>
              <li>Escribe abajo el código de 6 dígitos que aparece en la app para confirmar.</li>
            </ol>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 16 }}>
              <img
                src={config.qrBase64}
                alt="Código QR para vincular Google Authenticator"
                width={220}
                height={220}
                style={{ border: '1px solid var(--gp-border)', borderRadius: 12, background: '#fff' }}
              />
              <div style={{ flex: '1 1 240px', fontSize: 13.5 }}>
                <div style={{ color: 'var(--gp-text-secondary)' }}>Cuenta</div>
                <div style={{ fontWeight: 700, marginBottom: 10, wordBreak: 'break-all' }}>
                  {config.emisor}: {config.cuenta}
                </div>
                <div style={{ color: 'var(--gp-text-secondary)' }}>Clave de configuración</div>
                <code style={{ display: 'block', fontSize: 15, fontWeight: 700, letterSpacing: 1, margin: '4px 0 8px', wordBreak: 'break-all' }}>
                  {formatearClave(config.secreto)}
                </code>
                <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={copiarClave}>
                  <Copy size={12} /> {copiado ? 'Copiada' : 'Copiar clave'}
                </button>
                <p className="form-hint" style={{ marginTop: 10 }}>
                  Tipo de clave: basada en el tiempo. No compartas este código ni la clave con nadie.
                </p>
              </div>
            </div>
            <form onSubmit={confirmar} noValidate>
              <CampoCodigo id="codigo-activar" valor={codigo} onChange={setCodigo} error={errorCodigo} disabled={procesando} />
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary" disabled={procesando || codigo.length !== 6}>
                  {procesando ? <Spinner /> : <ShieldCheck size={16} />}
                  <span>{procesando ? 'Verificando...' : 'Confirmar y activar'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={procesando}
                  onClick={() => {
                    setConfig(null);
                    reiniciarCodigo();
                    setEstado('inactivo');
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </>
        )}

        {estado === 'activo' && (
          <>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 14 }}>
              <ShieldCheck size={28} color="var(--gp-success)" />
              <div>
                <span className="badge badge-success">ACTIVO</span>
                <h2 style={{ fontSize: 17, fontWeight: 800, marginTop: 6 }}>Google Authenticator está activado</h2>
              </div>
            </div>
            <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginBottom: 16 }}>
              Cada vez que inicies sesión se te pedirá el código de la app. Para desactivarlo, escribe un código vigente.
            </p>
            <form onSubmit={desactivar} noValidate>
              <CampoCodigo id="codigo-desactivar" valor={codigo} onChange={setCodigo} error={errorCodigo} disabled={procesando} />
              <button type="submit" className="btn btn-danger-outline" disabled={procesando || codigo.length !== 6}>
                {procesando ? <Spinner /> : <ShieldOff size={16} />}
                <span>{procesando ? 'Verificando...' : 'Desactivar Google Authenticator'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
