import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Info,
  Search,
  HelpCircle,
  KeyRound,
  Lock,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalogo } from '../hooks/useCatalogo';
import { pagoService } from '../services/pagoService';
import {
  PagoServicioResponse,
  ProductoDto,
  Solicitud2FAResponseData,
} from '../interfaces/api.types';
import {
  formatCurrency,
  getCategoryLabel,
  getReferenceRequirement,
  mensajeCorreoNoRealizada,
} from '../utils/formatters';
import { analizarTelefono, LONGITUD_TELEFONO, validatePaymentInput } from '../utils/validators';
import { ComprobantePagoNoValido } from '../components/ComprobantePagoNoValido';
import { agruparPorCompania, claveCompania, filtrarCompanias } from '../utils/companias';
import { descargarTicketPdf, ticketPagoAplicado } from '../utils/ticketPdf';
import { ProviderAvatar } from '../components/ProviderAvatar';
import { StatusBadge } from '../components/StatusBadge';

type PaymentStep = 1 | 2 | 3 | 4 | 5;

export const PagoPage: React.FC = () => {
  const { user, cuentas, cuentaActiva, selectCuenta, refreshCuentas } = useAuth();
  const { productos, status: catalogoStatus } = useCatalogo();
  const location = useLocation();
  const navigate = useNavigate();

  const preselected = (location.state as { selectedProduct?: ProductoDto } | null)?.selectedProduct;

  const [step, setStep] = useState<PaymentStep>(preselected ? 2 : 1);
  const [selectedProduct, setSelectedProduct] = useState<ProductoDto | null>(preselected || null);
  const [numCuenta, setNumCuenta] = useState<string>(cuentaActiva?.numeroCuenta || '');
  const [referenciaInput, setReferenciaInput] = useState<string>('');
  /** Aviso inmediato cuando se intentó escribir algo que no es un dígito en un teléfono. */
  const [avisoReferencia, setAvisoReferencia] = useState<string | null>(null);
  const [montoInput, setMontoInput] = useState<string>(
    preselected && preselected.precio > 0 ? String(preselected.precio) : ''
  );

  // Datos validados en Etapa 3 (/api/v1/gestopago/pagos/solicitar-2fa)
  const [verificando, setVerificando] = useState(false);
  const [verificacionError, setVerificacionError] = useState<string | null>(null);
  const [otpMetadata, setOtpMetadata] = useState<Solicitud2FAResponseData | null>(null);
  const [validatedParams, setValidatedParams] = useState<{
    telefono?: string;
    referencia?: string;
    monto: number;
  } | null>(null);

  // Código de Verificación en Dos Pasos (2FA - 6 dígitos)
  const [codigo2FA, setCodigo2FA] = useState('');
  const [otpStepError, setOtpStepError] = useState<string | null>(null);

  // Datos Etapa 4 y 5 (/api/v1/gestopago/pagos)
  const [procesandoPago, setProcesandoPago] = useState(false);
  const [pagoError, setPagoError] = useState<string | null>(null);
  const [resultadoPago, setResultadoPago] = useState<PagoServicioResponse | null>(null);
  const [conciliando, setConciliando] = useState(false);

  const paymentInFlightRef = useRef(false);

  // Etapa 1: primero la compañía, después el paquete o recarga
  const [companiaSel, setCompaniaSel] = useState<string | null>(
    preselected ? claveCompania(preselected.servicio) : null
  );
  const [busquedaCompania, setBusquedaCompania] = useState('');
  const [categoriaSel, setCategoriaSel] = useState('ALL');
  const companias = useMemo(() => agruparPorCompania(productos), [productos]);
  const categoriasCompania = useMemo(
    () => Array.from(new Set(companias.map((c) => c.categoria))),
    [companias]
  );
  const companiasVisibles = useMemo(
    () => filtrarCompanias(companias, busquedaCompania, categoriaSel),
    [companias, busquedaCompania, categoriaSel]
  );
  const companiaActual = companias.find((c) => c.clave === companiaSel) ?? null;

  useEffect(() => {
    if (!numCuenta && cuentaActiva?.numeroCuenta) {
      setNumCuenta(cuentaActiva.numeroCuenta);
    }
  }, [cuentaActiva, numCuenta]);

  const handleChooseProduct = (prod: ProductoDto) => {
    setSelectedProduct(prod);
    setMontoInput(prod.precio > 0 ? String(prod.precio) : '');
    setVerificacionError(null);
    setOtpMetadata(null);
    setValidatedParams(null);
    setCodigo2FA('');
    setOtpStepError(null);
    setStep(2);
  };

  // Etapa 2 -> Etapa 3: Validar formato y solicitar código de verificación en 2 pasos (POST /api/v1/gestopago/pagos/solicitar-2fa)
  const solicitarCodigoVerificacion2FA = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedProduct) return;

    setVerificacionError(null);
    setOtpStepError(null);

    const localCheck = validatePaymentInput(
      selectedProduct,
      referenciaInput,
      montoInput,
      numCuenta
    );

    if (!localCheck.valid || !localCheck.montoNumero) {
      setVerificacionError(localCheck.error || 'Verifique los datos ingresados.');
      return;
    }

    setStep(3);
    setVerificando(true);
    setOtpMetadata(null);

    try {
      const response = await pagoService.verificarYEnviar2FA({
        numCuenta,
        idServicio: selectedProduct.idServicio,
        idProducto: selectedProduct.idProducto,
        monto: localCheck.montoNumero,
        telefono: localCheck.telefono,
        referencia: localCheck.referencia,
      });

      if (response.codigo !== 0 || !response.data) {
        setVerificacionError(
          response.mensaje || 'La referencia o cuenta no pudo ser validada por el servidor.'
        );
        return;
      }

      setValidatedParams({
        telefono: localCheck.telefono,
        referencia: localCheck.referencia,
        monto: localCheck.montoNumero,
      });
      setOtpMetadata(response.data);
    } catch (err) {
      setVerificacionError(
        err instanceof Error
          ? err.message
          : 'No se pudo verificar la referencia y enviar el código 2FA.'
      );
    } finally {
      setVerificando(false);
    }
  };

  // Avanzar de Etapa 3 a Etapa 4 verificando que el usuario haya ingresado los 6 dígitos del código 2FA
  const handleValidarInput2FAYContinuar = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpStepError(null);
    const cleanOtp = codigo2FA.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpStepError(
        'Por favor ingresa los 6 dígitos numéricos del código de comprobación (2FA) enviado a tu correo.'
      );
      return;
    }
    setPagoError(null);
    setStep(4);
  };

  // Etapa 4 -> Etapa 5: Confirmar pago explícito enviando el código 2FA a POST /api/v1/gestopago/pagos
  const handleConfirmarPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentInFlightRef.current || procesandoPago) return;
    if (!selectedProduct || !validatedParams || !user) return;

    const cleanOtp = codigo2FA.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setPagoError(
        'El código de verificación en dos pasos (2FA) debe contener exactamente 6 dígitos numéricos.'
      );
      return;
    }

    paymentInFlightRef.current = true;
    setProcesandoPago(true);
    setPagoError(null);

    try {
      const { response } = await pagoService.procesarPago({
        numCuenta,
        idServicio: selectedProduct.idServicio,
        idProducto: selectedProduct.idProducto,
        monto: validatedParams.monto,
        telefono: validatedParams.telefono,
        referencia: validatedParams.referencia,
        codigo2FA: cleanOtp,
      });

      const txData: PagoServicioResponse = response.data || {
        estado:
          response.codigo === 0
            ? 'APLICADO'
            : response.codigo === 82
            ? 'PENDIENTE_CONFIRMACION'
            : 'RECHAZADO',
        upc: '',
        idServicio: selectedProduct.idServicio,
        idProducto: selectedProduct.idProducto,
        monto: validatedParams.monto,
        mensaje: response.mensaje,
      };

      setResultadoPago(txData);

      if (txData.upc) {
        pagoService.guardarTransaccionRealUsuario({
          upc: txData.upc,
          clienteId: user.clienteId,
          username: user.username,
          numCuenta,
          idServicio: selectedProduct.idServicio,
          idProducto: selectedProduct.idProducto,
          nombreServicio: selectedProduct.servicio,
          nombreProducto: selectedProduct.producto,
          categoriaId: selectedProduct.idCatTipoServicio || selectedProduct.tipoFront || '0',
          referencia: validatedParams.referencia,
          telefono: validatedParams.telefono,
          monto: validatedParams.monto,
          moneda: cuentaActiva?.saldo?.moneda || 'MXN',
          estado: txData.estado,
          codigoRespuesta: response.codigo,
          mensaje: txData.mensaje || response.mensaje,
          fechaHora: txData.fechaOperacion || new Date().toISOString(),
          codigoProveedor: txData.codigoProveedor,
          numAutorizacion: txData.numAutorizacion,
          comprobante: txData.comprobante,
          validacionServicio: txData.validacionServicio,
        });
      }

      await refreshCuentas();
      setStep(5);
    } catch (err) {
      setPagoError(
        err instanceof Error
          ? err.message
          : 'Error al procesar el pago. Verifique su código 2FA o estado de transacción.'
      );
    } finally {
      setProcesandoPago(false);
      paymentInFlightRef.current = false;
    }
  };

  // Conciliar transacción pendiente en Etapa 5 (POST /api/v1/gestopago/pagos/confirmar/{upc})
  const handleConciliarUpc = async () => {
    if (!resultadoPago?.upc || !user || !selectedProduct || !validatedParams) return;
    setConciliando(true);
    setPagoError(null);
    try {
      const res = await pagoService.conciliarTransaccion(resultadoPago.upc);
      if (res.data) {
        setResultadoPago(res.data);
        pagoService.guardarTransaccionRealUsuario({
          upc: res.data.upc || resultadoPago.upc,
          clienteId: user.clienteId,
          username: user.username,
          numCuenta,
          idServicio: selectedProduct.idServicio,
          idProducto: selectedProduct.idProducto,
          nombreServicio: selectedProduct.servicio,
          nombreProducto: selectedProduct.producto,
          categoriaId: selectedProduct.idCatTipoServicio || selectedProduct.tipoFront || '0',
          referencia: validatedParams.referencia,
          telefono: validatedParams.telefono,
          monto: validatedParams.monto,
          moneda: cuentaActiva?.saldo?.moneda || 'MXN',
          estado: res.data.estado,
          codigoRespuesta: res.codigo,
          mensaje: res.data.mensaje || res.mensaje,
          fechaHora: res.data.fechaOperacion || new Date().toISOString(),
          codigoProveedor: res.data.codigoProveedor,
          numAutorizacion: res.data.numAutorizacion,
          comprobante: res.data.comprobante,
          validacionServicio: res.data.validacionServicio,
        });
        await refreshCuentas();
      }
    } catch (err) {
      setPagoError(
        err instanceof Error ? err.message : 'No fue posible conciliar la transacción.'
      );
    } finally {
      setConciliando(false);
    }
  };

  const stepsMeta = [
    { num: 1, label: '1. Compañía y paquete' },
    { num: 2, label: '2. Número o referencia' },
    { num: 3, label: '3. Verificación y Código 2FA' },
    { num: 4, label: '4. Confirmación de Pago' },
    { num: 5, label: '5. Resultado' },
  ];

  const refReq = selectedProduct ? getReferenceRequirement(selectedProduct) : null;

  /** En recargas y planes solo entran dígitos (máx. 10); lo demás se descarta con un aviso inmediato. */
  const cambiarReferencia = (valor: string, soloTelefono: boolean) => {
    if (!soloTelefono) {
      setReferenciaInput(valor);
      setAvisoReferencia(null);
      return;
    }
    const analisis = analizarTelefono(valor);
    setReferenciaInput(analisis.digitos);
    setAvisoReferencia(
      analisis.seDescartaron
        ? 'Solo se permiten números: una recarga o plan se paga a un teléfono de 10 dígitos. Quitamos las letras o símbolos.'
        : null
    );
  };

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800 }}>Proceso de Pago de Servicios</h1>
        <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)' }}>
          Flujo transaccional en 5 etapas con validación de referencia y verificación en dos pasos
          (código 2FA de 6 dígitos por correo).
        </p>
      </div>

      {/* Stepper de 5 Etapas */}
      <div className="stepper" aria-label="Etapas del proceso de pago">
        {stepsMeta.map((s) => {
          const isCompleted = step > s.num;
          const isActive = step === s.num;
          return (
            <div
              key={s.num}
              className={`step-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
            >
              <div className="step-circle">{isCompleted ? '✓' : s.num}</div>
              <span className="step-label">{s.label}</span>
            </div>
          );
        })}
      </div>

      {/* ETAPA 1: COMPAÑÍA Y PAQUETE */}
      {step === 1 && (
        <div className="gp-card">
          {catalogoStatus === 'loading' && (
            <div style={{ padding: 20, textAlign: 'center' }}>Cargando compañías disponibles...</div>
          )}

          {catalogoStatus !== 'loading' && !companiaActual && (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 800 }}>Elige la compañía</h2>
              <p style={{ fontSize: 13, color: 'var(--gp-text-secondary)', marginBottom: 14 }}>
                Selecciona la compañía para ver sus recargas y paquetes disponibles.
              </p>
              <div style={{ position: 'relative', marginBottom: 12 }}>
                <Search
                  size={16}
                  color="#778397"
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="search"
                  className="form-input"
                  style={{ paddingLeft: 36 }}
                  placeholder="Buscar compañía o paquete..."
                  value={busquedaCompania}
                  onChange={(e) => setBusquedaCompania(e.target.value)}
                  aria-label="Buscar compañía o paquete"
                />
              </div>
              {categoriasCompania.length > 1 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                  {['ALL', ...categoriasCompania].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`btn ${categoriaSel === cat ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '6px 12px', fontSize: 12.5 }}
                      onClick={() => setCategoriaSel(cat)}
                    >
                      {cat === 'ALL' ? 'Todas' : cat}
                    </button>
                  ))}
                </div>
              )}
              {companiasVisibles.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: 'var(--gp-text-secondary)' }}>
                  {companias.length === 0
                    ? 'No hay compañías disponibles en este momento. Intenta más tarde.'
                    : 'No encontramos compañías con ese criterio.'}
                </div>
              ) : (
                <div className="catalog-grid">
                  {companiasVisibles.map((c) => (
                    <button
                      key={c.clave}
                      type="button"
                      className="gp-card gp-card-interactive"
                      style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', cursor: 'pointer', padding: 16 }}
                      onClick={() => setCompaniaSel(c.clave)}
                    >
                      <ProviderAvatar servicio={c.nombre} size={46} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 800 }}>{c.nombre}</div>
                        <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>
                          {c.categoria} • {c.productos.length}{' '}
                          {c.productos.length === 1 ? 'opción' : 'opciones'}
                          {c.precioDesde !== undefined ? ` • desde ${formatCurrency(c.precioDesde)}` : ''}
                        </div>
                      </div>
                      <ArrowRight size={16} color="var(--gp-primary)" />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {catalogoStatus !== 'loading' && companiaActual && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
                <ProviderAvatar servicio={companiaActual.nombre} size={48} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gp-primary)' }}>{companiaActual.categoria}</div>
                  <h2 style={{ fontSize: 18, fontWeight: 800 }}>{companiaActual.nombre}: elige tu paquete</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '6px 12px', fontSize: 12.5 }}
                  onClick={() => setCompaniaSel(null)}
                >
                  <ArrowLeft size={14} /> Cambiar compañía
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {companiaActual.productos.map((prod) => {
                  const seleccionado =
                    selectedProduct?.idServicio === prod.idServicio && selectedProduct?.idProducto === prod.idProducto;
                  return (
                    <div
                      key={`${prod.idServicio}-${prod.idProducto}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        padding: '14px 16px',
                        borderRadius: 10,
                        border: `1px solid ${seleccionado ? 'var(--gp-primary)' : 'var(--gp-border)'}`,
                        gap: 12,
                      }}
                    >
                      <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 700 }}>{prod.producto}</div>
                        {prod.legend && (
                          <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)', marginTop: 2 }}>{prod.legend}</div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        <div style={{ fontWeight: 800, color: 'var(--gp-navy)' }}>
                          {prod.precio > 0 ? formatCurrency(prod.precio) : 'Importe libre'}
                        </div>
                        <button type="button" className="btn btn-primary" onClick={() => handleChooseProduct(prod)}>
                          <span>Elegir</span>
                          <ArrowRight size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ETAPA 2: INGRESO DE REFERENCIA */}
      {step === 2 && selectedProduct && refReq && (
        <div className="gp-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 18,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 800 }}>
              Etapa 2: Ingreso de Referencia y Solicitud de Código 2FA
            </h2>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => setStep(1)}
            >
              Cambiar paquete
            </button>
          </div>

          {/* Resumen del Servicio Seleccionado */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: 16,
              backgroundColor: 'var(--gp-light-blue)',
              borderRadius: 10,
              marginBottom: 20,
            }}
          >
            <ProviderAvatar servicio={selectedProduct.servicio} size={48} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--gp-primary)' }}>
                {selectedProduct.servicio} •{' '}
                {getCategoryLabel(selectedProduct.idCatTipoServicio, selectedProduct.tipoFront)}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{selectedProduct.producto}</div>
              {selectedProduct.legend && (
                <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)', display: 'flex', gap: 6, marginTop: 4 }}>
                  <Info size={13} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{selectedProduct.legend}</span>
                </div>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: 'var(--gp-text-secondary)' }}>Precio Catálogo</div>
              <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--gp-navy)' }}>
                {selectedProduct.precio > 0
                  ? formatCurrency(selectedProduct.precio)
                  : 'Variable'}
              </div>
            </div>
          </div>

          {verificacionError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <div>{verificacionError}</div>
            </div>
          )}

          <form onSubmit={solicitarCodigoVerificacion2FA}>
            <div className="form-group">
              <label className="form-label" htmlFor="pago-cuenta">
                Cuenta Bancaria de Cargo
              </label>
              <select
                id="pago-cuenta"
                className="form-select"
                value={numCuenta}
                onChange={(e) => {
                  setNumCuenta(e.target.value);
                  selectCuenta(e.target.value);
                }}
                required
              >
                <option value="">Seleccione una cuenta activa</option>
                {cuentas.map((c) => (
                  <option key={c.numeroCuenta} value={c.numeroCuenta}>
                    Cuenta N° {c.numeroCuenta} — Disponible:{' '}
                    {c.saldo
                      ? formatCurrency(c.saldo.saldoDisponible, c.saldo.moneda)
                      : 'Sin saldo'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label className="form-label" htmlFor="pago-referencia">
                    {refReq.referenceLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => cambiarReferencia('4771234567', refReq.requiresPhone)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--gp-primary)',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Usar tel. prueba (4771234567)
                  </button>
                </div>
                <input
                  id="pago-referencia"
                  type="text"
                  className={`form-input${avisoReferencia ? ' input-error' : ''}`}
                  maxLength={refReq.requiresPhone ? LONGITUD_TELEFONO : 50}
                  inputMode={refReq.requiresPhone ? 'numeric' : undefined}
                  autoComplete={refReq.requiresPhone ? 'tel-national' : 'off'}
                  placeholder={refReq.placeholder}
                  value={referenciaInput}
                  aria-invalid={Boolean(avisoReferencia)}
                  aria-describedby="pago-referencia-ayuda"
                  onChange={(e) => cambiarReferencia(e.target.value, refReq.requiresPhone)}
                  required
                />
                <span className="form-hint" id="pago-referencia-ayuda" style={{ display: 'block' }}>
                  {refReq.requiresPhone ? (
                    <>
                      {avisoReferencia && (
                        <span role="alert" style={{ display: 'block', color: 'var(--gp-danger)', fontWeight: 600 }}>
                          {avisoReferencia}
                        </span>
                      )}
                      <span
                        style={{
                          fontWeight: 700,
                          color: referenciaInput.length === LONGITUD_TELEFONO ? 'var(--gp-success)' : 'var(--gp-text-secondary)',
                        }}
                      >
                        {referenciaInput.length}/{LONGITUD_TELEFONO} dígitos
                        {referenciaInput.length === LONGITUD_TELEFONO
                          ? ' — teléfono completo'
                          : referenciaInput.length > 0
                            ? ` — faltan ${LONGITUD_TELEFONO - referenciaInput.length}`
                            : ''}
                      </span>
                      <span style={{ display: 'block' }}>{refReq.helperText}</span>
                    </>
                  ) : (
                    refReq.helperText
                  )}
                </span>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pago-monto">
                  Importe a Pagar (MXN)
                </label>
                <input
                  id="pago-monto"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-input"
                  value={montoInput}
                  onChange={(e) => setMontoInput(e.target.value)}
                  readOnly={selectedProduct.precio > 0}
                  style={
                    selectedProduct.precio > 0
                      ? { backgroundColor: '#F1F5F9', fontWeight: 700 }
                      : undefined
                  }
                  required
                />
                <span className="form-hint">
                  {selectedProduct.precio > 0
                    ? 'Este producto tiene importe fijo determinado por el catálogo de Gesto Pago.'
                    : 'Ingrese el importe exacto a pagar.'}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setStep(1)}
              >
                <ArrowLeft size={16} />
                <span>Anterior</span>
              </button>

              <button type="submit" className="btn btn-primary">
                <MailCheck size={17} />
                <span>Verificar Referencia y Enviar Código 2FA</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ETAPA 3: VERIFICACIÓN DE REFERENCIA + INGRESO DEL CÓDIGO DE COMPROBACIÓN EN DOS PASOS (2FA) */}
      {step === 3 && selectedProduct && (
        <div className="gp-card">
          <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 14 }}>
            Etapa 3: Verificación en Dos Pasos (2FA) y Validación de Referencia
          </h2>

          {verificando && (
            <div style={{ padding: '36px 20px', textAlign: 'center' }}>
              <RefreshCw
                size={36}
                color="var(--gp-primary)"
                style={{ margin: '0 auto 14px' }}
              />
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>
                Validando referencia y enviando código de comprobación 2FA...
              </h3>
              <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)' }}>
                Estamos validando tu cuenta y tu saldo, y enviando el código de 6 dígitos a tu correo.
              </p>
            </div>
          )}

          {!verificando && verificacionError && (
            <div>
              <div className="alert alert-error" role="alert">
                <XCircle size={20} style={{ flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 700, marginBottom: 2 }}>
                    Validación rechazada por el servidor
                  </div>
                  <div>{verificacionError}</div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStep(2)}
                >
                  <ArrowLeft size={16} />
                  <span>Corregir Referencia o Cuenta</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => solicitarCodigoVerificacion2FA()}
                >
                  <RefreshCw size={15} />
                  <span>Reintentar Envío de Código 2FA</span>
                </button>
              </div>
            </div>
          )}

          {!verificando && !verificacionError && otpMetadata && validatedParams && (
            <div>
              <div className="alert alert-success">
                <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 700 }}>
                    ¡Referencia Validada y Código de Verificación 2FA Enviado!
                  </div>
                  <div>
                    Se envió un código de comprobación de <strong>6 dígitos</strong> al correo
                    registrado: <strong>{otpMetadata.correoEnmascarado}</strong> (vigencia:{' '}
                    {Math.round(otpMetadata.vigenciaSegundos / 60)} minutos, máximo 3 intentos).
                  </div>
                </div>
              </div>

              {/* Resumen de validación devuelto por la API */}
              <div
                style={{
                  backgroundColor: 'var(--gp-bg)',
                  borderRadius: 10,
                  padding: 16,
                  marginBottom: 20,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>Proveedor / Servicio</div>
                  <div style={{ fontWeight: 700 }}>
                    {selectedProduct.servicio} — {selectedProduct.producto}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>
                    Referencia / Teléfono
                  </div>
                  <div style={{ fontWeight: 700 }}>
                    <code>{validatedParams.referencia || validatedParams.telefono}</code>
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>
                    Correo 2FA Notificado
                  </div>
                  <div style={{ fontWeight: 700 }}>{otpMetadata.correoEnmascarado}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--gp-text-secondary)' }}>Importe Validado</div>
                  <div style={{ fontWeight: 800, color: 'var(--gp-navy)', fontSize: 16 }}>
                    {formatCurrency(validatedParams.monto)}
                  </div>
                </div>
              </div>

              {/* CAJA DESTACADA PARA INGRESAR EL CÓDIGO DE COMPROBACIÓN EN DOS PASOS (2FA) */}
              <form
                onSubmit={handleValidarInput2FAYContinuar}
                style={{
                  border: '2px solid var(--gp-primary)',
                  backgroundColor: 'var(--gp-light-blue)',
                  borderRadius: 12,
                  padding: 22,
                  marginBottom: 18,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                  <KeyRound size={22} color="var(--gp-primary)" />
                  <h3 style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--gp-navy)' }}>
                    Ingresa tu Código de Comprobación en Dos Pasos (2FA)
                  </h3>
                </div>
                <p style={{ fontSize: 13, color: 'var(--gp-text-main)', marginBottom: 14 }}>
                  Revisa tu bandeja de entrada en <strong>{otpMetadata.correoEnmascarado}</strong>{' '}
                  (o la consola del backend en modo desarrollo) y escribe el código de 6 dígitos:
                </p>

                {otpStepError && (
                  <div className="alert alert-error" role="alert">
                    <AlertCircle size={17} />
                    <div>{otpStepError}</div>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 14,
                  }}
                >
                  <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 320 }}>
                    <Lock
                      size={18}
                      color="var(--gp-primary)"
                      style={{
                        position: 'absolute',
                        left: 14,
                        top: '50%',
                        transform: 'translateY(-50%)',
                      }}
                    />
                    <input
                      id="otp-code-step3"
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      maxLength={6}
                      className="form-input"
                      style={{
                        paddingLeft: 42,
                        fontSize: 22,
                        fontWeight: 800,
                        letterSpacing: '6px',
                        textAlign: 'center',
                        borderColor: 'var(--gp-primary)',
                      }}
                      placeholder="000000"
                      value={codigo2FA}
                      onChange={(e) => {
                        setCodigo2FA(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (otpStepError) setOtpStepError(null);
                      }}
                      required
                    />
                  </div>

                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => solicitarCodigoVerificacion2FA()}
                    disabled={verificando}
                  >
                    <RefreshCw size={15} />
                    <span>Reenviar código 2FA</span>
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 20,
                    paddingTop: 14,
                    borderTop: '1px solid rgba(23, 105, 170, 0.2)',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setStep(2)}
                  >
                    <ArrowLeft size={16} />
                    <span>Modificar Referencia</span>
                  </button>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ padding: '11px 20px', fontSize: 14.5 }}
                  >
                    <span>Continuar a Confirmación con Código 2FA</span>
                    <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* ETAPA 4: CONFIRMACIÓN DEL PAGO */}
      {step === 4 && selectedProduct && validatedParams && (
        <div className="gp-card">
          <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>
            Etapa 4: Resumen y Confirmación Explícita del Pago
          </h2>
          <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)', marginBottom: 18 }}>
            Verifica el resumen final y confirma el cargo con tu código de verificación en dos pasos
            (2FA).
          </p>

          {pagoError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <div>{pagoError}</div>
            </div>
          )}

          {/* Tabla de Resumen Oficial */}
          <div
            style={{
              border: '1px solid var(--gp-border)',
              borderRadius: 12,
              overflow: 'hidden',
              marginBottom: 20,
            }}
          >
            <div
              style={{
                backgroundColor: 'var(--gp-navy)',
                color: '#FFFFFF',
                padding: '12px 18px',
                fontWeight: 700,
                fontSize: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>Resumen de la Operación</span>
              <span>Pago cifrado</span>
            </div>

            <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--gp-border)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Proveedor y Servicio:</span>
                <strong>
                  {selectedProduct.servicio} — {selectedProduct.producto}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--gp-border)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Identificadores Gesto Pago:</span>
                <span>
                  idServicio: <code>{selectedProduct.idServicio}</code> | idProducto:{' '}
                  <code>{selectedProduct.idProducto}</code>
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--gp-border)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Cuenta de Cargo:</span>
                <strong>N° {numCuenta}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--gp-border)', paddingBottom: 8 }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>Referencia / Teléfono:</span>
                <strong>
                  <code>{validatedParams.referencia || validatedParams.telefono}</code>
                </strong>
              </div>
              {otpMetadata && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--gp-border)', paddingBottom: 8 }}>
                  <span style={{ color: 'var(--gp-text-secondary)' }}>Notificación 2FA enviada a:</span>
                  <span>{otpMetadata.correoEnmascarado}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>Importe Total a Descontar:</span>
                <span style={{ fontWeight: 800, fontSize: 20, color: 'var(--gp-primary)' }}>
                  {formatCurrency(validatedParams.monto)}
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={handleConfirmarPago}>
            <div className="form-group">
              <label className="form-label" htmlFor="otp-code-confirm">
                Código de Comprobación en Dos Pasos (2FA - 6 dígitos)
              </label>
              <div style={{ position: 'relative', maxWidth: 320 }}>
                <Lock
                  size={17}
                  color="#778397"
                  style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  id="otp-code-confirm"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-input"
                  style={{
                    paddingLeft: 38,
                    fontSize: 20,
                    fontWeight: 800,
                    letterSpacing: '5px',
                  }}
                  placeholder="000000"
                  value={codigo2FA}
                  onChange={(e) => setCodigo2FA(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={procesandoPago}
                  required
                />
              </div>
              <span className="form-hint">
                Código OTP de 6 dígitos que ingresaste en el paso anterior (puedes editarlo si es
                necesario).
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22 }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setStep(3)}
                disabled={procesandoPago}
              >
                <ArrowLeft size={16} />
                <span>Regresar a Verificación 2FA</span>
              </button>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ padding: '12px 24px', fontSize: 15 }}
                disabled={procesandoPago || codigo2FA.length !== 6}
              >
                <ShieldCheck size={18} />
                <span>
                  {procesandoPago
                    ? 'Procesando cargo cifrado con Gesto Pago...'
                    : 'Confirmar y Ejecutar Pago'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ETAPA 5: RESULTADO DE LA TRANSACCIÓN */}
      {step === 5 && resultadoPago && selectedProduct && validatedParams && (
        <div className="gp-card" style={{ padding: 30 }}>
          {resultadoPago.estado === 'APLICADO' && (
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  backgroundColor: 'var(--gp-success-bg)',
                  color: 'var(--gp-success)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px',
                }}
              >
                <CheckCircle2 size={36} />
              </div>
              <span className="badge badge-success" style={{ marginBottom: 8 }}>
                TRANSACCIÓN CONFIRMADA • CÓDIGO 0
              </span>
              <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--gp-text-main)' }}>
                ¡Pago Aplicado Exitosamente!
              </h2>
              <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)', marginTop: 4 }}>
                {resultadoPago.mensaje}
              </p>
            </div>
          )}

          {resultadoPago.estado === 'PENDIENTE_CONFIRMACION' && (
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  backgroundColor: 'var(--gp-warning-bg)',
                  color: 'var(--gp-warning)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px',
                }}
              >
                <Clock size={36} />
              </div>
              <span className="badge badge-warning" style={{ marginBottom: 8 }}>
                OPERACIÓN EN CONCILIACIÓN • CÓDIGO 82
              </span>
              <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--gp-text-main)' }}>
                Pago Pendiente de Confirmación
              </h2>
              <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)', marginTop: 4 }}>
                {resultadoPago.mensaje ||
                  'El proveedor reportó espera de confirmación. No se ha descontado tu saldo hasta confirmar el estado del pago.'}
              </p>
            </div>
          )}

          {resultadoPago.estado === 'RECHAZADO' && (
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  backgroundColor: 'var(--gp-danger-bg)',
                  color: 'var(--gp-danger)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 14px',
                }}
              >
                <XCircle size={36} />
              </div>
              <span className="badge badge-danger" style={{ marginBottom: 8 }}>
                OPERACIÓN NO EXITOSA • CÓDIGO {resultadoPago.codigoProveedor ?? '422'}
              </span>
              <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--gp-text-main)' }}>
                No se pudo realizar la operación
              </h2>
              <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)', marginTop: 4 }}>
                {resultadoPago.mensaje ||
                  'El proveedor rechazó la transacción. Tu saldo bancario no sufrió ningún cargo.'}
              </p>
              <p
                role="status"
                data-testid="aviso-correo-no-realizada"
                style={{
                  fontSize: 13,
                  marginTop: 10,
                  fontWeight: 600,
                  color: resultadoPago.correoExplicacionEnviado === false ? 'var(--gp-warning)' : 'var(--gp-text-main)',
                }}
              >
                {mensajeCorreoNoRealizada(resultadoPago.correoExplicacionEnviado, resultadoPago.correoEnmascarado)}
              </p>
            </div>
          )}

          {!['APLICADO', 'PENDIENTE_CONFIRMACION', 'RECHAZADO'].includes(resultadoPago.estado) && (
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <HelpCircle size={48} color="var(--gp-primary)" style={{ margin: '0 auto 12px' }} />
              <h2 style={{ fontSize: 22, fontWeight: 800 }}>Resultado No Confirmado</h2>
              <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)' }}>
                {resultadoPago.mensaje || 'Verifique el estado de la operación mediante su folio UPC.'}
              </p>
            </div>
          )}

          {pagoError && (
            <div className="alert alert-error">
              <AlertCircle size={18} />
              <div>{pagoError}</div>
            </div>
          )}

          {resultadoPago.estado === 'RECHAZADO' && resultadoPago.comprobante && (
            <ComprobantePagoNoValido
              comprobante={resultadoPago.comprobante}
              servicio={`${selectedProduct.servicio} — ${selectedProduct.producto}`}
              cuenta={numCuenta}
              referencia={validatedParams.referencia || validatedParams.telefono}
              leyendaProducto={selectedProduct.legend}
            />
          )}

          {/* Detalles del Comprobante Oficial */}
          <div
            style={{
              backgroundColor: 'var(--gp-bg)',
              borderRadius: 12,
              padding: 20,
              border: '1px solid var(--gp-border)',
              marginBottom: 22,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              fontSize: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--gp-text-secondary)' }}>Folio de Operación (UPC):</span>
              <strong style={{ fontSize: 15, color: 'var(--gp-navy)' }}>
                <code>{resultadoPago.upc || 'No generado'}</code>
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--gp-text-secondary)' }}>Estado Oficial:</span>
              <StatusBadge estado={resultadoPago.estado} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--gp-text-secondary)' }}>Proveedor / Servicio:</span>
              <strong>
                {selectedProduct.servicio} — {selectedProduct.producto}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--gp-text-secondary)' }}>Cuenta Origen:</span>
              <strong>N° {numCuenta}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--gp-text-secondary)' }}>Referencia / Teléfono:</span>
              <strong>{validatedParams.referencia || validatedParams.telefono}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--gp-text-secondary)' }}>Importe de la Transacción:</span>
              <strong style={{ fontSize: 16 }}>
                {formatCurrency(resultadoPago.monto || validatedParams.monto)}
              </strong>
            </div>
            {resultadoPago.numAutorizacion && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--gp-text-secondary)' }}>N° de Autorización (GestoPago):</span>
                <strong>{resultadoPago.numAutorizacion}</strong>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
            {resultadoPago.estado === 'PENDIENTE_CONFIRMACION' && resultadoPago.upc && (
              <button
                type="button"
                className="btn btn-navy"
                onClick={handleConciliarUpc}
                disabled={conciliando}
              >
                <RefreshCw size={16} />
                <span>
                  {conciliando
                    ? 'Consultando el estado...'
                    : 'Consultar estado del pago'}
                </span>
              </button>
            )}

            <div style={{ display: 'flex', gap: 10, marginLeft: 'auto', flexWrap: 'wrap' }}>
              {resultadoPago.estado === 'APLICADO' && resultadoPago.upc && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() =>
                    descargarTicketPdf(
                      ticketPagoAplicado({
                        upc: resultadoPago.upc,
                        fechaHora: resultadoPago.fechaOperacion,
                        servicio: `${selectedProduct.servicio} — ${selectedProduct.producto}`,
                        monto: resultadoPago.monto || validatedParams.monto,
                        numAutorizacion: resultadoPago.numAutorizacion,
                        cuenta: `N° ${numCuenta}`,
                        referencia: validatedParams.referencia || validatedParams.telefono,
                        leyendaProducto: selectedProduct.legend,
                        validacionServicio: resultadoPago.validacionServicio,
                      })
                    )
                  }
                >
                  <Download size={15} /> Descargar ticket PDF
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate('/historial')}
              >
                Ver en Historial
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setSelectedProduct(null);
                  setReferenciaInput('');
                  setAvisoReferencia(null);
                  setCodigo2FA('');
                  setResultadoPago(null);
                  setOtpMetadata(null);
                  setCompaniaSel(null);
                  setStep(1);
                }}
              >
                Realizar Otro Pago
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
