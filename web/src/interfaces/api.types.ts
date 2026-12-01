/**
 * Contratos oficiales de datos sincronizados con los DTOs del Backend Spring Boot (GESTO PAGO).
 * Ningún campo o estructura ha sido inventado.
 */

export type UiStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error' | 'session_expired';

// ───────────────── 1. Autenticación (/auth) ─────────────────

export interface LoginRequestDTO {
  correo: string;
  password: string;
  /** Código de Google Authenticator; obligatorio solo si el usuario lo tiene activo. */
  codigoTotp?: string;
}

export type EstadoLogin = 'AUTENTICADO' | 'SEGUNDO_FACTOR_REQUERIDO' | 'CONFIGURACION_2FA_REQUERIDA';
export type MetodoDosFactores = 'TOTP' | 'EMAIL';

/**
 * Respuesta de /auth/login y /auth/2fa/*. Solo trae `token` (JWT de acceso) cuando estado = AUTENTICADO;
 * en los demás estados trae `tokenPendiente`, que no da acceso a la API.
 */
export interface AuthResponseDTO {
  estado?: EstadoLogin;
  token?: string;
  tokenType?: string;
  username?: string;
  clienteId?: number;
  expiresInSeconds?: number;
  tokenPendiente?: string;
  tokenPendienteExpiraEnSegundos?: number;
  metodos?: MetodoDosFactores[];
  metodoSugerido?: MetodoDosFactores;
  correoEnmascarado?: string;
  /** false si el proveedor de correo no confirmó el envío del código al iniciar sesión. */
  correoEnviado?: boolean;
  mensaje?: string;
}

export interface DosFactoresRequestDTO {
  tokenPendiente: string;
  metodo?: MetodoDosFactores;
  codigo?: string;
  codigoCorreo?: string;
}

export interface RegisterRequestDTO {
  clienteId: number;
  username: string;
  password: string;
}

export interface UsuarioResponseDTO {
  id: number;
  clienteId: number;
  username: string;
  activo: boolean;
  intentosFallidos?: number;
  bloqueado?: boolean;
  fechaUltimoAcceso?: string;
  fechaCreacion?: string;
  fechaActualizacion?: string;
}

// ───────────────── 2. Clientes y Cuentas (/api/v1/clientes, /cuentas) ─────────────────

export interface DomicilioDTO {
  id?: number;
  calle: string;
  numeroExterior: string;
  numeroInterior?: string;
  colonia: string;
  municipio: string;
  estado: string;
  codigoPostal: string;
  ciudad?: string;
  localidad?: string;
  pais: string;
}

export interface InformacionLaboralDTO {
  id?: number;
  ocupacion: string;
  empresa: string;
  ingresoMensual: number;
  profesionClave?: string;
  rangoSalarialClave?: string;
}

export interface ClienteRequestDTO {
  nombre: string;
  segundoNombre?: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string; // YYYY-MM-DD
  curp: string;
  rfc: string;
  sexo: 'M' | 'F' | 'X';
  entidadNacimiento?: string;
  nacionalidad: string;
  estadoCivil: string;
  correo: string;
  telefonoMovil: string;
  telefonoAlternativo?: string;
  informacionLaboral?: InformacionLaboralDTO;
  domicilio: DomicilioDTO;
}

export interface EstatusCuentaDTO {
  id?: number;
  nombre: string;
  descripcion?: string;
  activo: boolean;
}

export interface SaldoDTO {
  id?: number;
  cuentaId?: number;
  saldoDisponible: number;
  saldoContable: number;
  moneda: string;
  fechaActualizacion?: string;
}

export interface CuentaResponseDTO {
  id: number;
  clienteId: number;
  numeroCuenta: string;
  estatusCuenta?: EstatusCuentaDTO;
  fechaCreacion?: string;
  fechaActualizacion?: string;
  saldo?: SaldoDTO;
}

export interface ClienteResponseDTO {
  id: number;
  nombre: string;
  segundoNombre?: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string;
  curp: string;
  rfc: string;
  sexo: string;
  correo: string;
  telefonoMovil?: string;
  movil?: string;
  activo: boolean;
  fechaCreacion?: string;
  domicilio?: DomicilioDTO;
  cuentas: CuentaResponseDTO[];
}

// ───────────────── 3. Catálogo de Productos GestoPago (/api/v1/gestopago/productos) ─────────────────

export interface ProductoDto {
  servicio: string;
  producto: string;
  idServicio: string;
  idProducto: string;
  idCatTipoServicio: string;
  tipoFront: string;
  hasDigitoVerificador: boolean;
  precio: number;
  showAyuda: boolean;
  tipoReferencia: string;
  legend: string;
}

export interface ConsultaProductosResponse {
  codigo: string;
  mensaje: string;
  productos: ProductoDto[];
}

export interface ConsultaProductosRequest {
  usuario: string;
  password: string;
}

// ───────────────── 4. Pagos de Servicios y 2FA (/api/v1/gestopago/pagos) ─────────────────

export type EstadoPagoServicio = 'APLICADO' | 'PENDIENTE_CONFIRMACION' | 'RECHAZADO';

export interface Solicitud2FARequestDTO {
  numCuenta: string;
  idServicio: string;
  idProducto: string;
  monto: number;
  telefono?: string;
  referencia?: string;
}

export interface Solicitud2FAResponseData {
  vigenciaSegundos: number;
  correoEnmascarado: string;
  monto: number;
}

export interface PagoServicioRequest {
  numCuenta: string;
  idServicio: string;
  idProducto: string;
  monto: number;
  telefono?: string;
  referencia?: string;
  codigo2FA: string;
}

