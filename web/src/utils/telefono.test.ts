import { describe, expect, it } from 'vitest';
import { ProductoDto } from '../interfaces/api.types';
import { getReferenceRequirement } from './formatters';
import { analizarTelefono, errorTelefono, validatePaymentInput } from './validators';

function producto(extra: Partial<ProductoDto>): ProductoDto {
  return {
    servicio: 'Telcel',
    producto: 'Paquetes Amigo — Amigo Sin Limite $30',
    idServicio: '2',
    idProducto: '10',
    idCatTipoServicio: '2',
    tipoFront: '1',
    hasDigitoVerificador: false,
    precio: 30,
    showAyuda: true,
    tipoReferencia: 'a',
    legend: '',
    ...extra,
  };
}

const CUENTA = '4000743066';

describe('Recargas y planes de telefonía: solo teléfono de 10 dígitos', () => {
  it('los productos de tipo «a» (Telcel, Movistar, Unefon...) piden teléfono; los de referencia no', () => {
    expect(getReferenceRequirement(producto({ tipoReferencia: 'a' })).requiresPhone).toBe(true);
    expect(getReferenceRequirement(producto({ tipoReferencia: 't' })).requiresPhone).toBe(true);
    expect(getReferenceRequirement(producto({ tipoReferencia: '', tipoFront: '1' })).requiresPhone).toBe(true);
    // Servicios y tags con referencia (b, bc, c) conservan la referencia alfanumérica
    expect(getReferenceRequirement(producto({ tipoReferencia: 'b', tipoFront: '2' })).requiresPhone).toBe(false);
    expect(getReferenceRequirement(producto({ tipoReferencia: 'bc', tipoFront: '1' })).requiresPhone).toBe(false);
    const telcel = getReferenceRequirement(producto({}));
    expect(telcel.referenceLabel).toBe('Número telefónico (10 dígitos)');
    expect(telcel.helperText).toContain('sin letras');
  });

  it('el análisis en vivo descarta letras y símbolos, recorta a 10 y cuenta los dígitos que faltan', () => {
    expect(analizarTelefono('jaisskaba')).toMatchObject({ digitos: '', seDescartaron: true, faltan: 10, completo: false });
    expect(analizarTelefono('55 1234-5678')).toMatchObject({ digitos: '5512345678', seDescartaron: true, completo: true });
    expect(analizarTelefono('55123')).toMatchObject({ digitos: '55123', seDescartaron: false, faltan: 5 });
    expect(analizarTelefono('551234567890')).toMatchObject({ digitos: '5512345678', completo: true });
    expect(analizarTelefono('')).toMatchObject({ digitos: '', faltan: 10 });
  });

  it('los errores explican qué ocurre: letras, dígitos que faltan o que sobran', () => {
    expect(errorTelefono('')).toBe('Captura el número telefónico de 10 dígitos.');
    expect(errorTelefono('jaisskaba')).toContain('solo admite dígitos');
    expect(errorTelefono('55-1234-5678')).toContain('solo admite dígitos');
    expect(errorTelefono('55123')).toBe('Un teléfono tiene exactamente 10 dígitos; capturaste 5 (faltan 5).');
    expect(errorTelefono('551234567890')).toBe('Un teléfono tiene exactamente 10 dígitos; capturaste 12 (sobran 2).');
    expect(errorTelefono('5512345678')).toBeUndefined();
  });

  it('el pago a una recarga rechaza letras o longitudes incorrectas y acepta 10 dígitos', () => {
    const telcel = producto({});
    const letras = validatePaymentInput(telcel, 'jaisskaba', '30', CUENTA);
    expect(letras.valid).toBe(false);
    expect(letras.error).toContain('solo admite dígitos');
    expect(validatePaymentInput(telcel, '55123', '30', CUENTA).error).toContain('faltan 5');
    // Antes se aceptaban referencias alfanuméricas largas: ya no en una recarga
    expect(validatePaymentInput(telcel, 'REF-987654', '30', CUENTA).valid).toBe(false);

    const bien = validatePaymentInput(telcel, '5512345678', '30', CUENTA);
    expect(bien).toMatchObject({ valid: true, telefono: '5512345678', referencia: '5512345678' });
  });

  it('un servicio con referencia (no telefonía) sigue aceptando referencias alfanuméricas', () => {
    const servicio = producto({ servicio: 'CFE', tipoReferencia: 'b', tipoFront: '2', precio: 0 });
    expect(validatePaymentInput(servicio, 'REF-987654', '150', CUENTA)).toMatchObject({ valid: true, referencia: 'REF-987654' });
  });
});
