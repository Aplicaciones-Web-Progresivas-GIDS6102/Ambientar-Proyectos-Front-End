import React from 'react';
import { getInitials } from '../utils/formatters';

interface ProviderAvatarProps {
  servicio: string;
  logoUrl?: string;
  size?: number;
}

/**
 * Muestra el logotipo oficial si la API lo provee.
 * Si la API no incluye campo de imagen (como en ProductoDto actual),
 * renderiza un monograma corporativo limpio con las iniciales reales del proveedor,
 * cumpliendo la regla de NO inventar logotipos falsos para proveedores reales.
 */
export const ProviderAvatar: React.FC<ProviderAvatarProps> = ({
  servicio,
  logoUrl,
  size = 44,
}) => {
  const initials = getInitials(servicio);

  if (logoUrl && logoUrl.trim().startsWith('http')) {
    return (
      <img
        src={logoUrl}
        alt={`Proveedor ${servicio}`}
        style={{
          width: size,
          height: size,
          borderRadius: 10,
          objectFit: 'contain',
          border: '1px solid var(--gp-border)',
          backgroundColor: '#FFFFFF',
          padding: 4,
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      aria-label={`Identificador visual de ${servicio}`}
      style={{
        width: size,
        height: size,
        borderRadius: 10,
        backgroundColor: 'var(--gp-light-blue)',
        color: 'var(--gp-primary)',
        border: '1px solid rgba(23, 105, 170, 0.22)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: Math.round(size * 0.36),
        letterSpacing: '0.5px',
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
};
