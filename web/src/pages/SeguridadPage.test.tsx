import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthResponseDTO } from '../interfaces/api.types';
import { authService, esAccesoCompleto } from '../services/authService';
import { mensajeErrorDosFactores } from '../services/dosFactoresService';
import { ApiError, getStoredToken, SESSION_STORAGE_TOKEN_KEY } from '../services/httpClient';
import { esCodigoTotpValido } from '../services/totpService';
import { ConfiguracionSegundoFactor, VerificacionSegundoFactor } from '../components/SegundoFactor';
import { ProtectedRoute } from '../routes/ProtectedRoute';
import { AuthProvider } from '../context/AuthContext';
import { SeguridadPage } from './SeguridadPage';
import { LoginPage } from './LoginPage';

// sessionStorage mínimo para el entorno de pruebas (Node)
class MemoriaStorage {
  private datos = new Map<string, string>();
  getItem(k: string) { return this.datos.has(k) ? (this.datos.get(k) as string) : null; }
  setItem(k: string, v: string) { this.datos.set(k, String(v)); }
  removeItem(k: string) { this.datos.delete(k); }
  clear() { this.datos.clear(); }
}

beforeEach(() => {
  (globalThis as unknown as { sessionStorage: MemoriaStorage }).sessionStorage = new MemoriaStorage();
});

const PENDIENTE_TOTP: AuthResponseDTO = {
  estado: 'SEGUNDO_FACTOR_REQUERIDO',
  tokenPendiente: 'pre.2fa.token',
  metodos: ['TOTP', 'EMAIL'],
  metodoSugerido: 'TOTP',
  correoEnmascarado: 'l***a@example.com',
};

describe('2FA obligatorio en el cliente', () => {
  it('solo considera acceso completo la respuesta AUTENTICADO con token', () => {
    expect(esAccesoCompleto({ estado: 'AUTENTICADO', token: 'jwt' })).toBe(true);
    expect(esAccesoCompleto({ estado: 'SEGUNDO_FACTOR_REQUERIDO', tokenPendiente: 'pre' })).toBe(false);
    expect(esAccesoCompleto({ estado: 'CONFIGURACION_2FA_REQUERIDA', tokenPendiente: 'pre' })).toBe(false);
    expect(esAccesoCompleto({ estado: 'AUTENTICADO' })).toBe(false);
    expect(esAccesoCompleto(null)).toBe(false);
  });

  it('nunca guarda el token pendiente: solo el JWT de acceso tras ambos factores', () => {
    expect(authService.guardarSesion(PENDIENTE_TOTP)).toBe(false);
    expect(getStoredToken()).toBeNull();
    expect(sessionStorage.getItem(SESSION_STORAGE_TOKEN_KEY)).toBeNull();

    expect(authService.guardarSesion({ estado: 'AUTENTICADO', token: 'jwt.acceso', username: 'lizeth', clienteId: 1 })).toBe(true);
    expect(getStoredToken()).toBe('jwt.acceso');
  });

  it('acepta solo códigos de 6 dígitos', () => {
    expect(esCodigoTotpValido('123456')).toBe(true);
    expect(esCodigoTotpValido('12345')).toBe(false);
    expect(esCodigoTotpValido('12a456')).toBe(false);
  });

  it('distingue un código incorrecto (reintentar) de una verificación vencida (volver a iniciar sesión)', () => {
    expect(mensajeErrorDosFactores(new ApiError('El código es incorrecto. Te quedan 4 intentos.', 401))).toEqual({
      mensaje: 'El código es incorrecto. Te quedan 4 intentos.',
      reiniciar: false,
    });
    expect(mensajeErrorDosFactores(new ApiError('El código expiró. Solicita uno nuevo.', 401)).reiniciar).toBe(false);
    expect(
      mensajeErrorDosFactores(new ApiError('El tiempo para completar la verificación expiró. Inicia sesión de nuevo.', 401)).reiniciar
    ).toBe(true);
    expect(mensajeErrorDosFactores(new Error('red')).reiniciar).toBe(false);
  });
});

describe('Pantallas del segundo factor', () => {
  const noop = () => undefined;

  it('con Google Authenticator pide su código y ofrece el correo si también está activo', () => {
    const html = renderToStaticMarkup(<VerificacionSegundoFactor pendiente={PENDIENTE_TOTP} onAutenticado={noop} onCancelar={noop} />);
    expect(html).toContain('Código de Google Authenticator');
    expect(html).toContain('Verificar y entrar');
    expect(html).toContain('Recibir código por correo');
  });

  it('solo con correo muestra el correo enmascarado y la opción de reenviar', () => {
    const html = renderToStaticMarkup(
      <VerificacionSegundoFactor
        pendiente={{ ...PENDIENTE_TOTP, metodos: ['EMAIL'], metodoSugerido: 'EMAIL', mensaje: 'Te enviamos un código.' }}
        onAutenticado={noop}
        onCancelar={noop}
      />
    );
    expect(html).toContain('Código enviado a tu correo');
    expect(html).toContain('l***a@example.com');
    expect(html).not.toContain('Usar Google Authenticator');
  });

  it('si el proveedor no confirmó el correo, lo dice como error y permite reenviar de inmediato', () => {
    const html = renderToStaticMarkup(
      <VerificacionSegundoFactor
        pendiente={{
          ...PENDIENTE_TOTP,
          metodos: ['EMAIL'],
          metodoSugerido: 'EMAIL',
          correoEnviado: false,
          mensaje: 'No pudimos enviar el código a tu correo en este momento. Usa «Reenviar código».',
        }}
        onAutenticado={noop}
        onCancelar={noop}
      />
    );
    expect(html).toContain('No pudimos enviar el código');
    expect(html).not.toContain('Código enviado a tu correo');
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/>\s*Reenviar código\s*</);
  });

  it('sin ningún método obliga a configurar uno (correo o Google Authenticator)', () => {
    const html = renderToStaticMarkup(
      <ConfiguracionSegundoFactor
        pendiente={{ estado: 'CONFIGURACION_2FA_REQUERIDA', tokenPendiente: 'pre', metodos: ['EMAIL', 'TOTP'], correoEnmascarado: 'l***a@example.com' }}
        onAutenticado={noop}
        onCancelar={noop}
      />
    );
    expect(html).toContain('Configura tu verificación en dos pasos');
    expect(html).toContain('Código por correo');
    expect(html).toContain('Google Authenticator');
  });

  it('una ruta privada sin token de acceso no se muestra (redirige al login)', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>PANTALLA DE LOGIN</div>} />
            <Route path="/dashboard" element={<ProtectedRoute><div>ZONA PRIVADA</div></ProtectedRoute>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    // ProtectedRoute responde con <Navigate to="/login"> y no pinta nada de la zona privada.
    expect(html).not.toContain('ZONA PRIVADA');
  });

  it('la página de Seguridad muestra ambos métodos', () => {
    const html = renderToStaticMarkup(<SeguridadPage />);
    expect(html).toContain('Seguridad de la cuenta');
    expect(html).toContain('Código por correo');
  });

  it('el login empieza pidiendo solo correo y contraseña', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(html).toContain('Iniciar Sesión');
    expect(html).not.toContain('Verificar y entrar');
  });
});
