import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProductoDto, UiStatus } from '../interfaces/api.types';
import { catalogoService } from '../services/catalogoService';
import { getCategoryLabel } from '../utils/formatters';

export function useCatalogo() {
  const [productos, setProductos] = useState<ProductoDto[]>([]);
  const [status, setStatus] = useState<UiStatus>('idle');
  const [mensajeApi, setMensajeApi] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const cargarCatalogo = useCallback(async (forceSync = false) => {
    setStatus('loading');
    setErrorMessage(null);
    try {
      const resp = forceSync
        ? await catalogoService.sincronizarCatalogo()
        : await catalogoService.obtenerCatalogo();

      setMensajeApi(resp.mensaje || '');

      if (resp.codigo !== '01' && (!resp.productos || resp.productos.length === 0)) {
        setProductos([]);
        setStatus('error');
        setErrorMessage(resp.mensaje || 'No fue posible obtener el catálogo de servicios.');
        return;
      }

      const lista = resp.productos || [];
      setProductos(lista);
      setStatus(lista.length > 0 ? 'success' : 'empty');
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al consultar el catálogo de Gesto Pago.'
      );
    }
  }, []);

  useEffect(() => {
    cargarCatalogo(false);
  }, [cargarCatalogo]);

  const categorias = useMemo(() => {
    const map = new Map<string, { id: string; label: string; count: number }>();
    for (const p of productos) {
      const catId = (p.idCatTipoServicio || p.tipoFront || '0').trim() || '0';
      const existing = map.get(catId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(catId, {
          id: catId,
          label: getCategoryLabel(p.idCatTipoServicio, p.tipoFront),
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return productos.filter((p) => {
      const catId = (p.idCatTipoServicio || p.tipoFront || '0').trim() || '0';
      const matchesCat = selectedCategory === 'ALL' || catId === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.servicio.toLowerCase().includes(q) ||
        p.producto.toLowerCase().includes(q) ||
        p.idServicio.toLowerCase().includes(q) ||
        p.idProducto.toLowerCase().includes(q) ||
        (p.legend && p.legend.toLowerCase().includes(q))
      );
    });
  }, [productos, searchQuery, selectedCategory]);

  return {
    productos,
    productosFiltrados,
    categorias,
    status,
    mensajeApi,
    errorMessage,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    recargar: () => cargarCatalogo(false),
    sincronizar: () => cargarCatalogo(true),
  };
}
