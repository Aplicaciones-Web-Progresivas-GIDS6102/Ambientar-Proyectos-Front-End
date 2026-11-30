import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Copy, Info, Loader2, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { AuthResponseDTO, MetodoDosFactores } from '../interfaces/api.types';
import { esAccesoCompleto } from '../services/authService';
import { dosFactoresService, mensajeErrorDosFactores } from '../services/dosFactoresService';
import { esCodigoTotpValido, TotpConfiguracionDTO } from '../services/totpService';

const ESPERA_REENVIO_SEGUNDOS = 30;

interface Props {
  /** Respuesta pendiente de /auth/login (SEGUNDO_FACTOR_REQUERIDO o CONFIGURACION_2FA_REQUERIDA). */
  pendiente: AuthResponseDTO;
  /** Se llama con la respuesta AUTENTICADO del backend (trae el JWT de acceso). */
  onAutenticado: (data: AuthResponseDTO) => void;
  /** Volver al formulario de correo y contraseña (opcionalmente con un mensaje). */
  onCancelar: (mensaje?: string) => void;
}

const Spinner: React.FC = () => <Loader2 size={16} className="gp-spin" aria-hidden="true" />;

export const CodigoInput: React.FC<{
  id: string;
  label: string;
  valor: string;
  onChange: (v: string) => void;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  hint?: string;
}> = ({ id, label, valor, onChange, error, disabled, autoFocus, hint }) => (
  <div className="form-group">
    <label className="form-label" htmlFor={id}>
      {label}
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
      autoFocus={autoFocus}
      style={{ fontFamily: 'monospace', fontSize: 20, letterSpacing: 6, textAlign: 'center' }}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
    />
    {error ? (
      <span className="form-error" id={`${id}-error`} role="alert">
        {error}
      </span>
    ) : (
      hint && <span className="form-hint">{hint}</span>
    )}
  </div>
);

