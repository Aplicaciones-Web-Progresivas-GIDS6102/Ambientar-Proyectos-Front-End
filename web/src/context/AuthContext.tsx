import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthResponseDTO, CuentaResponseDTO, LoginRequestDTO } from '../interfaces/api.types';
import { authService } from '../services/authService';
import { cuentaService } from '../services/cuentaService';
import {
  getStoredToken,
  SESSION_EXPIRED_EVENT,
  SESSION_STORAGE_USER_KEY,
} from '../services/httpClient';

export interface AuthUserSession {
  username: string;
  clienteId: number;
  tokenType: string;
  expiresInSeconds: number;
  loginAt?: string;
}

interface AuthContextValue {
  user: AuthUserSession | null;
  isAuthenticated: boolean;
  cuentas: CuentaResponseDTO[];
  cuentaActiva: CuentaResponseDTO | null;
  loadingCuentas: boolean;
  sessionExpiredMessage: string | null;
  /** Primer factor. Solo inicia la sesión si el backend devolvió estado AUTENTICADO. */
  login: (credentials: LoginRequestDTO) => Promise<AuthResponseDTO>;
  /** Completa el inicio de sesión con la respuesta AUTENTICADO del segundo factor. */
  completarLogin: (data: AuthResponseDTO) => boolean;
  logout: (reason?: string) => void;
  refreshCuentas: () => Promise<void>;
  selectCuenta: (numeroCuenta: string) => void;
  clearSessionExpiredMessage: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readInitialUser(): AuthUserSession | null {
  const token = getStoredToken();
  if (!token) return null;
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUserSession;
    if (parsed && parsed.username && parsed.clienteId) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUserSession | null>(() => readInitialUser());
  const [cuentas, setCuentas] = useState<CuentaResponseDTO[]>([]);
  const [cuentaActiva, setCuentaActiva] = useState<CuentaResponseDTO | null>(null);
  const [loadingCuentas, setLoadingCuentas] = useState<boolean>(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);

  const logout = useCallback((reason?: string) => {
    authService.logout();
    setUser(null);
    setCuentas([]);
    setCuentaActiva(null);
    if (reason) {
      setSessionExpiredMessage(reason);
    }
  }, []);

  const refreshCuentas = useCallback(async () => {
    if (!user?.clienteId) return;
    setLoadingCuentas(true);
    try {
      const lista = await cuentaService.obtenerCuentasPorCliente(user.clienteId);
      // Para cada cuenta obtenemos también su saldo actualizado en tiempo real si no viene poblado
      const enriquecidas = await Promise.all(
        lista.map(async (c) => {
          if (c.saldo && c.saldo.saldoDisponible !== undefined) {
            try {
              const saldoFresco = await cuentaService.obtenerSaldo(c.numeroCuenta);
              return { ...c, saldo: saldoFresco };
            } catch {
              return c;
            }
          }
          try {
            const saldo = await cuentaService.obtenerSaldo(c.numeroCuenta);
            return { ...c, saldo };
          } catch {
            return c;
          }
        })
      );
      setCuentas(enriquecidas);
      setCuentaActiva((prev) => {
        if (prev) {
          const found = enriquecidas.find((item) => item.numeroCuenta === prev.numeroCuenta);
          if (found) return found;
        }
        return enriquecidas[0] || null;
      });
    } catch {
      // Si la sesión expiró, el interceptor global dispara SESSION_EXPIRED_EVENT
    } finally {
      setLoadingCuentas(false);
    }
  }, [user?.clienteId]);

  useEffect(() => {
    if (user?.clienteId) {
      refreshCuentas();
    }
  }, [user?.clienteId, refreshCuentas]);

  useEffect(() => {
    const handleSessionExpired = (event: Event) => {
      const custom = event as CustomEvent<{ message?: string }>;
      const msg =
        custom.detail?.message ||
        'Su sesión ha expirado por inactividad (5 minutos). Inicie sesión nuevamente.';
      logout(msg);
    };

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, [logout]);

  const completarLogin = (data: AuthResponseDTO): boolean => {
    if (!authService.guardarSesion(data)) {
      return false;
    }
    setUser({
      username: data.username as string,
      clienteId: data.clienteId as number,
      tokenType: data.tokenType || 'Bearer',
      expiresInSeconds: data.expiresInSeconds ?? 0,
      loginAt: new Date().toISOString(),
    });
    return true;
  };

  const login = async (credentials: LoginRequestDTO): Promise<AuthResponseDTO> => {
    setSessionExpiredMessage(null);
    const data = await authService.login(credentials);
    completarLogin(data);
    return data;
  };

  const selectCuenta = (numeroCuenta: string) => {
    const found = cuentas.find((c) => c.numeroCuenta === numeroCuenta);
    if (found) {
      setCuentaActiva(found);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && getStoredToken()),
        cuentas,
        cuentaActiva,
        loadingCuentas,
        sessionExpiredMessage,
        login,
        completarLogin,
        logout,
        refreshCuentas,
        selectCuenta,
        clearSessionExpiredMessage: () => setSessionExpiredMessage(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de un AuthProvider');
  }
  return ctx;
}
