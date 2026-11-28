import React from 'react';
import { CheckCircle2, Clock, HelpCircle, XCircle } from 'lucide-react';
import { EstadoPagoServicio } from '../interfaces/api.types';

interface StatusBadgeProps {
  estado?: EstadoPagoServicio | string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ estado }) => {
  const normalized = (estado || '').toUpperCase();

  if (normalized === 'APLICADO') {
    return (
      <span className="badge badge-success">
        <CheckCircle2 size={14} />
        Exitoso (Aplicado)
      </span>
    );
  }

  if (normalized === 'PENDIENTE_CONFIRMACION' || normalized === 'PENDIENTE') {
    return (
      <span className="badge badge-warning">
        <Clock size={14} />
        Pendiente de Confirmación
      </span>
    );
  }

  if (normalized === 'RECHAZADO') {
    return (
      <span className="badge badge-danger">
        <XCircle size={14} />
        Rechazado
      </span>
    );
  }

  return (
    <span className="badge badge-info">
      <HelpCircle size={14} />
      {estado || 'No confirmado'}
    </span>
  );
};
