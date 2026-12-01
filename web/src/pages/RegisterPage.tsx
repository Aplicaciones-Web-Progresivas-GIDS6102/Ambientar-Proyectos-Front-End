import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { RegistroClienteResponseDTO } from '../interfaces/api.types';
import { ApiError } from '../services/httpClient';
import { registroService } from '../services/registroService';
import { CatalogoRemoto, useCatalogosRegistro } from '../hooks/useCatalogosRegistro';
import { formatCurrency } from '../utils/formatters';
import { IndicadorFortaleza, InputContrasena } from '../components/CampoContrasena';
import {
  aSolicitudClaves,
  CAMPOS_POR_ETAPA,
  CampoRegistro,
  construirSolicitudRegistro,
  datosPersonalesContrasena,
  MENSAJE_CORREO_REGISTRADO,
  normalizarCorreo,
  ContextoValidacion,
  datosClaveValidos,
  ErroresRegistro,
  ETAPAS_REGISTRO,
  erroresDesdeBackend,
  etapaDeCampo,
  firmaDatosClave,
  FORMULARIO_VACIO,
  RegistroForm,
  validarCampo,
  validarEtapa,
} from '../utils/registroValidators';

type EstadoClaves = 'pendiente' | 'calculando' | 'calculada' | 'error';
type EstadoCp = 'inactivo' | 'consultando' | 'encontrado' | 'no_existe' | 'manual';

interface ClavesState {
  estado: EstadoClaves;
  curpCalculada?: string;
  rfcCalculado?: string;
  advertencia?: string;
  error?: string;
  editadas: boolean;
}

interface CpState {
  estado: EstadoCp;
  colonias: string[];
  mensaje?: string;
  fuente?: string;
}

/** Verificación inmediata de que el correo no esté registrado. */
interface CorreoState {
  estado: 'inactivo' | 'consultando' | 'disponible' | 'registrado' | 'error';
  /** Correo normalizado al que corresponde el resultado. */
  correo: string;
}

/** Municipios del estado elegido (alternativa cuando el código postal no se puede consultar). */
interface MunicipiosState {
  estado: 'inactivo' | 'cargando' | 'listo' | 'error';
  lista: string[];
  mensaje?: string;
}

const Spinner: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <Loader2 size={size} className="gp-spin" aria-hidden="true" />
);

interface CampoProps {
  id: CampoRegistro;
  label: string;
  error?: string;
  hint?: React.ReactNode;
  obligatorio?: boolean;
  children: React.ReactNode;
}

const Campo: React.FC<CampoProps> = ({ id, label, error, hint, obligatorio = true, children }) => (
  <div className="form-group">
    <label className="form-label" htmlFor={id}>
      {label}
      {obligatorio && <span style={{ color: 'var(--gp-danger)' }}> *</span>}
    </label>
    {children}
    {error ? (
      <span className="form-error" id={`${id}-error`} role="alert">
        {error}
      </span>
    ) : (
      hint && <span className="form-hint">{hint}</span>
    )}
  </div>
);

/** Mensaje de estado para selectores alimentados por catálogos remotos. */
function EstadoCatalogoAviso<T>({ catalogo, nombre }: { catalogo: CatalogoRemoto<T>; nombre: string }) {
  if (catalogo.estado === 'loading') {
    return (
      <span className="form-hint" style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
        <Spinner size={13} /> Cargando {nombre}...
      </span>
    );
  }
  if (catalogo.estado === 'error' || catalogo.estado === 'empty') {
    return (
      <span className="form-error" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {catalogo.estado === 'empty' ? `El catálogo de ${nombre} está vacío.` : catalogo.error}
        <button type="button" className="btn btn-outline" style={{ padding: '3px 8px', fontSize: 12 }} onClick={catalogo.recargar}>
          <RefreshCw size={12} /> Reintentar
        </button>
      </span>
    );
  }
  return null;
}

/**
 * Registro integral de clientes en 5 etapas. Un único envío (POST /api/v1/registro) crea, en una sola
 * transacción del backend, cliente + domicilio + información laboral + cuenta + saldo + usuario.
 */
