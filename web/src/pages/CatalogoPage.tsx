import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  FolderOpen,
  Info,
  RefreshCw,
  Search,
  Tag,
} from 'lucide-react';
import { useCatalogo } from '../hooks/useCatalogo';
import { ProductoDto } from '../interfaces/api.types';
import { formatCurrency, getCategoryLabel } from '../utils/formatters';
import { ProviderAvatar } from '../components/ProviderAvatar';
import { SkeletonGrid } from '../components/SkeletonCard';

export const CatalogoPage: React.FC = () => {
  const {
    productosFiltrados,
    categorias,
    status,
    mensajeApi,
    errorMessage,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    recargar,
    sincronizar,
  } = useCatalogo();

  const navigate = useNavigate();

  // Organización visual por categorías
  const gruposPorCategoria = useMemo(() => {
    const groups = new Map<string, { label: string; items: ProductoDto[] }>();
    for (const item of productosFiltrados) {
      const catId = (item.idCatTipoServicio || item.tipoFront || '0').trim() || '0';
      const label = getCategoryLabel(item.idCatTipoServicio, item.tipoFront);
      const existing = groups.get(catId);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(catId, { label, items: [item] });
      }
    }
    return Array.from(groups.entries());
  }, [productosFiltrados]);

  const handleSelect = (producto: ProductoDto) => {
    navigate('/pagar', { state: { selectedProduct: producto } });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Encabezado */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800 }}>Catálogo de Servicios Gesto Pago</h1>
          <p style={{ fontSize: 13.5, color: 'var(--gp-text-secondary)' }}>
            Catálogo obtenido dinámicamente de <code>GET /api/v1/gestopago/productos</code>
            {mensajeApi ? ` • ${mensajeApi}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={recargar}
            disabled={status === 'loading'}
          >
            <RefreshCw size={15} />
            <span>Actualizar</span>
          </button>
          <button
            type="button"
            className="btn btn-navy"
            onClick={sincronizar}
            disabled={status === 'loading'}
            title="Invoca POST /api/v1/gestopago/sincronizar"
          >
            <RefreshCw size={15} />
            <span>Sincronizar con Carrier</span>
          </button>
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros por Categoría */}
      <div className="gp-card" style={{ padding: 18 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 14,
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={17}
              color="#778397"
              style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 38 }}
              placeholder="Buscar por proveedor, producto, ID de servicio o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Tag size={17} color="#778397" style={{ flexShrink: 0 }} />
            <select
              className="form-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filtrar por categoría"
            >
              <option value="ALL">Todas las categorías ({categorias.reduce((a, b) => a + b.count, 0)})</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label} ({cat.count})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Píldoras de filtro rápido */}
        {categorias.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            <button
              type="button"
              className={`btn ${selectedCategory === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '5px 12px', fontSize: 12 }}
              onClick={() => setSelectedCategory('ALL')}
            >
              Todos
            </button>
            {categorias.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`btn ${selectedCategory === cat.id ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Estados de Interfaz: Cargando, Error, Vacío o Datos */}
      {status === 'loading' && <SkeletonGrid count={6} />}

      {status === 'error' && (
        <div className="gp-card" style={{ textAlign: 'center', padding: 36 }}>
          <AlertCircle size={40} color="var(--gp-danger)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
            Error al cargar el catálogo
          </h3>
          <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)', marginBottom: 18 }}>
            {errorMessage}
          </p>
          <button type="button" className="btn btn-primary" onClick={recargar}>
            Reintentar consulta
          </button>
        </div>
      )}

      {(status === 'empty' || (status === 'success' && productosFiltrados.length === 0)) && (
        <div className="gp-card" style={{ textAlign: 'center', padding: 40 }}>
          <FolderOpen size={42} color="var(--gp-text-secondary)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
            No se encontraron servicios
          </h3>
          <p style={{ fontSize: 14, color: 'var(--gp-text-secondary)', marginBottom: 16 }}>
            {searchQuery || selectedCategory !== 'ALL'
              ? 'Ningún servicio coincide con la búsqueda o categoría seleccionada.'
              : 'El catálogo devuelto por la API se encuentra vacío.'}
          </p>
          {(searchQuery || selectedCategory !== 'ALL') && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {status === 'success' &&
        gruposPorCategoria.map(([catId, group]) => (
          <section key={catId} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid var(--gp-border)',
                paddingBottom: 8,
              }}
            >
              <h2 style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--gp-navy)' }}>
                {group.label}
              </h2>
              <span className="badge badge-info">{group.items.length} servicios</span>
            </div>

            <div className="catalog-grid">
              {group.items.map((item) => (
                <article
                  key={`${item.idServicio}-${item.idProducto}`}
                  className="gp-card gp-card-interactive"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }}>
                      <ProviderAvatar servicio={item.servicio} size={46} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: 'var(--gp-primary)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                          }}
                        >
                          {item.servicio}
                        </span>
                        <h3
                          style={{
                            fontSize: 15.5,
                            fontWeight: 800,
                            color: 'var(--gp-text-main)',
                            lineHeight: 1.3,
                          }}
                        >
                          {item.producto}
                        </h3>
                        <div style={{ fontSize: 11.5, color: 'var(--gp-text-secondary)', marginTop: 2 }}>
                          Servicio #{item.idServicio} • Producto #{item.idProducto}
                        </div>
                      </div>
                    </div>

                    {item.legend ? (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--gp-text-secondary)',
                          backgroundColor: 'var(--gp-bg)',
                          padding: '8px 10px',
                          borderRadius: 8,
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 6,
                        }}
                      >
                        <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{item.legend}</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12.5, color: 'var(--gp-text-secondary)' }}>
                        Tipo Front: {item.tipoFront || '0'} • Ref: {item.tipoReferencia || 'General'}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 12,
                      borderTop: '1px solid var(--gp-border)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--gp-text-secondary)' }}>Importe</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--gp-navy)' }}>
                        {item.precio > 0 ? formatCurrency(item.precio) : 'Monto Variable'}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleSelect(item)}
                    >
                      <span>Seleccionar</span>
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
};
