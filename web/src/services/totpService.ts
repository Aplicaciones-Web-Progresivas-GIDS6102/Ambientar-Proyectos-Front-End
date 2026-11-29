import { GenericResponse } from '../interfaces/api.types';
import { ApiError, httpClient } from './httpClient';

/** Datos de vinculación que devuelve POST /api/v1/usuarios/totp/configurar. */
export interface TotpConfiguracionDTO {
  secreto: string;
  otpauthUri: string;
  /** data:image/png;base64,... listo para usarse en <img src>. */
  qrBase64: string;
  emisor: string;
  cuenta: string;
  habilitado: boolean;
}

const BASE = '/api/v1/usuarios/totp';

function datos<T>(resp: GenericResponse<T>): T {
  if (resp?.data === undefined || resp?.data === null) {
    throw new ApiError(resp?.mensaje || 'Respuesta vacía del servidor.', 500);
  }
  return resp.data;
}

/** Código de 6 dígitos de Google Authenticator. */
export function esCodigoTotpValido(codigo: string): boolean {
  return /^\d{6}$/.test(codigo);
}

/**
 * Indica si un error de POST /auth/login significa que la cuenta tiene Google Authenticator activo
 * y falta el código (401 con data.totpRequerido = true).
 */
export function requiereCodigoTotp(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.status !== 401) return false;
  const body = err.rawBody as { data?: { totpRequerido?: boolean } } | null | undefined;
  return body?.data?.totpRequerido === true;
}

/** Google Authenticator (TOTP) del usuario autenticado. */
export const totpService = {
  /** GET /api/v1/usuarios/totp/estado */
  async estado(): Promise<boolean> {
    const { data } = await httpClient.get<GenericResponse<{ habilitado: boolean }>>(`${BASE}/estado`);
    return Boolean(datos(data).habilitado);
  },

  /** POST /api/v1/usuarios/totp/configurar: genera un secreto nuevo y su QR (queda pendiente hasta activar). */
  async configurar(): Promise<TotpConfiguracionDTO> {
    const { data } = await httpClient.post<GenericResponse<TotpConfiguracionDTO>>(`${BASE}/configurar`);
    return datos(data);
  },

  /** POST /api/v1/usuarios/totp/activar */
  async activar(codigo: string): Promise<string> {
    const { data } = await httpClient.post<GenericResponse<unknown>>(`${BASE}/activar`, { codigo });
    return data?.mensaje || 'Google Authenticator activado.';
  },

  /** POST /api/v1/usuarios/totp/desactivar */
  async desactivar(codigo: string): Promise<string> {
    const { data } = await httpClient.post<GenericResponse<unknown>>(`${BASE}/desactivar`, { codigo });
    return data?.mensaje || 'Google Authenticator desactivado.';
  },
};
