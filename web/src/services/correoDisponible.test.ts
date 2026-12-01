import { afterEach, describe, expect, it, vi } from 'vitest';
import { httpClient } from './httpClient';
import { registroService } from './registroService';
import { MENSAJE_CORREO_REGISTRADO, normalizarCorreo } from '../utils/registroValidators';

describe('Disponibilidad del correo en el registro', () => {
  afterEach(() => vi.restoreAllMocks());

  it('consulta el endpoint público y devuelve solo disponible/no disponible', async () => {
    const post = vi
      .spyOn(httpClient, 'post')
      .mockResolvedValueOnce({ data: { codigo: 0, mensaje: 'x', data: { disponible: false } } } as never)
      .mockResolvedValueOnce({ data: { codigo: 0, mensaje: 'x', data: { disponible: true } } } as never);

    expect(await registroService.correoDisponible('ana@correo.com')).toBe(false);
    expect(await registroService.correoDisponible('nuevo@correo.com')).toBe(true);
    expect(post).toHaveBeenNthCalledWith(1, '/api/v1/registro/correo/disponibilidad', { correo: 'ana@correo.com' }, {
      requiresAuth: false,
    });
  });

  it('normaliza el correo igual que al registrar y usa el mismo mensaje que el backend', () => {
    expect(normalizarCorreo('  Ana@Correo.COM ')).toBe('ana@correo.com');
    expect(MENSAJE_CORREO_REGISTRADO).toBe('Este correo ya está registrado. Usa otro correo o inicia sesión.');
  });
});
