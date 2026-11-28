import {
  AuthResponseDTO,
  ClienteRequestDTO,
  ClienteResponseDTO,
  LoginRequestDTO,
  RegisterRequestDTO,
  UsuarioResponseDTO,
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

  /**
   * POST /api/v1/clientes
   * Paso 1 del registro disponible en la API: Alta de Cliente con creación automática de cuenta y saldo inicial.
   */
  async registrarCliente(payload: ClienteRequestDTO): Promise<ClienteResponseDTO> {
    const { data } = await httpClient.post<ClienteResponseDTO>('/api/v1/clientes', payload, {
      requiresAuth: false,
    });
    return data;
  },

  /**
   * POST /auth/register
   * Paso 2 del registro disponible en la API: Asociación de credenciales (username/password) al clienteId.
   */
  async registrarUsuario(payload: RegisterRequestDTO): Promise<UsuarioResponseDTO> {
    const { data } = await httpClient.post<UsuarioResponseDTO>('/auth/register', payload, {
      requiresAuth: false,
    });
    return data;
  },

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
