import { AuthResponseDTO, DosFactoresRequestDTO, GenericResponse } from '../interfaces/api.types';
import { ApiError, httpClient } from './httpClient';
import { TotpConfiguracionDTO } from './totpService';

const PUBLICO = { requiresAuth: false } as const;

function datos<T>(resp: GenericResponse<T>): T {
  if (resp?.data === undefined || resp?.data === null) {
    throw new ApiError(resp?.mensaje || 'Respuesta vacía del servidor.', 500);
  }
  return resp.data;
}

/**
 * Pasos del segundo factor en el inicio de sesión (/auth/2fa/*). Todos usan el token pendiente que devuelve
 * /auth/login; ese token se mantiene solo en memoria y no da acceso a la API.
 */
export const dosFactoresService = {
  /** POST /auth/2fa/correo/enviar */
  async enviarCodigoCorreo(tokenPendiente: string): Promise<AuthResponseDTO> {
    const { data } = await httpClient.post<AuthResponseDTO>('/auth/2fa/correo/enviar', { tokenPendiente }, PUBLICO);
    return data;
  },

  /** POST /auth/2fa/verificar → AUTENTICADO con el token de acceso si el código es correcto. */
  async verificar(payload: DosFactoresRequestDTO): Promise<AuthResponseDTO> {
    const { data } = await httpClient.post<AuthResponseDTO>('/auth/2fa/verificar', payload, PUBLICO);
    return data;
  },

  /** POST /auth/2fa/totp/configurar (configuración obligatoria) */
  async configurarTotp(tokenPendiente: string): Promise<TotpConfiguracionDTO> {
    const { data } = await httpClient.post<GenericResponse<TotpConfiguracionDTO>>(
      '/auth/2fa/totp/configurar',
      { tokenPendiente },
      PUBLICO
    );
    return datos(data);
  },

  /** POST /auth/2fa/activar (configuración obligatoria) → AUTENTICADO si el código es correcto. */
  async activar(payload: DosFactoresRequestDTO): Promise<AuthResponseDTO> {
    const { data } = await httpClient.post<AuthResponseDTO>('/auth/2fa/activar', payload, PUBLICO);
    return data;
  },

  // ───────── Con sesión iniciada (/api/v1/usuarios/2fa) ─────────

  async estado(): Promise<{ totp: boolean; correo: boolean }> {
    const { data } = await httpClient.get<GenericResponse<{ totp: boolean; correo: boolean }>>('/api/v1/usuarios/2fa/estado');
    return datos(data);
  },

  async enviarCodigoGestion(): Promise<string> {
    const { data } = await httpClient.post<GenericResponse<unknown>>('/api/v1/usuarios/2fa/correo/enviar');
    return data?.mensaje || 'Te enviamos un código a tu correo.';
  },

  async activarCorreo(codigo: string): Promise<string> {
    const { data } = await httpClient.post<GenericResponse<unknown>>('/api/v1/usuarios/2fa/correo/activar', { codigo });
    return data?.mensaje || 'Verificación por correo activada.';
  },

  async desactivarCorreo(codigo: string): Promise<string> {
    const { data } = await httpClient.post<GenericResponse<unknown>>('/api/v1/usuarios/2fa/correo/desactivar', { codigo });
    return data?.mensaje || 'Verificación por correo desactivada.';
  },
};

/** Mensaje claro para errores del segundo factor (incorrecto, expirado, intentos agotados, sesión pendiente vencida). */
export function mensajeErrorDosFactores(err: unknown): { mensaje: string; reiniciar: boolean } {
  const mensaje = err instanceof Error ? err.message : 'No fue posible completar la verificación.';
  // 401 del token pendiente (vencido o inválido) → hay que volver a iniciar sesión.
  const reiniciar =
    err instanceof ApiError &&
    err.status === 401 &&
    /inicia sesión de nuevo|expiró o no es válida|tiempo para completar/i.test(mensaje);
  return { mensaje, reiniciar };
}
