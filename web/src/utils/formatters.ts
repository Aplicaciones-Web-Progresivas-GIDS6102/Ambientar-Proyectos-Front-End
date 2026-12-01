import { ProductoDto } from '../interfaces/api.types';

/**
 * Formatea importes monetarios en MXN con formato financiero claro.
 */
export function formatCurrency(amount: number | undefined | null, currency = 'MXN'): string {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) {
    return '$0.00 MXN';
  }
  return (
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount)) + ` ${currency}`
  );
}

/**
 * Formatea una fecha ISO 8601 en formato legible para México.
 */
export function formatDateTime(isoString?: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Obtiene las iniciales para el avatar del usuario o del proveedor (sin inventar logotipos falsos).
 */
export function getInitials(text: string): string {
  if (!text || !text.trim()) return 'GP';
  const words = text
    .trim()
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return text.slice(0, 2).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/**
 * Traduce el identificador de categoría (`idCatTipoServicio` o `tipoFront`) devuelto por GestoPago
 * en una etiqueta descriptiva para organizar el catálogo.
 */
/**
 * Aviso del final de una operación no realizada sobre el correo con la explicación. Solo afirma que se envió cuando el
 * backend lo confirmó (el proveedor de correo aceptó el mensaje).
 */
export function mensajeCorreoNoRealizada(correoEnviado?: boolean, correoEnmascarado?: string): string {
  if (correoEnviado === true) {
    return `Te enviamos un correo${correoEnmascarado ? ` a ${correoEnmascarado}` : ''} con la explicación y el detalle de la respuesta de GestoPago.`;
  }
  if (correoEnviado === false) {
    return 'No pudimos enviarte el correo con la explicación. El detalle de la respuesta de GestoPago está abajo y en el ticket.';
  }
  return 'El detalle de la respuesta de GestoPago está abajo y en el ticket.';
}

export function getCategoryLabel(idCatTipoServicio: string, tipoFront?: string): string {
  const cat = (idCatTipoServicio || '').trim();
  const map: Record<string, string> = {
    '1': 'Tiempo Aire y Telefonía',
    '2': 'Servicios del Hogar',
    '3': 'Televisión y Streaming',
    '4': 'Internet y Telecomunicaciones',
    '5': 'Agua y Saneamiento',
    '6': 'Energía y Gas',
    '7': 'Gobierno e Impuestos',
    '8': 'Financieros y Catálogo',
    '9': 'Peajes y Movilidad',
    '10': 'Entretenimiento y Pines',
    '13': 'Servicios y Telefonía Especializada',
  };
  if (cat && map[cat]) {
    return `${map[cat]} (Cat. ${cat})`;
  }
  if (cat) {
    return `Categoría ${cat}`;
  }
  if (tipoFront) {
    return `Tipo Front ${tipoFront}`;
  }
  return 'Servicios Generales';
}

/**
 * Determina según el contrato de GestoPago (`tipoFront` y `tipoReferencia`)
 * si el producto requiere capturar número telefónico (10 dígitos), referencia alfanumérica o ambos.
 */
export function getReferenceRequirement(producto: ProductoDto): {
  requiresPhone: boolean;
  requiresReference: boolean;
  referenceLabel: string;
  placeholder: string;
  helperText: string;
} {
  const tipoFront = (producto.tipoFront || '').trim();
  const tipoRef = (producto.tipoReferencia || '').trim().toLowerCase();

  // En GestoPago, tipoReferencia 'a' / 't' son recargas y planes de telefonía (Telcel, Movistar, Unefon, AT&T, MVNO...):
  // el dato es un teléfono de exactamente 10 dígitos, sin letras. Sin tipoReferencia, tipoFront '1' también es teléfono.
  // Los productos de referencia ('b', 'c', 'bc': servicios, tags...) conservan la referencia alfanumérica.
  const isPhoneBased = tipoRef === 'a' || tipoRef === 't' || (tipoRef === '' && tipoFront === '1');

  if (isPhoneBased) {
    return {
      requiresPhone: true,
      requiresReference: false,
      referenceLabel: 'Número telefónico (10 dígitos)',
      placeholder: 'Ej. 5512345678',
      helperText: 'Es una recarga o plan de telefonía: escribe solo los 10 dígitos de la línea, sin letras, espacios ni guiones.',
    };
  }

  return {
    requiresPhone: false,
    requiresReference: true,
    referenceLabel: 'Referencia o Número Telefónico del Servicio',
    placeholder: 'Ej. 4771234567 o REF-987654',
    helperText:
      producto.legend ||
      'Si ingresa 10 dígitos numéricos se enviará como teléfono/referencia; admite letras, números y guiones (máx. 50 caracteres).',
  };
}
