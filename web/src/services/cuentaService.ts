import { CuentaResponseDTO, SaldoDTO } from '../interfaces/api.types';
import { httpClient } from './httpClient';

export const cuentaService = {
  /**
   * GET /cuentas/cliente/{clienteId}
   * Obtiene las cuentas bancarias pertenecientes al cliente autenticado.
   */
  async obtenerCuentasPorCliente(clienteId: number): Promise<CuentaResponseDTO[]> {
    const { data } = await httpClient.get<CuentaResponseDTO[]>(`/cuentas/cliente/${clienteId}`);
    return Array.isArray(data) ? data : [];
  },

  /**
   * GET /cuentas/{numeroCuenta}
   * Obtiene el detalle de una cuenta bancaria específica.
   */
  async obtenerCuentaPorNumero(numeroCuenta: string): Promise<CuentaResponseDTO> {
    const { data } = await httpClient.get<CuentaResponseDTO>(`/cuentas/${encodeURIComponent(numeroCuenta)}`);
    return data;
  },

  /**
   * GET /cuentas/{numeroCuenta}/saldo
   * Consulta el saldo disponible y contable real desde el backend.
   */
  async obtenerSaldo(numeroCuenta: string): Promise<SaldoDTO> {
    const { data } = await httpClient.get<SaldoDTO>(
      `/cuentas/${encodeURIComponent(numeroCuenta)}/saldo`
    );
    return data;
  },
};
