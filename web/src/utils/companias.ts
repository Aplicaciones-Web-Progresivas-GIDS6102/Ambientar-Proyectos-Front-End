import { ProductoDto } from '../interfaces/api.types';
import { getCategoryLabel } from './formatters';

export interface Compania {
  /** Clave estable de la compañía (nombre del servicio normalizado). */
  clave: string;
  nombre: string;
  categoria: string;
  productos: ProductoDto[];
  /** Precio fijo más bajo entre sus paquetes; undefined si todos son de importe variable. */
  precioDesde?: number;
}

export function claveCompania(servicio: string): string {
  return (servicio || '').trim().toUpperCase();
}

/**
 * Agrupa el catálogo de GestoPago por compañía (campo `servicio`) para elegir primero la compañía y
 * después el paquete o recarga. Los paquetes se ordenan por precio (los de importe variable al final).
 */
export function agruparPorCompania(productos: ProductoDto[]): Compania[] {
  const mapa = new Map<string, Compania>();
  for (const p of productos) {
    const clave = claveCompania(p.servicio);
    if (!clave) continue;
    let compania = mapa.get(clave);
    if (!compania) {
      compania = {
        clave,
        nombre: p.servicio.trim(),
        categoria: getCategoryLabel(p.idCatTipoServicio, p.tipoFront),
        productos: [],
      };
      mapa.set(clave, compania);
    }
    compania.productos.push(p);
  }
  const companias = Array.from(mapa.values());
  for (const c of companias) {
    c.productos.sort((a, b) => {
      const pa = a.precio > 0 ? a.precio : Number.POSITIVE_INFINITY;
      const pb = b.precio > 0 ? b.precio : Number.POSITIVE_INFINITY;
      return pa - pb || a.producto.localeCompare(b.producto, 'es');
    });
    const fijos = c.productos.filter((p) => p.precio > 0).map((p) => p.precio);
    c.precioDesde = fijos.length > 0 ? Math.min(...fijos) : undefined;
  }
  return companias.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Filtra compañías por texto (compañía o paquete) y por categoría ('ALL' = todas). */
export function filtrarCompanias(companias: Compania[], texto: string, categoria: string): Compania[] {
  const q = texto.trim().toLowerCase();
  return companias.filter((c) => {
    if (categoria !== 'ALL' && c.categoria !== categoria) return false;
    if (!q) return true;
    return c.nombre.toLowerCase().includes(q) || c.productos.some((p) => p.producto.toLowerCase().includes(q));
  });
}
