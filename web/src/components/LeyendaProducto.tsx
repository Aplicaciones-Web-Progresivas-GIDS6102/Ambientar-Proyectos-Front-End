import React from 'react';
import { LEYENDA_PRODUCTO } from '../utils/leyendaProducto';

/** Leyenda del producto en letra pequeña, con el mismo texto que el ticket PDF. */
export const LeyendaProducto: React.FC = () => (
  <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--gp-text-secondary)', display: 'grid', gap: 6 }}>
    {LEYENDA_PRODUCTO.map((bloque) => (
      <div key={bloque.titulo}>
        <div style={{ fontWeight: 700, color: 'var(--gp-text-main)' }}>{bloque.titulo}</div>
        {bloque.parrafos.map((p) => (
          <p key={p} style={{ margin: '2px 0 0' }}>
            {p}
          </p>
        ))}
      </div>
    ))}
  </div>
);
