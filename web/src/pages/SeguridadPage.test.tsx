import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../services/httpClient';
import { esCodigoTotpValido, requiereCodigoTotp } from '../services/totpService';
import { SeguridadPage } from './SeguridadPage';
import { LoginPage } from './LoginPage';
import { AuthProvider } from '../context/AuthContext';

describe('Google Authenticator: reglas del cliente', () => {
  it('acepta solo códigos de exactamente 6 dígitos', () => {
    expect(esCodigoTotpValido('123456')).toBe(true);
    expect(esCodigoTotpValido('12345')).toBe(false);
    expect(esCodigoTotpValido('12345a')).toBe(false);
    expect(esCodigoTotpValido('1234567')).toBe(false);
  });

  it('detecta cuando el login pide el código (401 con totpRequerido)', () => {
    const pideCodigo = new ApiError('Se requiere el código de Google Authenticator (codigoTotp).', 401, 401, {
      codigo: 401,
      mensaje: 'Se requiere el código de Google Authenticator (codigoTotp).',
      data: { totpRequerido: true },
    });
    expect(requiereCodigoTotp(pideCodigo)).toBe(true);

    const credencialesMalas = new ApiError('Correo o contraseña incorrectos.', 401, 401, {
      codigo: 401,
      mensaje: 'Correo o contraseña incorrectos.',
    });
    expect(requiereCodigoTotp(credencialesMalas)).toBe(false);
    expect(requiereCodigoTotp(new Error('red'))).toBe(false);
    expect(requiereCodigoTotp(new ApiError('Conflicto', 409, 409, { data: { totpRequerido: true } }))).toBe(false);
  });
});

describe('Pantallas', () => {
  it('la página de Seguridad explica Google Authenticator y consulta el estado al abrir', () => {
    const html = renderToStaticMarkup(<SeguridadPage />);
    expect(html).toContain('Seguridad de la cuenta');
    expect(html).toContain('Google Authenticator');
    expect(html).toContain('Consultando tu configuración');
  });

  it('el login no pide el código de la app en el primer paso', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(html).toContain('Iniciar Sesión');
    expect(html).not.toContain('login-totp');
  });
});