export interface PagoServicioResponse {
  estado: EstadoPagoServicio;
  upc: string;
  idServicio: string;
  idProducto: string;
  monto: number;
  mensaje: string;
  /** Código funcional tal como lo devolvió GestoPago ('01' = operación no válida / rechazada). */
  codigoProveedor?: string;
  /** Solo presente si GestoPago envió un número de autorización real. */
  numAutorizacion?: string;
  fechaOperacion?: string;
  /** Solo en operaciones rechazadas: comprobante de PAGO NO VÁLIDO generado por el backend. */
  comprobante?: ComprobantePagoDTO;
  /** Validación de origen que respondió GestoPago (getProductList.do) para esta operación. */
  validacionServicio?: ValidacionServicioDTO;
  /** Operación no realizada: true si el correo con la explicación fue aceptado por el proveedor de correo. */
  correoExplicacionEnviado?: boolean;
  /** Correo (enmascarado) al que se envió la explicación. */
  correoEnmascarado?: string;
}

/** Información de validación del servicio: código y resultado reales de GestoPago (no es el resultado del pago). */
export interface ValidacionServicioDTO {
  codigoRespuesta?: string;
  /** "Validado" o "No validado". */
  resultado?: string;
  validacionCompletada?: boolean;
  /** isValid tal como lo respondió GestoPago (false si la IP no está autorizada; no es un error del pago). */
  isValid?: boolean;
  /** message de GestoPago (p. ej. "Origen Valido"). */
  mensajeProveedor?: string;
  /** NUM_AUTORIZACION de la validación de origen tal como llegó (p. ej. "-1"); no es una autorización del pago. */
  numAutorizacion?: string;
  /** idDistribuidor de la respuesta de GestoPago. */
  idDistribuidor?: string;
  /** codigoDispositivo de la respuesta. */
  codigoDispositivo?: string;
  /** IP desde la que GestoPago vio la solicitud (no incluye la lista de IP autorizadas). */
  ipOrigen?: string;
  fechaConsulta?: string;
  leyenda?: string;
}

export interface ComprobantePagoDTO {
  tipo: 'PAGO_NO_VALIDO';
  upc: string;
  fechaHora: string;
  numAutorizacion?: string;
  resultado: string;
  codigoProveedor?: string;
  mensajeProveedor?: string;
  idServicio?: string;
  idProducto?: string;
  /** Compañía y paquete del catálogo de GestoPago. */
  producto?: string;
  /** Leyenda del producto en el catálogo de GestoPago. */
  leyendaProducto?: string;
  monto?: number;
  moneda?: string;
  leyenda: string;
  validacionServicio?: ValidacionServicioDTO;
}

export interface GenericResponse<T = unknown> {
  codigo: number;
  mensaje: string;
  data?: T;
}

// ───────────────── 5. Historial y Registro Local de Operaciones Reales ─────────────────

export interface TransaccionRegistro {
  upc: string;
  clienteId: number;
  username: string;
  numCuenta: string;
  idServicio: string;
  idProducto: string;
  nombreServicio: string;
  nombreProducto: string;
  categoriaId: string;
  referencia?: string;
  telefono?: string;
  monto: number;
  moneda: string;
  estado: EstadoPagoServicio;
  codigoRespuesta: number;
  mensaje: string;
  fechaHora: string; // ISO 8601
  codigoProveedor?: string;
  numAutorizacion?: string;
  comprobante?: ComprobantePagoDTO;
  /** Validación del servicio de GestoPago (message, isValid, código) recibida al realizar la compra. */
  validacionServicio?: ValidacionServicioDTO;
}

// ───────────────── 6. Registro integral y catálogos (/api/v1/registro, /api/v1/catalogos) ─────────────────

export interface ProfesionDTO {
  clave: string;
  nombre: string;
  divisionClave: string;
  divisionNombre: string;
  fuente: string;
}

export interface RangoSalarialDTO {
  clave: string;
  descripcion: string;
  montoMinimo: number;
  montoMaximo?: number | null;
}

export interface EstadoCivilDTO {
  id: number;
  descripcion: string;
  activo?: boolean;
}

export interface EntidadFederativaDTO {
  clave: string;
  nombre: string;
}

/** Municipio o alcaldía (clave geoestadística del INEGI y nombre oficial). */
export interface MunicipioDTO {
  clave: string;
  nombre: string;
}

export interface ColoniaDTO {
  nombre: string;
  tipoAsentamiento?: string;
  zona?: string;
}

export interface CodigoPostalResponseDTO {
  codigoPostal: string;
  estado: string;
  municipio: string;
  ciudad?: string;
  colonias: ColoniaDTO[];
  fuente: string;
}

export interface ClavesIdentidadRequestDTO {
  nombre: string;
  segundoNombre?: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  fechaNacimiento: string;
  sexo: 'M' | 'F' | 'X';
  entidadNacimiento: string;
}

export interface ClavesIdentidadResponseDTO {
  curp: string;
  rfc: string;
  origen: 'CALCULADA_POR_ALGORITMO';
  validadaOficialmente: boolean;
  advertencia: string;
}

export interface RegistroClienteRequestDTO {
  cliente: ClienteRequestDTO;
  credenciales: {
    username: string;
    password: string;
    confirmacionPassword: string;
  };
}

export interface RegistroClienteResponseDTO {
  clienteId: number;
  usuarioId: number;
  username: string;
  numeroCuenta?: string;
  saldoInicial?: number;
  moneda?: string;
  curp: string;
  rfc: string;
  origenClaves: string;
  clavesValidadasOficialmente: boolean;
  mensaje: string;
}
