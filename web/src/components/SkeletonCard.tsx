import React from 'react';

export const SkeletonGrid: React.FC<{ count?: number }> = ({ count = 6 }) => {
  return (
    <div className="catalog-grid" aria-busy="true" aria-label="Cargando elementos">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="gp-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="skeleton" style={{ width: 44, height: 44, borderRadius: 10 }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="skeleton" style={{ width: '55%', height: 14 }} />
              <div className="skeleton" style={{ width: '80%', height: 18 }} />
            </div>
          </div>
          <div className="skeleton" style={{ width: '100%', height: 14 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
            <div className="skeleton" style={{ width: 80, height: 22 }} />
            <div className="skeleton" style={{ width: 110, height: 36, borderRadius: 8 }} />
          </div>
        </div>
      ))}
    </div>
  );
};
