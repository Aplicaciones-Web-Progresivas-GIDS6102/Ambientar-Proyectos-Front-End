/**
 * Contratos oficiales de datos sincronizados con los DTOs del Backend Spring Boot (GESTO PAGO).
 * Ningún campo o estructura ha sido inventado.
 */

export type UiStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error' | 'session_expired';

// ───────────────── 1. Autenticación (/auth) ─────────────────

export interface LoginRequestDTO {
  correo: string;
  password: string;
}

export interface AuthResponseDTO {
  token: string;
  tokenType: string;
  username: string;
  clienteId: number;
  expiresInSeconds: number;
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
  pais: string;
}

export interface InformacionLaboralDTO {
  id?: number;
  ocupacion: string;
  empresa: string;
  ingresoMensual: number;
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
}
