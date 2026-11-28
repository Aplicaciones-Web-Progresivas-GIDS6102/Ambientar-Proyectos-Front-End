import { describe, expect, it } from 'vitest';
import { validatePaymentInput } from './validators';
import { formatCurrency, getCategoryLabel, getInitials } from './formatters';
import { ProductoDto } from '../interfaces/api.types';

const sampleProductFixed: ProductoDto = {
  servicio: 'ABIB',
  producto: 'ABIB 100',
  idServicio: '2284',
  idProducto: '14302',
  idCatTipoServicio: '13',
  tipoFront: '1',
  hasDigitoVerificador: false,
  precio: 100.0,
  showAyuda: false,
  tipoReferencia: 'a',
  legend: 'Pago telefónico ABIB 100',
};

describe('Validaciones y formateadores GESTO PAGO Web', () => {
  it('valida correctamente una referencia telefónica de 10 dígitos y monto fijo del catálogo', () => {
    const res = validatePaymentInput(sampleProductFixed, '4771234567', '100', '4000123456');
    expect(res.valid).toBe(true);
    expect(res.telefono).toBe('4771234567');
    expect(res.referencia).toBe('4771234567');
    expect(res.montoNumero).toBe(100);
  });

  it('rechaza referencias con caracteres especiales no permitidos por PagoServicioRequest', () => {
    const res = validatePaymentInput(sampleProductFixed, 'REF#$%@!', '100', '4000123456');
    expect(res.valid).toBe(false);
    expect(res.error).toBeDefined();
  });

  it('rechaza números de cuenta con menos de 10 dígitos', () => {
    const res = validatePaymentInput(sampleProductFixed, '4771234567', '100', '12345');
    expect(res.valid).toBe(false);
  });

  it('formatea importes y categorías de forma consistente', () => {
    expect(formatCurrency(2500, 'MXN')).toContain('2,500.00');
    expect(getInitials('Gesto Pago')).toBe('GP');
    expect(getCategoryLabel('13')).toContain('Cat. 13');
  });
});