/** Cuenta regresiva para permitir reenviar el código por correo. */
function useEsperaReenvio(): [number, () => void] {
  const [restantes, setRestantes] = useState(0);
  useEffect(() => {
    if (restantes <= 0) return undefined;
    const t = window.setTimeout(() => setRestantes((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [restantes]);
  return [restantes, () => setRestantes(ESPERA_REENVIO_SEGUNDOS)];
}

const Encabezado: React.FC<{ titulo: string; texto: string }> = ({ titulo, texto }) => (
  <div style={{ marginBottom: 18 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gp-primary)', fontWeight: 700, fontSize: 12.5 }}>
      <ShieldCheck size={16} /> VERIFICACIÓN EN DOS PASOS
    </div>
    <h2 style={{ fontSize: 21, fontWeight: 800, margin: '6px 0 4px' }}>{titulo}</h2>
    <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)' }}>{texto}</p>
  </div>
);

/** Usuario con 2FA activo: pide el código del método configurado. */
export const VerificacionSegundoFactor: React.FC<Props> = ({ pendiente, onAutenticado, onCancelar }) => {
  const metodos = pendiente.metodos ?? [];
  const [metodo, setMetodo] = useState<MetodoDosFactores>(pendiente.metodoSugerido ?? metodos[0] ?? 'TOTP');
  const [codigo, setCodigo] = useState('');
  // Si el proveedor no confirmó el correo, se muestra como error (nunca como «código enviado»).
  const envioFallido = pendiente.correoEnviado === false;
  const [correoEntregado, setCorreoEntregado] = useState(!envioFallido);
  const [error, setError] = useState<string | null>(envioFallido ? pendiente.mensaje ?? 'No pudimos enviar el código.' : null);
  const [aviso, setAviso] = useState<string | null>(envioFallido ? null : pendiente.mensaje ?? null);
  const [procesando, setProcesando] = useState(false);
  const [espera, iniciarEspera] = useEsperaReenvio();

  useEffect(() => {
    // El backend ya envió el código por correo al iniciar sesión cuando ese es el método sugerido.
    if (pendiente.metodoSugerido === 'EMAIL' && !envioFallido) iniciarEspera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enviarCorreo = async () => {
    setProcesando(true);
    setError(null);
    try {
      const r = await dosFactoresService.enviarCodigoCorreo(pendiente.tokenPendiente as string);
      setCorreoEntregado(true);
      setAviso(r.mensaje ?? 'Te enviamos un código a tu correo.');
      iniciarEspera();
    } catch (err) {
      const { mensaje, reiniciar } = mensajeErrorDosFactores(err);
      if (reiniciar) return onCancelar(mensaje);
      setError(mensaje);
    } finally {
      setProcesando(false);
    }
  };

  const cambiarMetodo = (nuevo: MetodoDosFactores) => {
    setMetodo(nuevo);
    setCodigo('');
    setError(null);
    if (nuevo === 'EMAIL') {
      void enviarCorreo();
    } else {
      setAviso('Escribe el código de 6 dígitos de Google Authenticator.');
    }
  };

  const verificar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!esCodigoTotpValido(codigo)) {
      setError('Escribe los 6 dígitos del código.');
      return;
    }
    setProcesando(true);
    setError(null);
    try {
      const r = await dosFactoresService.verificar({ tokenPendiente: pendiente.tokenPendiente as string, metodo, codigo });
      if (esAccesoCompleto(r)) {
        onAutenticado(r);
      } else {
        setError('No se completó la verificación. Intenta de nuevo.');
      }
    } catch (err) {
      const { mensaje, reiniciar } = mensajeErrorDosFactores(err);
      if (reiniciar) return onCancelar(mensaje);
      setCodigo('');
      setError(mensaje);
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div>
      <Encabezado
        titulo={
          metodo === 'TOTP'
            ? 'Código de Google Authenticator'
            : correoEntregado
              ? 'Código enviado a tu correo'
              : 'No pudimos enviar el código'
        }
        texto={
          metodo === 'TOTP'
            ? 'Abre Google Authenticator y escribe el código de 6 dígitos de Banco GestoPago.'
            : `Revisa tu bandeja de entrada${pendiente.correoEnmascarado ? ` (${pendiente.correoEnmascarado})` : ''} y escribe el código.`
        }
      />
      {aviso && !error && (
        <div className="alert alert-info" role="status">
          <Info size={18} style={{ flexShrink: 0 }} />
          <div>{aviso}</div>
        </div>
      )}
      <form onSubmit={verificar} noValidate>
        <CodigoInput id="codigo-2fa" label="Código de verificación" valor={codigo} onChange={setCodigo} error={error} disabled={procesando} autoFocus />
        <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: 12 }} disabled={procesando || codigo.length !== 6}>
          {procesando ? <Spinner /> : <ShieldCheck size={16} />}
          <span>{procesando ? 'Verificando...' : 'Verificar y entrar'}</span>
        </button>
      </form>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', marginTop: 14 }}>
        {metodo === 'EMAIL' && (
          <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} onClick={enviarCorreo} disabled={procesando || espera > 0}>
            <Mail size={14} /> {espera > 0 ? `Reenviar código en ${espera} s` : 'Reenviar código'}
          </button>
        )}
        {metodos.includes('EMAIL') && metodo !== 'EMAIL' && (
          <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} onClick={() => cambiarMetodo('EMAIL')} disabled={procesando}>
            <Mail size={14} /> Recibir código por correo
          </button>
        )}
        {metodos.includes('TOTP') && metodo !== 'TOTP' && (
          <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} onClick={() => cambiarMetodo('TOTP')} disabled={procesando}>
            <Smartphone size={14} /> Usar Google Authenticator
          </button>
        )}
        <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} onClick={() => onCancelar()} disabled={procesando}>
          <ArrowLeft size={14} /> Cancelar
        </button>
      </div>
    </div>
  );
};

