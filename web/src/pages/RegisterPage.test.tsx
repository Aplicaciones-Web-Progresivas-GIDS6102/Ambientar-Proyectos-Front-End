import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { RegisterPage } from './RegisterPage';
import { ComprobantePagoNoValido } from '../components/ComprobantePagoNoValido';

describe('Pantalla de registro integral', () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>
  );

  it('muestra un único flujo con stepper de 5 etapas e indicador de progreso', () => {
    for (const titulo of ['Datos personales', 'Domicilio', 'Información laboral', 'Credenciales', 'Confirmación']) {
      expect(html).toContain(titulo);
    }
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Continuar');
  });

  it('ya no ofrece la elección de modo, el campo clienteId ni el enlace "Volver al Login"', () => {
    expect(html).not.toContain('Tengo ID de Cliente');
    expect(html).not.toContain('Alta de Nuevo Cliente');
    expect(html).not.toContain('clienteId');
    expect(html).not.toContain('Volver al Login');
    // Navegación secundaria discreta
    expect(html).toContain('Inicia sesión');
  });

  it('los selectores de catálogos inician en estado de carga (sin listas estáticas)', () => {
    expect(html).toContain('Cargando entidades');
    expect(html).toContain('Cargando estados civiles');
  });

  it('CURP y RFC son de solo lectura hasta calcularse a partir de datos válidos', () => {
    expect(html).toMatch(/id="curp"[^>]*readOnly|readOnly[^>]*id="curp"/i);
    expect(html).toContain('Se calcularán automáticamente');
  });
});

describe('Comprobante de pago no válido (respuesta 01 de GestoPago)', () => {
  const base = {
    tipo: 'PAGO_NO_VALIDO' as const,
    upc: 'UPC-SISTEMA-01',
    fechaHora: '2026-11-29T10:30:00',
    resultado: 'RECHAZADO',
    codigoProveedor: '01',
    mensajeProveedor: 'Operacion no valida',
    monto: 100,
    moneda: 'MXN',
    leyenda: 'PAGO NO VÁLIDO: la operación fue rechazada por GestoPago.',
  };

  it('muestra UPC, fecha, resultado real, respuesta de GestoPago y la leyenda', () => {
    const html = renderToStaticMarkup(<ComprobantePagoNoValido comprobante={base} />);
    expect(html).toContain('COMPROBANTE DE PAGO NO VÁLIDO');
    expect(html).toContain('UPC-SISTEMA-01');
    expect(html).toContain('RECHAZADO');
    expect(html).toContain('Operacion no valida');
    expect(html).toContain('PAGO NO VÁLIDO: la operación fue rechazada');
    expect(html).toContain('01');
  });

  it('no inventa número de autorización: solo lo muestra si GestoPago lo envió', () => {
    const sin = renderToStaticMarkup(<ComprobantePagoNoValido comprobante={base} />);
    expect(sin).toContain('GestoPago no envió número de autorización');

    const con = renderToStaticMarkup(<ComprobantePagoNoValido comprobante={{ ...base, numAutorizacion: '778899' }} />);
    expect(con).toContain('778899');
    expect(con).not.toContain('no envió número de autorización');
  });

  it('muestra la leyenda del producto solicitado y el botón para descargar el ticket en PDF', () => {
    const html = renderToStaticMarkup(
      <ComprobantePagoNoValido comprobante={{ ...base, leyendaProducto: 'Conserva tu comprobante de pago.' }} />
    );
    expect(html).toContain('Información del producto');
    expect(html).toContain('Conserva tu comprobante de pago.');
    expect(html).toContain('Descargar ticket PDF');
  });
});
