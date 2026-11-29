import { useCallback, useEffect, useState } from 'react';
import {
  EntidadFederativaDTO,
  EstadoCivilDTO,
  ProfesionDTO,
  RangoSalarialDTO,
} from '../interfaces/api.types';
import { registroService } from '../services/registroService';

export type EstadoCatalogo = 'loading' | 'success' | 'empty' | 'error';

export interface CatalogoRemoto<T> {
  datos: T[];
  estado: EstadoCatalogo;
  error: string | null;
  recargar: () => void;
}

function useCatalogoRemoto<T>(cargar: () => Promise<T[]>, mensajeError: string): CatalogoRemoto<T> {
  const [datos, setDatos] = useState<T[]>([]);
  const [estado, setEstado] = useState<EstadoCatalogo>('loading');
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado('loading');
    setError(null);
    cargar()
      .then((lista) => {
        if (!vigente) return;
        const items = Array.isArray(lista) ? lista : [];
        setDatos(items);
        setEstado(items.length > 0 ? 'success' : 'empty');
      })
      .catch((err: unknown) => {
        if (!vigente) return;
        setDatos([]);
        setEstado('error');
        setError(err instanceof Error ? err.message : mensajeError);
      });
    return () => {
      vigente = false;
    };
    // cargar es una función estable del servicio; intento fuerza la recarga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intento]);

  const recargar = useCallback(() => setIntento((n) => n + 1), []);
  return { datos, estado, error, recargar };
}

/** Catálogos del registro servidos por el backend (sin listas estáticas en el frontend). */
export function useCatalogosRegistro() {
  const profesiones = useCatalogoRemoto<ProfesionDTO>(
    registroService.obtenerProfesiones,
    'No fue posible cargar el catálogo de profesiones.'
  );
  const rangos = useCatalogoRemoto<RangoSalarialDTO>(
    registroService.obtenerRangosSalariales,
    'No fue posible cargar el tabulador salarial.'
  );
  const entidades = useCatalogoRemoto<EntidadFederativaDTO>(
    registroService.obtenerEntidades,
    'No fue posible cargar las entidades federativas.'
  );
  const estadosCiviles = useCatalogoRemoto<EstadoCivilDTO>(
    registroService.obtenerEstadosCiviles,
    'No fue posible cargar los estados civiles.'
  );
  return { profesiones, rangos, entidades, estadosCiviles };
}