export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const catalogos = useCatalogosRegistro();

  const [form, setForm] = useState<RegistroForm>(FORMULARIO_VACIO);
  const [etapa, setEtapa] = useState(1);
  const [tocados, setTocados] = useState<Set<CampoRegistro>>(new Set());
  const [etapasIntentadas, setEtapasIntentadas] = useState<Set<number>>(new Set());
  const [erroresServidor, setErroresServidor] = useState<ErroresRegistro>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<RegistroClienteResponseDTO | null>(null);

  const [claves, setClaves] = useState<ClavesState>({ estado: 'pendiente', editadas: false });
  const [reintentoClaves, setReintentoClaves] = useState(0);
  const solicitudClaves = useRef(0);

  const [cp, setCp] = useState<CpState>({ estado: 'inactivo', colonias: [] });
  const [reintentoCp, setReintentoCp] = useState(0);
  const cpConsultado = useRef('');

  const [correoCheck, setCorreoCheck] = useState<CorreoState>({ estado: 'inactivo', correo: '' });
  const [reintentoCorreo, setReintentoCorreo] = useState(0);
  const [municipios, setMunicipios] = useState<MunicipiosState>({ estado: 'inactivo', lista: [] });
  const [reintentoMunicipios, setReintentoMunicipios] = useState(0);
  /** Estados de México para el domicilio (mismo catálogo que la entidad de nacimiento, sin «extranjero»). */
  const estadosDomicilio = useMemo(
    () => catalogos.entidades.datos.filter((e) => e.clave !== 'NE'),
    [catalogos.entidades.datos]
  );
  const claveEstadoDomicilio = estadosDomicilio.find((e) => e.nombre === form.estado)?.clave;

  const ctx: ContextoValidacion = useMemo(
    () => ({
      rangos: catalogos.rangos.datos,
      colonias: cp.estado === 'encontrado' ? cp.colonias : [],
      municipios: cp.estado === 'manual' && municipios.estado === 'listo' ? municipios.lista : [],
    }),
    [catalogos.rangos.datos, cp.estado, cp.colonias, municipios.estado, municipios.lista]
  );

  const actualizar = useCallback((campo: CampoRegistro, valor: string) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setTocados((t) => (t.has(campo) ? t : new Set(t).add(campo)));
    setErroresServidor((e) => {
      if (!e[campo]) return e;
      const copia = { ...e };
      delete copia[campo];
      return copia;
    });
  }, []);

  const marcarTocado = (campo: CampoRegistro) =>
    setTocados((t) => (t.has(campo) ? t : new Set(t).add(campo)));

  // ───────────── CURP y RFC: se calculan solo con datos válidos y se invalidan si cambia un dato de origen ─────────────
  const firma = firmaDatosClave(form);
  const origenValido = datosClaveValidos(form, ctx);

  useEffect(() => {
    const id = ++solicitudClaves.current;
    setForm((f) => (f.curp || f.rfc ? { ...f, curp: '', rfc: '' } : f));
    if (!origenValido) {
      setClaves({ estado: 'pendiente', editadas: false });
      return;
    }
    setClaves({ estado: 'calculando', editadas: false });
    const temporizador = window.setTimeout(async () => {
      try {
        const r = await registroService.calcularClaves(aSolicitudClaves(form));
        if (id !== solicitudClaves.current) return;
        setForm((f) => ({ ...f, curp: r.curp, rfc: r.rfc }));
        setClaves({
          estado: 'calculada',
          curpCalculada: r.curp,
          rfcCalculado: r.rfc,
          advertencia: r.advertencia,
          editadas: false,
        });
      } catch (err) {
        if (id !== solicitudClaves.current) return;
        setClaves({
          estado: 'error',
          editadas: false,
          error: err instanceof Error ? err.message : 'No fue posible calcular la CURP y el RFC.',
        });
      }
    }, 450);
    return () => window.clearTimeout(temporizador);
    // form se lee dentro del temporizador; la firma ya resume los datos de origen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, origenValido, reintentoClaves]);

  // ───────────── Código postal: consulta automática a SEPOMEX al completar 5 dígitos ─────────────
  useEffect(() => {
    const codigo = form.codigoPostal;
    if (cpConsultado.current === codigo) return;
    cpConsultado.current = codigo;
    setForm((f) => ({ ...f, estado: '', municipio: '', ciudad: '', localidad: '', colonia: '' }));
    if (!/^\d{5}$/.test(codigo)) {
      setCp({ estado: 'inactivo', colonias: [] });
      return;
    }
    setCp({ estado: 'consultando', colonias: [] });
    registroService
      .consultarCodigoPostal(codigo)
      .then((r) => {
        if (cpConsultado.current !== codigo) return;
        const colonias = r.colonias.map((c) => c.nombre);
        setForm((f) => ({
          ...f,
          estado: r.estado,
          municipio: r.municipio,
          ciudad: r.ciudad || '',
          localidad: r.ciudad || '',
          colonia: colonias.length === 1 ? colonias[0] : '',
        }));
        setCp({ estado: 'encontrado', colonias, fuente: r.fuente });
      })
      .catch((err: unknown) => {
        if (cpConsultado.current !== codigo) return;
        const mensaje = err instanceof Error ? err.message : 'No fue posible consultar el código postal.';
        if (err instanceof ApiError && err.status === 404) {
          setCp({ estado: 'no_existe', colonias: [], mensaje });
        } else {
          setCp({ estado: 'manual', colonias: [], mensaje });
        }
      });
  }, [form.codigoPostal, reintentoCp]);

  // ───────────── Correo: en cuanto tiene formato válido se verifica que no esté registrado ─────────────
  const correoFormatoValido = validarCampo('correo', form, ctx) === undefined;
  const correoNormalizado = normalizarCorreo(form.correo);
  useEffect(() => {
    if (!correoFormatoValido) {
      setCorreoCheck({ estado: 'inactivo', correo: '' });
      return;
    }
    let vigente = true;
    setCorreoCheck({ estado: 'consultando', correo: correoNormalizado });
    const temporizador = window.setTimeout(() => {
      registroService
        .correoDisponible(correoNormalizado)
        .then((disponible) => {
          if (vigente) setCorreoCheck({ estado: disponible ? 'disponible' : 'registrado', correo: correoNormalizado });
        })
        .catch(() => {
          // Sin respuesta no se bloquea: el backend vuelve a validar el correo al registrar.
          if (vigente) setCorreoCheck({ estado: 'error', correo: correoNormalizado });
        });
    }, 400);
    return () => {
      vigente = false;
      window.clearTimeout(temporizador);
    };
  }, [correoNormalizado, correoFormatoValido, reintentoCorreo]);

  const correoRegistrado = correoCheck.estado === 'registrado' && correoCheck.correo === correoNormalizado;
  const verificandoCorreo = correoCheck.estado === 'consultando' && correoCheck.correo === correoNormalizado;

  // ───────────── Sin consulta de CP: al elegir el estado se cargan solo sus municipios ─────────────
  useEffect(() => {
    if (cp.estado !== 'manual' || !claveEstadoDomicilio) {
      setMunicipios({ estado: 'inactivo', lista: [] });
      return;
    }
    let vigente = true;
    setMunicipios({ estado: 'cargando', lista: [] });
    registroService
      .consultarMunicipios(claveEstadoDomicilio)
      .then((lista) => {
        if (vigente) setMunicipios({ estado: 'listo', lista: lista.map((m) => m.nombre) });
      })
      .catch((err: unknown) => {
        if (vigente) {
          setMunicipios({
            estado: 'error',
            lista: [],
            mensaje: err instanceof Error ? err.message : 'No fue posible cargar los municipios.',
          });
        }
      });
    return () => {
      vigente = false;
    };
  }, [cp.estado, claveEstadoDomicilio, reintentoMunicipios]);

  const cambiarEstadoDomicilio = (nombre: string) => {
    actualizar('estado', nombre);
    // Un municipio de otro estado nunca queda seleccionado
    setForm((f) => ({ ...f, municipio: '' }));
  };

  const reintentarCp = () => {
    cpConsultado.current = '';
    setReintentoCp((n) => n + 1);
  };

  // ───────────── Errores visibles por campo ─────────────
  const errorExtra = (campo: CampoRegistro): string | undefined => {
    if (campo === 'codigoPostal' && cp.estado === 'no_existe') return cp.mensaje;
    if (campo === 'correo' && correoRegistrado) return MENSAJE_CORREO_REGISTRADO;
    if (campo === 'curp' && claves.estado === 'error') return claves.error;
    if (claves.editadas && claves.curpCalculada && campo === 'curp' && form.curp.length === 18
      && form.curp.slice(0, 16) !== claves.curpCalculada.slice(0, 16)) {
      return 'Solo puedes modificar las posiciones 17 y 18 (homoclave y dígito asignados por RENAPO).';
    }
    if (claves.editadas && claves.rfcCalculado && campo === 'rfc' && form.rfc.length === 13
      && form.rfc.slice(0, 10) !== claves.rfcCalculado.slice(0, 10)) {
      return 'Solo puedes modificar la homoclave del RFC (últimos 3 caracteres).';
    }
    return undefined;
  };

  const errorDe = (campo: CampoRegistro): string | undefined => {
    if (erroresServidor[campo]) return erroresServidor[campo];
    // El correo duplicado se marca en cuanto se detecta, aunque el campo aún no pierda el foco
    if (campo === 'correo' && correoRegistrado) return MENSAJE_CORREO_REGISTRADO;
    const visible = tocados.has(campo) || etapasIntentadas.has(etapaDeCampo(campo));
    if (!visible) return undefined;
    return errorExtra(campo) ?? validarCampo(campo, form, ctx);
  };

  const erroresEtapa = (num: number): ErroresRegistro => {
    const errores = validarEtapa(num, form, ctx);
    for (const campo of CAMPOS_POR_ETAPA[num] ?? []) {
      const extra = errorExtra(campo);
      if (extra && !errores[campo]) errores[campo] = extra;
    }
    return errores;
  };

  const consultaEnCurso = (num: number) =>
    (num === 1 && (claves.estado === 'calculando' || verificandoCorreo)) || (num === 2 && cp.estado === 'consultando');
  const consultasIndispensablesEnCurso = claves.estado === 'calculando' || cp.estado === 'consultando' || verificandoCorreo;

  const enfocarPrimerError = (errores: ErroresRegistro) => {
    const primero = Object.keys(errores)[0];
    if (primero) {
      window.setTimeout(() => document.getElementById(primero)?.focus(), 0);
    }
  };

  const continuar = () => {
    setEtapasIntentadas((s) => new Set(s).add(etapa));
    if (consultaEnCurso(etapa)) return;
    const errores = erroresEtapa(etapa);
    if (etapa === 1 && claves.estado !== 'calculada' && !errores.curp) {
      errores.curp = 'La CURP y el RFC deben calcularse antes de continuar.';
    }
    if (Object.keys(errores).length > 0) {
      enfocarPrimerError(errores);
      return;
    }
    setEtapa((e) => Math.min(e + 1, 5));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const regresar = () => {
    setEtapa((e) => Math.max(e - 1, 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const profesionSeleccionada = catalogos.profesiones.datos.find((p) => p.clave === form.profesionClave);
  const rangoSeleccionado = catalogos.rangos.datos.find((r) => r.clave === form.rangoSalarialClave);
  const entidadSeleccionada = catalogos.entidades.datos.find((e) => e.clave === form.entidadNacimiento);

  const enviar = async () => {
    if (enviando || consultasIndispensablesEnCurso) return;
    setErrorGeneral(null);
    for (const num of [1, 2, 3, 4]) {
      const errores = erroresEtapa(num);
      if (Object.keys(errores).length > 0 || (num === 1 && claves.estado !== 'calculada')) {
        setEtapasIntentadas(new Set([1, 2, 3, 4]));
        setEtapa(num);
        setErrorGeneral('Hay datos pendientes de corregir. Revisa los campos marcados en rojo.');
        enfocarPrimerError(errores);
        return;
      }
    }
    setEnviando(true);
    try {
      const r = await registroService.registrar(
        construirSolicitudRegistro(form, profesionSeleccionada?.nombre ?? '')
      );
      setResultado(r);
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'No fue posible completar el registro.';
      const errores = erroresDesdeBackend(mensaje);
      setErroresServidor(errores);
      const campos = Object.keys(errores) as CampoRegistro[];
      if (campos.length > 0) {
        setEtapa(etapaDeCampo(campos[0]));
        setErrorGeneral(
          mensaje.startsWith('Datos no validos')
            ? 'El servidor rechazó algunos datos. Revisa los campos marcados en rojo.'
            : mensaje
        );
        enfocarPrimerError(errores);
      } else {
        setErrorGeneral(mensaje);
      }
    } finally {
      setEnviando(false);
    }
  };

  const claseInput = (campo: CampoRegistro, base = 'form-input') => `${base}${errorDe(campo) ? ' input-error' : ''}`;
  const aria = (campo: CampoRegistro) => ({
    id: campo,
    name: campo,
    'aria-invalid': Boolean(errorDe(campo)),
    'aria-describedby': errorDe(campo) ? `${campo}-error` : undefined,
    onBlur: () => marcarTocado(campo),
  });

  const textoInput = (campo: CampoRegistro, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input
      type="text"
      className={claseInput(campo)}
      value={form[campo]}
      onChange={(e) => actualizar(campo, e.target.value)}
      {...aria(campo)}
      {...extra}
    />
  );

  // ───────────── Pantalla de éxito ─────────────
  if (resultado) {
    return (
      <div style={{ minHeight: '100vh', padding: '40px 16px', backgroundColor: 'var(--gp-bg)' }}>
        <div className="gp-card" style={{ maxWidth: 640, margin: '0 auto', padding: 32, textAlign: 'center' }}>
          <CheckCircle2 size={52} color="var(--gp-success)" style={{ margin: '0 auto 12px' }} />
          <h1 style={{ fontSize: 23, fontWeight: 800, marginBottom: 8 }}>¡Registro completado!</h1>
          <p style={{ color: 'var(--gp-text-secondary)', marginBottom: 20 }}>{resultado.mensaje}</p>
          <div className="resumen-seccion" style={{ textAlign: 'left' }}>
            <dl>
              <dt>Usuario</dt>
              <dd>{resultado.username}</dd>
              <dt>Correo para iniciar sesión</dt>
              <dd>{form.correo.trim().toLowerCase()}</dd>
              <dt>Número de cuenta</dt>
              <dd>{resultado.numeroCuenta ?? '—'}</dd>
              <dt>Saldo inicial</dt>
              <dd>{formatCurrency(resultado.saldoInicial ?? null, resultado.moneda || 'MXN')}</dd>
              <dt>CURP</dt>
              <dd>{resultado.curp}</dd>
              <dt>RFC</dt>
              <dd>{resultado.rfc}</dd>
            </dl>
          </div>
          {!resultado.clavesValidadasOficialmente && (
            <div className="alert alert-warning" style={{ textAlign: 'left' }}>
              <ShieldAlert size={18} style={{ flexShrink: 0 }} />
              <div>
                La CURP y el RFC registrados fueron calculados por algoritmo y no han sido validados por RENAPO ni por el SAT.
              </div>
            </div>
          )}
          <button type="button" className="btn btn-primary" style={{ width: '100%', padding: 12 }} onClick={() => navigate('/login')}>
            Iniciar sesión
          </button>
        </div>
      </div>
    );
  }

  const progreso = ((etapa - 1) / (ETAPAS_REGISTRO.length - 1)) * 100;

  return (
    <div style={{ minHeight: '100vh', padding: '32px 16px', backgroundColor: 'var(--gp-bg)' }}>
      <div className="gp-card" style={{ maxWidth: 820, margin: '0 auto', padding: '28px clamp(16px, 4vw, 32px)' }}>
        <h1 style={{ fontSize: 23, fontWeight: 800, marginBottom: 4 }}>Registro de cliente GESTO PAGO</h1>
        <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginBottom: 18 }}>
          Completa las 5 etapas. Al confirmar se crean tu cliente, domicilio, información laboral, cuenta con saldo
          inicial y usuario en un solo paso.
        </p>

        <div className="stepper" aria-label="Etapas del registro">
          {ETAPAS_REGISTRO.map((s) => (
            <div
              key={s.num}
              className={`step-item ${etapa === s.num ? 'active' : ''} ${etapa > s.num ? 'completed' : ''}`}
              aria-current={etapa === s.num ? 'step' : undefined}
            >
              <div className="step-circle">{etapa > s.num ? '✓' : s.num}</div>
              <span className="step-label">{s.titulo}</span>
            </div>
          ))}
        </div>
        <div
          className="registro-progress"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={5}
          aria-valuenow={etapa}
          aria-label={`Etapa ${etapa} de 5`}
        >
          <span style={{ width: `${progreso}%` }} />
        </div>

        {errorGeneral && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <div>{errorGeneral}</div>
          </div>
        )}

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (etapa < 5) continuar();
            else void enviar();
          }}
        >
          {/* ───────────── ETAPA 1: DATOS PERSONALES, CURP Y RFC ───────────── */}
          {etapa === 1 && (
            <section aria-labelledby="titulo-etapa-1">
              <h2 id="titulo-etapa-1" style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
                1. Datos personales
              </h2>
              <div className="grid-2">
                <Campo id="nombre" label="Nombre" error={errorDe('nombre')} hint="3 a 62 letras">
                  {textoInput('nombre', { autoComplete: 'given-name', maxLength: 62 })}
                </Campo>
                <Campo id="segundoNombre" label="Segundo nombre" obligatorio={false} error={errorDe('segundoNombre')} hint="Opcional">
                  {textoInput('segundoNombre', { maxLength: 62 })}
                </Campo>
                <Campo id="apellidoPaterno" label="Primer apellido" error={errorDe('apellidoPaterno')}>
                  {textoInput('apellidoPaterno', { autoComplete: 'family-name', maxLength: 62 })}
                </Campo>
                <Campo id="apellidoMaterno" label="Segundo apellido" error={errorDe('apellidoMaterno')}>
                  {textoInput('apellidoMaterno', { maxLength: 62 })}
                </Campo>
              </div>
              <div className="grid-3">
                <Campo id="fechaNacimiento" label="Fecha de nacimiento" error={errorDe('fechaNacimiento')}>
                  <input
                    type="date"
                    className={claseInput('fechaNacimiento')}
                    value={form.fechaNacimiento}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => actualizar('fechaNacimiento', e.target.value)}
                    {...aria('fechaNacimiento')}
                  />
                </Campo>
                <Campo id="sexo" label="Sexo" error={errorDe('sexo')}>
                  <select
                    className={claseInput('sexo', 'form-select')}
                    value={form.sexo}
                    onChange={(e) => actualizar('sexo', e.target.value)}
                    {...aria('sexo')}
                  >
                    <option value="">Selecciona...</option>
                    <option value="F">Mujer</option>
                    <option value="M">Hombre</option>
                    <option value="X">No binario (X)</option>
                  </select>
                </Campo>
                <Campo
                  id="entidadNacimiento"
                  label="Entidad de nacimiento"
                  error={errorDe('entidadNacimiento')}
                  hint={<EstadoCatalogoAviso catalogo={catalogos.entidades} nombre="entidades" />}
                >
                  <select
                    className={claseInput('entidadNacimiento', 'form-select')}
                    value={form.entidadNacimiento}
                    disabled={catalogos.entidades.estado !== 'success'}
                    onChange={(e) => actualizar('entidadNacimiento', e.target.value)}
                    {...aria('entidadNacimiento')}
                  >
                    <option value="">Selecciona...</option>
                    {catalogos.entidades.datos.map((e) => (
                      <option key={e.clave} value={e.clave}>
                        {e.nombre}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
              <div className="grid-3">
                <Campo
                  id="estadoCivil"
                  label="Estado civil"
                  error={errorDe('estadoCivil')}
                  hint={<EstadoCatalogoAviso catalogo={catalogos.estadosCiviles} nombre="estados civiles" />}
                >
                  <select
                    className={claseInput('estadoCivil', 'form-select')}
                    value={form.estadoCivil}
                    disabled={catalogos.estadosCiviles.estado !== 'success'}
                    onChange={(e) => actualizar('estadoCivil', e.target.value)}
                    {...aria('estadoCivil')}
                  >
                    <option value="">Selecciona...</option>
                    {catalogos.estadosCiviles.datos.map((e) => (
                      <option key={e.id} value={e.descripcion}>
                        {e.descripcion}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo
                  id="correo"
                  label="Correo electrónico"
                  error={errorDe('correo')}
                  hint={
                    verificandoCorreo
                      ? 'Verificando si el correo ya está registrado...'
                      : correoCheck.estado === 'disponible' && correoCheck.correo === correoNormalizado
                        ? 'Correo disponible. Con él iniciarás sesión'
                        : correoCheck.estado === 'error' && correoCheck.correo === correoNormalizado
                          ? 'No se pudo verificar el correo ahora; se validará al registrar.'
                          : 'Con él iniciarás sesión'
                  }
                >
                  <div className="input-with-status">
                    {textoInput('correo', { type: 'email', autoComplete: 'email', maxLength: 100 })}
                    {verificandoCorreo && (
                      <span className="input-status" aria-label="Verificando correo">
                        <Spinner />
                      </span>
                    )}
                    {correoCheck.estado === 'disponible' && correoCheck.correo === correoNormalizado && (
                      <span className="input-status" aria-label="Correo disponible">
                        <CheckCircle2 size={16} color="var(--gp-success)" />
                      </span>
                    )}
                  </div>
                  {correoCheck.estado === 'error' && correoCheck.correo === correoNormalizado && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '4px 10px', fontSize: 12, marginTop: 6 }}
                      onClick={() => setReintentoCorreo((n) => n + 1)}
                    >
                      <RefreshCw size={12} /> Verificar de nuevo
                    </button>
                  )}
                </Campo>
                <Campo id="telefonoMovil" label="Teléfono móvil" error={errorDe('telefonoMovil')} hint="10 dígitos">
                  {textoInput('telefonoMovil', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel-national' })}
                </Campo>
              </div>

              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '6px 0 10px', color: 'var(--gp-navy)' }}>CURP y RFC</h3>
              {claves.estado === 'pendiente' && (
                <p className="form-hint" style={{ marginBottom: 12 }}>
                  Se calcularán automáticamente cuando nombre, apellidos, fecha de nacimiento, sexo y entidad de nacimiento
                  sean válidos.
                </p>
              )}
              {claves.estado === 'calculando' && (
                <p className="form-hint" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                  <Spinner /> Calculando CURP y RFC...
                </p>
              )}
              {claves.estado === 'error' && (
                <div className="alert alert-error">
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    {claves.error}
                    <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setReintentoClaves((n) => n + 1)}>
                      <RefreshCw size={12} /> Reintentar
                    </button>
                  </div>
                </div>
              )}
              <div className="grid-2">
                <Campo id="curp" label="CURP" error={errorDe('curp')}>
                  {textoInput('curp', {
                    readOnly: !claves.editadas,
                    maxLength: 18,
                    style: { textTransform: 'uppercase', fontFamily: 'monospace', letterSpacing: 1 },
                    onChange: (e) => actualizar('curp', e.target.value.toUpperCase()),
                  })}
                </Campo>
                <Campo id="rfc" label="RFC" error={errorDe('rfc')}>
                  {textoInput('rfc', {
                    readOnly: !claves.editadas,
                    maxLength: 13,
                    style: { textTransform: 'uppercase', fontFamily: 'monospace', letterSpacing: 1 },
                    onChange: (e) => actualizar('rfc', e.target.value.toUpperCase()),
                  })}
                </Campo>
              </div>
              {claves.estado === 'calculada' && (
                <div className="alert alert-warning">
                  <ShieldAlert size={18} style={{ flexShrink: 0 }} />
                  <div>
                    <span className="badge badge-warning" style={{ marginRight: 8 }}>
                      {claves.editadas ? 'MODIFICADA POR EL USUARIO · NO VALIDADA' : 'CALCULADA POR ALGORITMO · NO OFICIAL'}
                    </span>
                    {claves.advertencia} No existe una conexión con un servicio oficial de RENAPO o del SAT, por lo que
                    estas claves nunca se presentan como validadas.
                    {!claves.editadas && (
                      <div style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => setClaves((c) => ({ ...c, editadas: true }))}
                        >
                          <Pencil size={12} /> Mi homoclave oficial es distinta
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ───────────── ETAPA 2: DOMICILIO ───────────── */}
          {etapa === 2 && (
            <section aria-labelledby="titulo-etapa-2">
              <h2 id="titulo-etapa-2" style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
                2. Domicilio
              </h2>
              <div className="grid-3">
                <Campo
                  id="codigoPostal"
                  label="Código postal"
                  error={errorDe('codigoPostal')}
                  hint={cp.estado === 'encontrado' ? `Fuente: ${cp.fuente}` : '5 dígitos; se consulta automáticamente'}
                >
                  <div className="input-with-status">
                    {textoInput('codigoPostal', {
                      inputMode: 'numeric',
                      maxLength: 5,
                      autoComplete: 'postal-code',
                      onChange: (e) => actualizar('codigoPostal', e.target.value.replace(/\D/g, '').slice(0, 5)),
                    })}
                    {cp.estado === 'consultando' && (
                      <span className="input-status" aria-label="Consultando código postal">
                        <Spinner />
                      </span>
                    )}
                  </div>
                </Campo>
                <Campo id="estado" label="Estado" error={errorDe('estado')}>
                  {cp.estado === 'manual' && estadosDomicilio.length > 0 ? (
                    <select
                      className={claseInput('estado', 'form-select')}
                      value={form.estado}
                      onChange={(e) => cambiarEstadoDomicilio(e.target.value)}
                      {...aria('estado')}
                    >
                      <option value="">Selecciona el estado...</option>
                      {estadosDomicilio.map((e) => (
                        <option key={e.clave} value={e.nombre}>
                          {e.nombre}
                        </option>
                      ))}
                    </select>
                  ) : (
                    textoInput('estado', { readOnly: cp.estado !== 'manual' })
                  )}
                </Campo>
                <Campo
                  id="municipio"
                  label="Municipio o alcaldía"
                  error={errorDe('municipio')}
                  hint={
                    cp.estado !== 'manual'
                      ? undefined
                      : municipios.estado === 'cargando'
                        ? 'Cargando municipios...'
                        : !form.estado
                          ? 'Primero selecciona el estado'
                          : municipios.estado === 'error'
                            ? `${municipios.mensaje} Escribe el municipio.`
                            : undefined
                  }
                >
                  {cp.estado === 'manual' && municipios.estado !== 'error' ? (
                    <select
                      className={claseInput('municipio', 'form-select')}
                      value={form.municipio}
                      onChange={(e) => actualizar('municipio', e.target.value)}
                      disabled={municipios.estado !== 'listo'}
                      {...aria('municipio')}
                    >
                      <option value="">
                        {municipios.estado === 'cargando' ? 'Cargando municipios...' : 'Selecciona el municipio...'}
                      </option>
                      {municipios.lista.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  ) : (
                    textoInput('municipio', { readOnly: cp.estado !== 'manual' })
                  )}
                  {cp.estado === 'manual' && municipios.estado === 'error' && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ padding: '4px 10px', fontSize: 12, marginTop: 6 }}
                      onClick={() => setReintentoMunicipios((n) => n + 1)}
                    >
                      <RefreshCw size={12} /> Reintentar municipios
                    </button>
                  )}
                </Campo>
              </div>
              {cp.estado === 'consultando' && (
                <p className="form-hint" style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                  <Spinner /> Consultando el catálogo de códigos postales de SEPOMEX...
                </p>
              )}
              {cp.estado === 'manual' && (
                <div className="alert alert-warning">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    No fue posible consultar el código postal: {cp.mensaje}
                    {/seleccione el estado/i.test(cp.mensaje ?? '')
                      ? ''
                      : ' Conserva tu código postal y selecciona el estado y el municipio de la lista.'}
                    <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={reintentarCp}>
                      <RefreshCw size={12} /> Reintentar consulta
                    </button>
                  </div>
                </div>
              )}
              <div className="grid-3">
                <Campo id="colonia" label="Colonia" error={errorDe('colonia')}
                  hint={cp.estado === 'encontrado' && cp.colonias.length > 1 ? `${cp.colonias.length} colonias para este CP` : undefined}>
                  {cp.estado === 'encontrado' && cp.colonias.length > 1 ? (
                    <select
                      className={claseInput('colonia', 'form-select')}
                      value={form.colonia}
                      onChange={(e) => actualizar('colonia', e.target.value)}
                      {...aria('colonia')}
                    >
                      <option value="">Selecciona tu colonia...</option>
                      {cp.colonias.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  ) : (
                    textoInput('colonia', { readOnly: cp.estado !== 'manual' })
                  )}
                </Campo>
                <Campo id="ciudad" label="Ciudad" obligatorio={false} error={errorDe('ciudad')}>
                  {textoInput('ciudad', { readOnly: cp.estado !== 'manual' })}
                </Campo>
                <Campo id="localidad" label="Localidad" obligatorio={false} error={errorDe('localidad')}
                  hint="SEPOMEX no publica localidad; se propone la ciudad y puedes ajustarla">
                  {textoInput('localidad', { maxLength: 255 })}
                </Campo>
              </div>
              <div className="grid-3">
                <Campo id="calle" label="Calle" error={errorDe('calle')}>
                  {textoInput('calle', { autoComplete: 'address-line1', maxLength: 255 })}
                </Campo>
                <Campo id="numeroExterior" label="Número exterior" error={errorDe('numeroExterior')}>
                  {textoInput('numeroExterior', { maxLength: 20 })}
                </Campo>
                <Campo id="numeroInterior" label="Número interior" obligatorio={false} error={errorDe('numeroInterior')} hint="Opcional">
                  {textoInput('numeroInterior', { maxLength: 20 })}
                </Campo>
              </div>
            </section>
          )}

          {/* ───────────── ETAPA 3: INFORMACIÓN LABORAL Y FINANCIERA ───────────── */}
          {etapa === 3 && (
            <section aria-labelledby="titulo-etapa-3">
              <h2 id="titulo-etapa-3" style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
                3. Información laboral y financiera
              </h2>
              <Campo
                id="profesionClave"
                label="Profesión u ocupación"
                error={errorDe('profesionClave')}
                hint={
                  catalogos.profesiones.estado === 'success' ? (
                    'Catálogo INEGI · Sistema Nacional de Clasificación de Ocupaciones (SINCO) 2019'
                  ) : (
                    <EstadoCatalogoAviso catalogo={catalogos.profesiones} nombre="profesiones" />
                  )
                }
              >
                <select
                  className={claseInput('profesionClave', 'form-select')}
                  value={form.profesionClave}
                  disabled={catalogos.profesiones.estado !== 'success'}
                  onChange={(e) => actualizar('profesionClave', e.target.value)}
                  {...aria('profesionClave')}
                >
                  <option value="">{catalogos.profesiones.estado === 'loading' ? 'Cargando...' : 'Selecciona...'}</option>
                  {Array.from(new Set(catalogos.profesiones.datos.map((p) => p.divisionNombre))).map((division) => (
                    <optgroup key={division} label={division}>
                      {catalogos.profesiones.datos
                        .filter((p) => p.divisionNombre === division)
                        .map((p) => (
                          <option key={p.clave} value={p.clave}>
                            {p.nombre}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </Campo>
              <div className="grid-3">
                <Campo id="empresa" label="Empresa o lugar de trabajo" error={errorDe('empresa')}>
                  {textoInput('empresa', { maxLength: 100, autoComplete: 'organization' })}
                </Campo>
                <Campo
                  id="rangoSalarialClave"
                  label="Rango salarial mensual"
                  error={errorDe('rangoSalarialClave')}
                  hint={<EstadoCatalogoAviso catalogo={catalogos.rangos} nombre="rangos salariales" />}
                >
                  <select
                    className={claseInput('rangoSalarialClave', 'form-select')}
                    value={form.rangoSalarialClave}
                    disabled={catalogos.rangos.estado !== 'success'}
                    onChange={(e) => actualizar('rangoSalarialClave', e.target.value)}
                    {...aria('rangoSalarialClave')}
                  >
                    <option value="">Selecciona...</option>
                    {catalogos.rangos.datos.map((r) => (
                      <option key={r.clave} value={r.clave}>
                        {r.descripcion}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo id="ingresoMensual" label="Ingreso mensual (MXN)" error={errorDe('ingresoMensual')} hint="Debe estar dentro del rango elegido">
                  {textoInput('ingresoMensual', {
                    inputMode: 'decimal',
                    onChange: (e) => actualizar('ingresoMensual', e.target.value.replace(/[^\d.]/g, '')),
                  })}
                </Campo>
              </div>
            </section>
          )}

          {/* ───────────── ETAPA 4: CREDENCIALES ───────────── */}
          {etapa === 4 && (
            <section aria-labelledby="titulo-etapa-4">
              <h2 id="titulo-etapa-4" style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
                4. Credenciales de acceso
              </h2>
              <Campo id="username" label="Nombre de usuario" error={errorDe('username')} hint="4 a 50 caracteres, sin espacios">
                {textoInput('username', { maxLength: 50, autoComplete: 'username' })}
              </Campo>
              <div className="grid-2">
                <Campo
                  id="password"
                  label="Contraseña"
                  error={errorDe('password')}
                  hint="Mínimo 8 caracteres (recomendado 12+), con mayúscula, minúscula, número y carácter especial"
                >
                  <InputContrasena
                    className={claseInput('password')}
                    value={form.password}
                    onChange={(e) => actualizar('password', e.target.value)}
                    {...aria('password')}
                    aria-describedby={[errorDe('password') ? 'password-error' : '', 'fortaleza-contrasena'].filter(Boolean).join(' ')}
                    maxLength={100}
                    autoComplete="new-password"
                  />
                  <IndicadorFortaleza password={form.password} datosPersonales={datosPersonalesContrasena(form)} />
                </Campo>
                <Campo id="confirmacionPassword" label="Confirmar contraseña" error={errorDe('confirmacionPassword')}>
                  <InputContrasena
                    className={claseInput('confirmacionPassword')}
                    value={form.confirmacionPassword}
                    onChange={(e) => actualizar('confirmacionPassword', e.target.value)}
                    {...aria('confirmacionPassword')}
                    maxLength={100}
                    autoComplete="new-password"
                  />
                </Campo>
              </div>
            </section>
          )}

          {/* ───────────── ETAPA 5: RESUMEN Y CONFIRMACIÓN ───────────── */}
          {etapa === 5 && (
            <section aria-labelledby="titulo-etapa-5">
              <h2 id="titulo-etapa-5" style={{ fontSize: 16, fontWeight: 700, marginBottom: 12, color: 'var(--gp-navy)' }}>
                5. Revisa y confirma tus datos
              </h2>
              {[
                {
                  num: 1,
                  titulo: 'Datos personales',
                  filas: [
                    ['Nombre completo', [form.nombre, form.segundoNombre, form.apellidoPaterno, form.apellidoMaterno].filter(Boolean).join(' ')],
                    ['Fecha de nacimiento', form.fechaNacimiento],
                    ['Sexo', form.sexo === 'F' ? 'Mujer' : form.sexo === 'M' ? 'Hombre' : 'No binario (X)'],
                    ['Entidad de nacimiento', entidadSeleccionada?.nombre ?? form.entidadNacimiento],
                    ['Estado civil', form.estadoCivil],
                    ['Correo', form.correo],
                    ['Teléfono móvil', form.telefonoMovil],
                    ['CURP', `${form.curp} (${claves.editadas ? 'modificada, no validada' : 'calculada, no oficial'})`],
                    ['RFC', `${form.rfc} (${claves.editadas ? 'modificado, no validado' : 'calculado, no oficial'})`],
                  ],
                },
                {
                  num: 2,
                  titulo: 'Domicilio',
                  filas: [
                    ['Calle y número', `${form.calle} ${form.numeroExterior}${form.numeroInterior ? ` int. ${form.numeroInterior}` : ''}`],
                    ['Colonia', form.colonia],
                    ['Código postal', form.codigoPostal],
                    ['Municipio / Estado', `${form.municipio}, ${form.estado}`],
                    ['Ciudad / Localidad', [form.ciudad, form.localidad].filter(Boolean).join(' / ') || '—'],
                  ],
                },
                {
                  num: 3,
                  titulo: 'Información laboral y financiera',
                  filas: [
                    ['Profesión', profesionSeleccionada?.nombre ?? '—'],
                    ['Empresa', form.empresa],
                    ['Rango salarial', rangoSeleccionado?.descripcion ?? '—'],
                    ['Ingreso mensual', formatCurrency(Number(form.ingresoMensual) || 0)],
                  ],
                },
                { num: 4, titulo: 'Credenciales', filas: [['Usuario', form.username], ['Contraseña', '••••••••']] },
              ].map((seccion) => (
                <div key={seccion.num} className="resumen-seccion">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <strong>{seccion.titulo}</strong>
                    <button type="button" className="btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => setEtapa(seccion.num)}>
                      <Pencil size={12} /> Editar
                    </button>
                  </div>
                  <dl>
                    {seccion.filas.map(([k, v]) => (
                      <React.Fragment key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                </div>
              ))}
              <p className="form-hint" style={{ marginBottom: 12 }}>
                Al confirmar se creará tu cuenta bancaria con el saldo inicial vigente y podrás iniciar sesión con tu correo.
              </p>
            </section>
          )}

          <div className="registro-acciones">
            {etapa > 1 ? (
              <button type="button" className="btn btn-outline" onClick={regresar} disabled={enviando}>
                <ArrowLeft size={16} /> Regresar
              </button>
            ) : (
              <span />
            )}
            {etapa < 5 ? (
              <button type="submit" className="btn btn-primary" disabled={consultaEnCurso(etapa)}>
                {consultaEnCurso(etapa) ? <Spinner /> : null}
                <span>{consultaEnCurso(etapa) ? 'Esperando consulta...' : 'Continuar'}</span>
                {!consultaEnCurso(etapa) && <ArrowRight size={16} />}
              </button>
            ) : (
              <button type="submit" className="btn btn-primary" disabled={enviando || consultasIndispensablesEnCurso}>
                {enviando ? <Spinner /> : <UserPlus size={16} />}
                <span>{enviando ? 'Registrando...' : 'Confirmar registro'}</span>
              </button>
            )}
          </div>
        </form>

        <p style={{ marginTop: 22, textAlign: 'center', fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
          ¿Ya tienes una cuenta? <Link to="/login">Inicia sesión</Link>
        </p>
      </div>
    </div>
  );
};
