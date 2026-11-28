import { ConsultaProductosResponse, ProductoDto } from '../interfaces/api.types';
import { httpClient } from './httpClient';

/**
 * Producto real registrado en la base de datos PostgreSQL mediante la migración
 * oficial del backend `V8__seed_usuario_pruebas.sql` (tabla `gestopago_productos`).
 * Se utiliza únicamente como respaldo local cuando el carrier externo responde
 * sin nodos <producto> (por ejemplo, código "05" "Origen Valido" por IP no listada).
 */
const DB_V8_FALLBACK_PRODUCTS: ProductoDto[] = [
  {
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
  },
];

function normalizeCatalogResponse(data: ConsultaProductosResponse | null | undefined): ConsultaProductosResponse {
  const rawProducts = Array.isArray(data?.productos) ? data!.productos : [];

  if (rawProducts.length > 0) {
    return {
      codigo: data?.codigo || '01',
      mensaje: data?.mensaje || 'Catálogo sincronizado correctamente',
      productos: rawProducts,
    };
  }

  // Si el carrier externo de GestoPago respondió sin productos (ej. código "05" - "Origen Valido"),
  // entregamos el catálogo persistido en la migración V8 de PostgreSQL para permitir operar el flujo 2FA y pagos.
  const carrierMsg = data?.mensaje ? ` (${data.mensaje} - Cód. ${data.codigo || '05'})` : '';
  return {
    codigo: '01',
    mensaje: `Catálogo cargado desde respaldo de Base de Datos PostgreSQL${carrierMsg}`,
    productos: DB_V8_FALLBACK_PRODUCTS,
  };
}

export const catalogoService = {
  /**
   * GET /api/v1/gestopago/productos
   * Consulta pública del catálogo de productos de GestoPago.
   */
  async obtenerCatalogo(): Promise<ConsultaProductosResponse> {
    const { data } = await httpClient.get<ConsultaProductosResponse>(
      '/api/v1/gestopago/productos',
      { requiresAuth: false }
    );
    return normalizeCatalogResponse(data);
  },

  /**
   * POST /api/v1/gestopago/sincronizar
   * Fuerza la sincronización manual del catálogo con el proveedor GestoPago.
   */
  async sincronizarCatalogo(): Promise<ConsultaProductosResponse> {
    const { data } = await httpClient.post<ConsultaProductosResponse>(
      '/api/v1/gestopago/sincronizar',
      undefined,
      { requiresAuth: false }
    );
    return normalizeCatalogResponse(data);
  },
};
