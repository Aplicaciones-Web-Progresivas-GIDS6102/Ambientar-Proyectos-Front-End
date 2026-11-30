import {
  AuthResponseDTO,
  LoginRequestDTO,
} from '../interfaces/api.types';
import { httpClient, SESSION_STORAGE_USER_KEY, setStoredToken } from './httpClient';

/** True solo cuando el backend validó ambos factores y entregó el JWT de acceso. */
export function esAccesoCompleto(data: AuthResponseDTO | null | undefined): boolean {
  return Boolean(data && data.estado === 'AUTENTICADO' && data.token);
}

export const authService = {
  /**
   * POST /auth/login (primer factor). Con 2FA obligatorio normalmente devuelve un estado pendiente con
   * `tokenPendiente`; el JWT de acceso solo se guarda cuando el estado es AUTENTICADO.
   */
  async login(payload: LoginRequestDTO): Promise<AuthResponseDTO> {
    const { data } = await httpClient.post<AuthResponseDTO>('/auth/login', payload, {
      requiresAuth: false,
    });
    this.guardarSesion(data);
    return data;
  },

  /**
   * Guarda el JWT y los datos de sesión únicamente si se completaron ambos factores.
   * El token pendiente del segundo factor nunca se guarda en el almacenamiento del navegador.
   */
  guardarSesion(data: AuthResponseDTO): boolean {
    if (!esAccesoCompleto(data)) {
      return false;
    }
    setStoredToken(data.token as string);
    sessionStorage.setItem(
      SESSION_STORAGE_USER_KEY,
      JSON.stringify({
        username: data.username,
        clienteId: data.clienteId,
        tokenType: data.tokenType || 'Bearer',
        expiresInSeconds: data.expiresInSeconds,
        loginAt: new Date().toISOString(),
      })
    );
    return true;
  },

  // El alta de clientes se realiza en un único envío con registroService.registrar (POST /api/v1/registro).

  /**
   * Limpia de forma segura el token y la sesión local.
   */
  logout(): void {
    setStoredToken(null);
    try {
      sessionStorage.removeItem(SESSION_STORAGE_USER_KEY);
    } catch {
      // Ignorar errores de storage
    }
  },
};
