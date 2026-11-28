import { ProductoDto } from '../interfaces/api.types';

export interface ReferenceValidationResult {
  valid: boolean;
  error?: string;
  telefono?: string;
  referencia?: string;
  montoNumero?: number;
}

/**
 * Valida la referencia/teléfono y el monto respetando exactamente las reglas de:
 * - Solicitud2FARequestDTO
 * - PagoServicioRequest
 * - ProductoDto (precio fijo si precio > 0, o variable si precio === 0)
 */
export function validatePaymentInput(
  producto: ProductoDto,
  rawInput: string,
  rawMonto: string,
  numCuenta: string
): ReferenceValidationResult {
  const cleanAccount = (numCuenta || '').trim();
  if (!/^\d{10,20}$/.test(cleanAccount)) {
    return {
      valid: false,
      error: 'Seleccione una cuenta bancaria válida (10 a 20 dígitos numéricos).',
    };
  }

  const input = (rawInput || '').trim();
  if (!input) {
    return {
      valid: false,
      error: 'Debe ingresar el número telefónico o referencia del servicio.',
    };
  }

  if (input.length > 50) {
    return {
      valid: false,
      error: 'La referencia admite máximo 50 caracteres.',
    };
  }

  // En PagoServicioRequest:
  // telefono: ^\d{10}$
  // referencia: ^[A-Za-z0-9-]+$ (max 50)
  // Si el usuario ingresa exactamente 10 dígitos numéricos, cumple tanto telefono como referencia;
  // si tiene otra longitud o contiene letras/guiones, se valida contra el patrón de referencia.
  let telefono: string | undefined;
  let referencia: string | undefined;

  if (/^\d{10}$/.test(input)) {
    telefono = input;
    referencia = input;
  } else if (/^[A-Za-z0-9-]+$/.test(input)) {
    if (input.length < 4) {
      return {
        valid: false,
        error: 'La referencia debe contener al menos 4 caracteres alfanuméricos.',
      };
    }
    referencia = input;
  } else {
    return {
      valid: false,
      error:
        'Formato inválido. Ingrese un teléfono de 10 dígitos o una referencia alfanumérica (solo letras, números y guiones, sin espacios).',
    };
  }

  const fixedPrice = producto.precio && producto.precio > 0 ? Number(producto.precio) : null;
  const parsedMonto = fixedPrice !== null ? fixedPrice : Number(rawMonto);

  if (Number.isNaN(parsedMonto) || parsedMonto < 0.01) {
    return {
      valid: false,
      error: 'El monto debe ser mayor a $0.00 MXN.',
    };
  }

  if (fixedPrice !== null && Math.abs(parsedMonto - fixedPrice) > 0.001) {
    return {
      valid: false,
      error: `Este producto tiene un importe fijo de $${fixedPrice.toFixed(2)} MXN establecido en el catálogo.`,
    };
  }

  return {
    valid: true,
    telefono,
    referencia,
    montoNumero: Number(parsedMonto.toFixed(2)),
  };
}
