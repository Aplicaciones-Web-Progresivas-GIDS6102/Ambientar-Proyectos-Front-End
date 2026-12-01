import {
  ClavesIdentidadRequestDTO,
  ClavesIdentidadResponseDTO,
  CodigoPostalResponseDTO,
  EntidadFederativaDTO,
  EstadoCivilDTO,
  GenericResponse,
  MunicipioDTO,
  ProfesionDTO,
  RangoSalarialDTO,
  RegistroClienteRequestDTO,
  RegistroClienteResponseDTO,
} from '../interfaces/api.types';
import { ApiError, httpClient } from './httpClient';

const PUBLIC = { requiresAuth: false } as const;

function unwrap<T>(resp: GenericResponse<T>): T {
  if (resp?.data === undefined || resp?.data === null) {
    throw new ApiError(resp?.mensaje || 'Respuesta vacía del servidor.', 500);
  }
  return resp.data;
}

/**
 * Servicios públicos del registro integral de clientes.
 * Todos los catálogos provienen del backend; el frontend no mantiene listas estáticas.
 */
export const registroService = {
  /** GET /api/v1/catalogos/profesiones (INEGI SINCO 2019) */
  async obtenerProfesiones(): Promise<ProfesionDTO[]> {
    const { data } = await httpClient.get<GenericResponse<ProfesionDTO[]>>('/api/v1/catalogos/profesiones', PUBLIC);
    return unwrap(data);
  },

  /** GET /api/v1/catalogos/rangos-salariales */
  async obtenerRangosSalariales(): Promise<RangoSalarialDTO[]> {
    const { data } = await httpClient.get<GenericResponse<RangoSalarialDTO[]>>(
      '/api/v1/catalogos/rangos-salariales',
      PUBLIC
    );
    return unwrap(data);
  },

  /** GET /api/v1/catalogos/entidades-federativas (claves RENAPO) */
  async obtenerEntidades(): Promise<EntidadFederativaDTO[]> {
    const { data } = await httpClient.get<GenericResponse<EntidadFederativaDTO[]>>(
      '/api/v1/catalogos/entidades-federativas',
      PUBLIC
    );
    return unwrap(data);
  },

  /** GET /api/v1/catalogos/estados-civiles */
  async obtenerEstadosCiviles(): Promise<EstadoCivilDTO[]> {
    const { data } = await httpClient.get<GenericResponse<EstadoCivilDTO[]>>('/api/v1/catalogos/estados-civiles', PUBLIC);
    return unwrap(data);
  },

  /** POST /api/v1/catalogos/codigos-postales/consulta (SEPOMEX). 404 = CP inexistente; 503 = catálogo no cargado. */
  async consultarCodigoPostal(codigoPostal: string): Promise<CodigoPostalResponseDTO> {
    const { data } = await httpClient.post<GenericResponse<CodigoPostalResponseDTO>>(
      '/api/v1/catalogos/codigos-postales/consulta',
      { codigoPostal },
      PUBLIC
    );
    return unwrap(data);
  },

  /**
   * POST /api/v1/registro/correo/disponibilidad: true si el correo aún no está registrado.
   * Solo informa disponibilidad; no devuelve datos del cliente existente.
   */
  async correoDisponible(correo: string): Promise<boolean> {
    const { data } = await httpClient.post<GenericResponse<{ disponible: boolean }>>(
      '/api/v1/registro/correo/disponibilidad',
      { correo },
      PUBLIC
    );
    return unwrap(data).disponible;
  },

  /** POST /api/v1/catalogos/municipios/consulta: municipios de la entidad (clave RENAPO), catálogo del INEGI. */
  async consultarMunicipios(claveEntidad: string): Promise<MunicipioDTO[]> {
    const { data } = await httpClient.post<GenericResponse<MunicipioDTO[]>>(
      '/api/v1/catalogos/municipios/consulta',
      { claveEntidad },
      PUBLIC
    );
    return unwrap(data);
  },

  /** POST /api/v1/catalogos/claves-identidad: CURP y RFC calculados por algoritmo (no oficiales). */
  async calcularClaves(payload: ClavesIdentidadRequestDTO): Promise<ClavesIdentidadResponseDTO> {
    const { data } = await httpClient.post<GenericResponse<ClavesIdentidadResponseDTO>>(
      '/api/v1/catalogos/claves-identidad',
      payload,
      PUBLIC
    );
    return unwrap(data);
  },

  /** POST /api/v1/registro: alta integral en una sola transacción. */
  async registrar(payload: RegistroClienteRequestDTO): Promise<RegistroClienteResponseDTO> {
    const { data } = await httpClient.post<GenericResponse<RegistroClienteResponseDTO>>(
      '/api/v1/registro',
      payload,
      PUBLIC
    );
    return unwrap(data);
  },
};
