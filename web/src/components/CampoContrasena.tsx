import React, { useState } from 'react';
import { Check, Eye, EyeOff, X } from 'lucide-react';
import { evaluarContrasena } from '../utils/passwordPolicy';

type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>;

/** Campo de contraseña con botón de ojo para mostrar u ocultar (oculto por defecto). */
export const InputContrasena: React.FC<InputProps> = ({ style, ...props }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <input {...props} type={visible ? 'text' : 'password'} style={{ ...style, paddingRight: 42 }} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        aria-pressed={visible}
        aria-controls={props.id}
        title={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        style={{
          position: 'absolute',
          right: 8,
          top: '50%',
          transform: 'translateY(-50%)',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          color: 'var(--gp-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          padding: 4,
        }}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
};

const COLORES = { debil: '#d93025', media: '#e0a800', fuerte: '#1e8e3e' } as const;

/** Barra de fortaleza (Rojo Débil / Amarillo Media / Verde Fuerte) y lista de requisitos, en tiempo real. */
export const IndicadorFortaleza: React.FC<{ password: string; datosPersonales?: Array<string | undefined>; id?: string }> = ({
  password,
  datosPersonales = [],
  id = 'fortaleza-contrasena',
}) => {
  if (!password) return null;
  const ev = evaluarContrasena(password, datosPersonales);
  const color = COLORES[ev.nivel];
  return (
    <div id={id} style={{ marginTop: 8 }} data-nivel={ev.nivel}>
      <div style={{ display: 'flex', gap: 4 }} aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span
            key={n}
            style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= ev.segmentos ? color : 'var(--gp-border, #e3e7ee)' }}
          />
        ))}
      </div>
      <div role="status" aria-live="polite" style={{ fontSize: 13, fontWeight: 700, color, marginTop: 4 }}>
        Seguridad: {ev.etiqueta}
        {ev.recomendacion && <span style={{ fontWeight: 400, color: 'var(--gp-text-secondary)' }}> — {ev.recomendacion}</span>}
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', fontSize: 12.5, display: 'grid', gap: 2 }}>
        {ev.requisitos.map((r) => (
          <li
            key={r.id}
            style={{ display: 'flex', gap: 6, alignItems: 'center', color: r.cumple ? 'var(--gp-success, #1e8e3e)' : 'var(--gp-text-secondary)' }}
          >
            {r.cumple ? <Check size={14} aria-hidden="true" /> : <X size={14} color="#d93025" aria-hidden="true" />}
            <span>
              {r.texto}
              <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                {r.cumple ? ' (cumplido)' : ' (pendiente)'}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
