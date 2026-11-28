/**
 * Capa centralizada HTTP para GESTO PAGO.
 * - Maneja GET, POST, PUT, PATCH, DELETE.
 * - Serialización y deserialización JSON segura.
 * - Timeout configurable con AbortController.
 * - Inyección automática de Bearer Token desde almacenamiento seguro de sesión.
 * - Interceptación de HTTP 401 (Sesión expirada por inactividad de 5 min o token inválido) y disparo de evento global.
 * - No registra tokens ni contraseñas en consola.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const DEFAULT_TIMEOUT_MS = 30000;
const PAYMENT_TIMEOUT_MS = 68000; // El backend tiene read-timeout de 65s para sendTx.do

export const SESSION_STORAGE_TOKEN_KEY = 'gp_auth_token';
export const SESSION_STORAGE_USER_KEY = 'gp_auth_user';
export const SESSION_EXPIRED_EVENT = 'gp:session-expired';

export class ApiError extends Error {
  public readonly status: number;
  public readonly codigo?: number | string;
  public readonly rawBody?: unknown;

  constructor(message: string, status: number, codigo?: number | string, rawBody?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.codigo = codigo;
    this.rawBody = rawBody;
  }
}

export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_STORAGE_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      sessionStorage.setItem(SESSION_STORAGE_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_TOKEN_KEY);
    }
  } catch {
    // Ignorar errores de acceso a storage
  }
}

export interface RequestOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  requiresAuth?: boolean;
  allowStatuses?: number[];
}

export interface HttpResponseEnvelope<T> {
  status: number;
  data: T;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  endpoint: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<HttpResponseEnvelope<T>> {
  const {
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    requiresAuth = true,
    allowStatuses = [],
  } = options;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (requiresAuth) {
    const token = getStoredToken();
    if (token) {
      requestHeaders['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }
  }

  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  try {
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    window.clearTimeout(timer);

    const contentType = response.headers.get('content-type') || '';
    let parsed: unknown = null;

    if (response.status !== 204) {
      const text = await response.text();
      if (text) {
        if (contentType.includes('application/json') || text.trim().startsWith('{') || text.trim().startsWith('[')) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        } else {
          parsed = text;
        }
      }
    }

    const isAllowedStatus = response.ok || allowStatuses.includes(response.status);

    if (!isAllowedStatus) {
      const errObj = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>;
      const serverMessage =
        typeof errObj.mensaje === 'string'
          ? errObj.mensaje
          : typeof errObj.message === 'string'
          ? errObj.message
          : null;
      const codigo =
        typeof errObj.codigo === 'number' || typeof errObj.codigo === 'string'
          ? errObj.codigo
          : response.status;

      // Manejo de sesión expirada (401 en rutas autenticadas, excepto cuando es error de código 2FA o login)
      const isLoginEndpoint = endpoint.startsWith('/auth/login');
      const is2FaRejection =
        endpoint.includes('/gestopago/pagos') &&
        serverMessage &&
        serverMessage.toLowerCase().includes('segunda autenticación');

      if (response.status === 401 && requiresAuth && !isLoginEndpoint && !is2FaRejection) {
        window.dispatchEvent(
          new CustomEvent(SESSION_EXPIRED_EVENT, {
            detail: {
              message:
                serverMessage || 'Su sesión ha expirado por inactividad. Por favor inicie sesión nuevamente.',
            },
          })
        );
      }

      throw new ApiError(
        serverMessage || getDefaultHttpErrorMessage(response.status),
        response.status,
        codigo,
        parsed
      );
    }

    return {
      status: response.status,
      data: parsed as T,
    };
  } catch (error) {
    window.clearTimeout(timer);

    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(
        'Tiempo de espera agotado al comunicarse con el servidor. Verifique el estado antes de reintentar.',
        408,
        'TIMEOUT'
      );
    }

    throw new ApiError(
      'No fue posible conectar con el servidor de Gesto Pago. Verifique que el backend esté en ejecución en el puerto 8080.',
      0,
      'NETWORK_ERROR'
    );
  }
}

function getDefaultHttpErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Los datos enviados no cumplen con el formato requerido.';
    case 401:
      return 'No autorizado o sesión expirada.';
    case 403:
      return 'No cuenta con permisos para realizar esta operación.';
    case 404:
      return 'El recurso solicitado no fue encontrado.';
    case 409:
      return 'Conflicto: el registro o la operación ya existe.';
    case 422:
      return 'La operación no pudo ser procesada por reglas de negocio o rechazo del proveedor.';
    case 502:
    case 503:
      return 'El servicio externo de Gesto Pago no está disponible temporalmente.';
    default:
      return `Error del servidor (HTTP ${status}).`;
  }
}

export const httpClient = {
  get: <T>(endpoint: string, options?: RequestOptions) =>
    request<T>('GET', endpoint, undefined, options),
  post: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', endpoint, body, options),
  put: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', endpoint, body, options),
  patch: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', endpoint, body, options),
  delete: <T>(endpoint: string, options?: RequestOptions) =>
    request<T>('DELETE', endpoint, undefined, options),
  PAYMENT_TIMEOUT_MS,
};
