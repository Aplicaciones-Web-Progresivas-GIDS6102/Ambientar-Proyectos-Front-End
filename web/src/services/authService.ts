import {
  AuthResponseDTO,
  LoginRequestDTO,
} from '../interfaces/api.types';
import { httpClient, SESSION_STORAGE_USER_KEY, setStoredToken } from './httpClient';

export const authService = {
  /**
   * POST /auth/login
   * Autentica al usuario y almacena el JWT en sessionStorage (nunca guarda la contraseña).
   */
  async login(payload: LoginRequestDTO): Promise<AuthResponseDTO> {
    const { data } = await httpClient.post<AuthResponseDTO>('/auth/login', payload, {
      requiresAuth: false,
    });
    setStoredToken(data.token);
    sessionStorage.setItem(
      SESSION_STORAGE_USER_KEY,
      JSON.stringify({
        username: data.username,
        clienteId: data.clienteId,
        tokenType: data.tokenType,
        expiresInSeconds: data.expiresInSeconds,
        loginAt: new Date().toISOString(),
      })
    );
    return data;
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