/** Usuario sin ningún segundo factor: configuración obligatoria antes de entrar. */
export const ConfiguracionSegundoFactor: React.FC<Props> = ({ pendiente, onAutenticado, onCancelar }) => {
  const [metodo, setMetodo] = useState<MetodoDosFactores | null>(null);
  const [correoEnviado, setCorreoEnviado] = useState(false);
  const [qr, setQr] = useState<TotpConfiguracionDTO | null>(null);
  const [codigo, setCodigo] = useState('');
  const [codigoCorreo, setCodigoCorreo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [espera, iniciarEspera] = useEsperaReenvio();
  const token = pendiente.tokenPendiente as string;

  const fallar = (err: unknown) => {
    const { mensaje, reiniciar } = mensajeErrorDosFactores(err);
    if (reiniciar) {
      onCancelar(mensaje);
      return;
    }
    setError(mensaje);
  };

  const enviarCorreo = async () => {
    setProcesando(true);
    setError(null);
    try {
      const r = await dosFactoresService.enviarCodigoCorreo(token);
      setCorreoEnviado(true);
      setAviso(r.mensaje ?? 'Te enviamos un código a tu correo.');
      iniciarEspera();
    } catch (err) {
      fallar(err);
    } finally {
      setProcesando(false);
    }
  };

  const elegir = async (m: MetodoDosFactores) => {
    setMetodo(m);
    setCodigo('');
    setCodigoCorreo('');
    setError(null);
    setAviso(null);
    if (m === 'TOTP') {
      setProcesando(true);
      try {
        setQr(await dosFactoresService.configurarTotp(token));
      } catch (err) {
        fallar(err);
      } finally {
        setProcesando(false);
      }
    }
  };

  const activar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!esCodigoTotpValido(codigo) || (metodo === 'TOTP' && !esCodigoTotpValido(codigoCorreo))) {
      setError('Escribe los 6 dígitos de cada código.');
      return;
    }
    setProcesando(true);
    setError(null);
    try {
      const r = await dosFactoresService.activar({
        tokenPendiente: token,
        metodo: metodo as MetodoDosFactores,
        codigo,
        ...(metodo === 'TOTP' ? { codigoCorreo } : {}),
      });
      if (esAccesoCompleto(r)) onAutenticado(r);
      else setError('No se completó la configuración. Intenta de nuevo.');
    } catch (err) {
      fallar(err);
    } finally {
      setProcesando(false);
    }
  };

  const botonReenviar = (
    <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} onClick={enviarCorreo} disabled={procesando || espera > 0}>
      <Mail size={14} />{' '}
      {correoEnviado ? (espera > 0 ? `Reenviar en ${espera} s` : 'Reenviar código') : `Enviar código a ${pendiente.correoEnmascarado ?? 'tu correo'}`}
    </button>
  );

  return (
    <div>
      <Encabezado
        titulo="Configura tu verificación en dos pasos"
        texto="Por seguridad, tu cuenta necesita un segundo factor antes de entrar. Solo tendrás que hacerlo una vez."
      />

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <div>{error}</div>
        </div>
      )}
      {aviso && !error && (
        <div className="alert alert-info" role="status">
          <Info size={18} style={{ flexShrink: 0 }} />
          <div>{aviso}</div>
        </div>
      )}

      {!metodo && (
        <div style={{ display: 'grid', gap: 12 }}>
          <button type="button" className="gp-card gp-card-interactive" style={{ textAlign: 'left', cursor: 'pointer', padding: 16 }} onClick={() => elegir('EMAIL')}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <Mail size={26} color="var(--gp-primary)" />
              <div>
                <strong>Código por correo</strong>
                <div style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
                  Recibirás un código en {pendiente.correoEnmascarado ?? 'tu correo'} cada vez que inicies sesión.
                </div>
              </div>
            </div>
          </button>
          <button type="button" className="gp-card gp-card-interactive" style={{ textAlign: 'left', cursor: 'pointer', padding: 16 }} onClick={() => elegir('TOTP')}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <Smartphone size={26} color="var(--gp-primary)" />
              <div>
                <strong>Google Authenticator</strong>
                <div style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
                  Usa los códigos de la app en tu teléfono. Para vincularla confirmaremos también tu correo.
                </div>
              </div>
            </div>
          </button>
        </div>
      )}

      {metodo === 'EMAIL' && (
        <form onSubmit={activar} noValidate>
          <p style={{ fontSize: 13.5, marginBottom: 12 }}>Te enviaremos un código para confirmar que este correo es tuyo.</p>
          <div style={{ marginBottom: 14 }}>{botonReenviar}</div>
          {correoEnviado && (
            <>
              <CodigoInput id="codigo-config-correo" label="Código del correo" valor={codigo} onChange={setCodigo} disabled={procesando} autoFocus />
              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: 12 }} disabled={procesando || codigo.length !== 6}>
                {procesando ? <Spinner /> : <ShieldCheck size={16} />}
                <span>{procesando ? 'Verificando...' : 'Activar y entrar'}</span>
              </button>
            </>
          )}
        </form>
      )}

      {metodo === 'TOTP' && (
        <form onSubmit={activar} noValidate>
          {!qr && procesando && (
            <p style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <Spinner /> Generando código QR...
            </p>
          )}
          {qr && (
            <>
              <ol style={{ fontSize: 13, paddingLeft: 20, marginBottom: 12, lineHeight: 1.6 }}>
                <li>En Google Authenticator toca <strong>+</strong> → <strong>Escanear un código QR</strong>.</li>
                <li>Escribe el código que muestra la app.</li>
                <li>Pide el código de tu correo y escríbelo también.</li>
              </ol>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
                <img src={qr.qrBase64} alt="Código QR para Google Authenticator" width={180} height={180}
                  style={{ border: '1px solid var(--gp-border)', borderRadius: 10, background: '#fff' }} />
                <div style={{ fontSize: 12.5, flex: '1 1 160px' }}>
                  <div style={{ color: 'var(--gp-text-secondary)' }}>Clave manual</div>
                  <code style={{ wordBreak: 'break-all', fontWeight: 700 }}>{qr.secreto.replace(/(.{4})/g, '$1 ').trim()}</code>
                  <div style={{ marginTop: 6 }}>
                    <button type="button" className="btn btn-outline" style={{ padding: '3px 8px', fontSize: 11.5 }}
                      onClick={() => void navigator.clipboard?.writeText(qr.secreto)}>
                      <Copy size={12} /> Copiar
                    </button>
                  </div>
                </div>
              </div>
              <CodigoInput id="codigo-config-app" label="Código de Google Authenticator" valor={codigo} onChange={setCodigo} disabled={procesando} />
              <div style={{ marginBottom: 10 }}>{botonReenviar}</div>
              <CodigoInput id="codigo-config-correo-totp" label="Código del correo" valor={codigoCorreo} onChange={setCodigoCorreo}
                disabled={procesando || !correoEnviado} hint={correoEnviado ? undefined : 'Primero pide el código a tu correo.'} />
              <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: 12 }}
                disabled={procesando || codigo.length !== 6 || codigoCorreo.length !== 6}>
                {procesando ? <Spinner /> : <ShieldCheck size={16} />}
                <span>{procesando ? 'Verificando...' : 'Activar y entrar'}</span>
              </button>
            </>
          )}
        </form>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
        {metodo && (
          <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} disabled={procesando}
            onClick={() => { setMetodo(null); setQr(null); setError(null); setAviso(null); }}>
            <ArrowLeft size={14} /> Elegir otro método
          </button>
        )}
        <button type="button" className="btn btn-outline" style={{ fontSize: 12.5 }} onClick={() => onCancelar()} disabled={procesando}>
          Cancelar
        </button>
      </div>
    </div>
  );
};
