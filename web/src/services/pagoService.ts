import {
  GenericResponse,
  PagoServicioRequest,
  PagoServicioResponse,
  Solicitud2FARequestDTO,
  Solicitud2FAResponseData,
  TransaccionRegistro,
} from '../interfaces/api.types';
import { httpClient } from './httpClient';

const HISTORIAL_STORAGE_PREFIX = 'gp_tx_history_user_';

export const pagoService = {
  /**
   * POST /api/v1/gestopago/pagos/solicitar-2fa
   * Etapa 3 del flujo de pago:
   * - Verifica en el backend que la cuenta exista, esté activa y pertenezca al usuario autenticado.
   * - Verifica que idServicio e idProducto correspondan a un servicio válido del catálogo GestoPago.
   * - Verifica que el monto coincida con el precio del producto y que exista saldo disponible.
   * - Genera y envía el código OTP de 6 dígitos al correo registrado del titular vía Brevo.
   */
  async verificarYEnviar2FA(
    payload: Solicitud2FARequestDTO
  ): Promise<GenericResponse<Solicitud2FAResponseData>> {
    const { data } = await httpClient.post<GenericResponse<Solicitud2FAResponseData>>(
      '/api/v1/gestopago/pagos/solicitar-2fa',
      payload
    );
    return data;
  },

  /**
   * POST /api/v1/gestopago/pagos
   * Etapa 4 y 5 del flujo de pago:
   * Ejecuta el cargo con validación de código 2FA y cifrado AES hacia sendTx.do.
   * Maneja explícitamente:
   * - HTTP 200 (codigo 0, estado APLICADO)
   * - HTTP 202 (codigo 82, estado PENDIENTE_CONFIRMACION)
   * - HTTP 422 (codigo 422, estado RECHAZADO)
   */
  async procesarPago(
    payload: PagoServicioRequest
  ): Promise<{ httpStatus: number; response: GenericResponse<PagoServicioResponse> }> {
    const { status, data } = await httpClient.post<GenericResponse<PagoServicioResponse>>(
      '/api/v1/gestopago/pagos',
      payload,
      {
        timeoutMs: httpClient.PAYMENT_TIMEOUT_MS,
        allowStatuses: [200, 202, 422],
      }
    );

    if (status === 422 && (!data || !data.data || !data.data.estado)) {
      throw new Error(data?.mensaje || 'No fue posible procesar el pago.');
    }

    return { httpStatus: status, response: data };
  },

  /**
   * POST /api/v1/gestopago/pagos/confirmar/{upc}
   * Concilia una transacción pendiente consultando confirmTx.do en el backend.
   */
  async conciliarTransaccion(upc: string): Promise<GenericResponse<PagoServicioResponse>> {
    const { data } = await httpClient.post<GenericResponse<PagoServicioResponse>>(
      `/api/v1/gestopago/pagos/confirmar/${encodeURIComponent(upc)}`
    );
    return data;
  },

  /**
   * Obtiene el historial de operaciones reales ejecutadas por el usuario autenticado.
   * No invoca GET /api/v1/gestopago/pagos/historial a menos que VITE_ENABLE_BACKEND_HISTORY_ENDPOINT='true'
   * para evitar errores 404 en la consola del navegador mientras ese endpoint GET no exista en GestoPagoPagoController.
   */
  async obtenerHistorialUsuario(
    clienteId: number,
    username: string
  ): Promise<{
    transacciones: TransaccionRegistro[];
    backendEndpointAvailable: boolean;
  }> {
    const localItems = this.obtenerRegistrosLocalesUsuario(clienteId, username);

    if (import.meta.env.VITE_ENABLE_BACKEND_HISTORY_ENDPOINT === 'true') {
      try {
        const { data } = await httpClient.get<TransaccionRegistro[]>(
          '/api/v1/gestopago/pagos/historial'
        );
        if (Array.isArray(data)) {
          return {
            transacciones: data,
            backendEndpointAvailable: true,
          };
        }
      } catch {
        // Fallback a registros reales locales
      }
    }

    return {
      transacciones: localItems,
      backendEndpointAvailable: false,
    };
  },

  guardarTransaccionRealUsuario(tx: TransaccionRegistro): void {
    try {
      const key = `${HISTORIAL_STORAGE_PREFIX}${tx.clienteId}_${tx.username}`;
      const actual = this.obtenerRegistrosLocalesUsuario(tx.clienteId, tx.username);
      const index = actual.findIndex((item) => item.upc === tx.upc);
      if (index >= 0) {
        actual[index] = tx;
      } else {
        actual.unshift(tx);
      }
      localStorage.setItem(key, JSON.stringify(actual));
    } catch {
      // Ignorar errores de almacenamiento
    }
  },

  obtenerRegistrosLocalesUsuario(clienteId: number, username: string): TransaccionRegistro[] {
    try {
      const key = `${HISTORIAL_STORAGE_PREFIX}${clienteId}_${username}`;
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
};
