import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { errorContrasena, esPredecible, evaluarContrasena } from './passwordPolicy';
import { IndicadorFortaleza, InputContrasena } from '../components/CampoContrasena';

describe('política de contraseñas (espejo del backend)', () => {
  it.each(['Mx#9vLq2Tz', 'Tr0ub4dor&3xK9', 'Río-Verde_47k', 'Cafe$Luna81', 'k7#Pq!mZ2w'])('acepta %s', (p) => {
    expect(evaluarContrasena(p).valida).toBe(true);
    expect(errorContrasena(p)).toBeUndefined();
  });

  it.each(['Password123!', 'P@ssw0rd123', 'Qwerty123$', 'Contraseña1!', 'Abc12345!', 'Admin2024#', 'Aaaaaaa1!',
    'Asdfgh123!', 'Abcdef123$', '12345678Aa!', 'Mexico2024!', 'Bienvenido1*'])('rechaza la contraseña común %s', (p) => {
    expect(esPredecible(p)).toBe(true);
    expect(evaluarContrasena(p).nivel).toBe('debil');
  });

  it('informa cada requisito faltante', () => {
    const faltan = (p: string) => evaluarContrasena(p).requisitos.filter((r) => !r.cumple).map((r) => r.id);
    expect(faltan('ab1!')).toEqual(expect.arrayContaining(['longitud', 'mayuscula']));
    expect(faltan('MX#9VLQ2TZ')).toContain('minuscula');
    expect(faltan('Mx#vLq!Tzk')).toContain('numero');
    expect(faltan('Mx9vLq2Tzk')).toContain('especial');
    expect(faltan(' Mx#9vLq2Tz')).toContain('espacios');
    expect(faltan('Mx#9vLq2Tz ')).toContain('espacios');
    expect(faltan('Mx#9vLq2Tz'.repeat(11))).toContain('maxima');
    expect(errorContrasena('')).toBe('La contraseña es obligatoria.');
  });

  it('rechaza contraseñas con el usuario o el correo', () => {
    const datos = ['lizeth.r', 'lizeth.prueba@example.com'];
    expect(evaluarContrasena('Lizeth.R#2025x', datos).valida).toBe(false);
    expect(evaluarContrasena('x9#LizethPrueba', datos).valida).toBe(false);
    expect(evaluarContrasena('Mx#9vLq2Tz', datos).valida).toBe(true);
  });

  it('niveles de la barra: Débil (rojo) / Media (amarillo) / Fuerte (verde)', () => {
    expect(evaluarContrasena('abc')).toMatchObject({ nivel: 'debil', etiqueta: 'Débil', segmentos: 1 });
    expect(evaluarContrasena('Mx#9vLq2Tz')).toMatchObject({ nivel: 'media', etiqueta: 'Media', segmentos: 2 });
    expect(evaluarContrasena('Mx#9vLq2Tz!Rw')).toMatchObject({ nivel: 'fuerte', etiqueta: 'Fuerte', segmentos: 3 });
    // Larga pero predecible: no es fuerte solo por longitud
    expect(evaluarContrasena('Password1234567890!').nivel).toBe('debil');
  });

  it('el indicador muestra etiqueta y requisitos; no se pinta con la contraseña vacía', () => {
    expect(renderToStaticMarkup(createElement(IndicadorFortaleza, { password: '' }))).toBe('');
    const html = renderToStaticMarkup(createElement(IndicadorFortaleza, { password: 'Mx#9vLq2Tz!Rw' }));
    expect(html).toContain('Seguridad: Fuerte');
    expect(html).toContain('data-nivel="fuerte"');
    expect(html).toContain('#1e8e3e');
    const debil = renderToStaticMarkup(createElement(IndicadorFortaleza, { password: 'abc' }));
    expect(debil).toContain('Seguridad: Débil');
    expect(debil).toContain('(pendiente)');
  });

  it('el campo de contraseña inicia oculto con el botón de ojo', () => {
    const html = renderToStaticMarkup(createElement(InputContrasena, { id: 'password', value: 'x', readOnly: true }));
    expect(html).toContain('type="password"');
    expect(html).toContain('aria-label="Mostrar contraseña"');
    expect(html).toContain('aria-pressed="false"');
  });

  it('evalúa entradas maliciosas largas en tiempo acotado', () => {
    const t = Date.now();
    evaluarContrasena('0123456789'.repeat(9) + 'x');
    expect(Date.now() - t).toBeLessThan(2000);
  });
});
