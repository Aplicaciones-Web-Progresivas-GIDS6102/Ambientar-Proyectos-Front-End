import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/companias.dart';
import 'package:gestopago_mobile/core/utils/registro_validators.dart';
import 'package:gestopago_mobile/core/utils/ticket_pdf.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/models/registro_models.dart';

ProductoDto prod(String servicio, String nombre, double precio, {String legend = '', String cat = '1'}) => ProductoDto(
      servicio: servicio,
      producto: nombre,
      idServicio: '1',
      idProducto: '$nombre$precio',
      idCatTipoServicio: cat,
      tipoFront: '1',
      hasDigitoVerificador: false,
      precio: precio,
      showAyuda: false,
      tipoReferencia: 'a',
      legend: legend,
    );

Map<String, String> formCompleto() => {
      for (final c in CamposRegistro.todos) c: '',
      'nombre': 'Juan',
      'apellidoPaterno': 'Pérez',
      'apellidoMaterno': 'López',
      'fechaNacimiento': '1990-05-15',
      'sexo': 'M',
      'entidadNacimiento': 'DF',
      'estadoCivil': 'SOLTERO(A)',
      'correo': 'juan.perez@correo.com',
      'telefonoMovil': '5512345678',
      'curp': 'PELJ900515HDFRPN07',
      'rfc': 'PELJ900515AB1',
      'codigoPostal': '03100',
      'estado': 'Ciudad de México',
      'municipio': 'Benito Juárez',
      'colonia': 'Del Valle Centro',
      'calle': 'Avenida Insurgentes',
      'numeroExterior': '123',
      'profesionClave': '22',
      'empresa': 'ACME',
      'rangoSalarialClave': 'RS02',
      'ingresoMensual': '15000',
      'username': 'juanp',
      'password': 'Mx#9vLq2Tz',
      'confirmacionPassword': 'Mx#9vLq2Tz',
    };

const rangos = [
  RangoSalarial(clave: 'RS02', descripcion: 'De \$10,000.01 a \$20,000.00 MXN', montoMinimo: 10000.01, montoMaximo: 20000),
];

void main() {
  final hoy = DateTime(2026, 11, 30);

  group('Registro: mismas validaciones que la web', () {
    test('nombres de 3 a 62 letras sin espacios sobrantes', () {
      expect(validarNombrePropio('Al', 'El nombre'), contains('entre 3 y 62'));
      expect(validarNombrePropio(' Ana', 'El nombre'), contains('iniciar ni terminar'));
      expect(validarNombrePropio('Ana  María', 'El nombre'), contains('dobles'));
      expect(validarNombrePropio('Ana3', 'El nombre'), contains('solo debe contener letras'));
      expect(validarNombrePropio('José Ángel', 'El nombre'), isNull);
    });

    test('fecha, teléfono, correo, CP e ingreso dentro del rango', () {
      expect(validarFechaNacimiento('2010-01-01', hoy: hoy), contains('mayor de edad'));
      expect(validarFechaNacimiento('1990-02-30', hoy: hoy), contains('no es válida'));
      final f = formCompleto();
      expect(validarCampo('telefonoMovil', {...f, 'telefonoMovil': '55123'}), contains('10 dígitos'));
      expect(validarCampo('correo', {...f, 'correo': 'a@b'}), contains('usuario@dominio.ext'));
      expect(validarCampo('codigoPostal', {...f, 'codigoPostal': '031'}), contains('5 dígitos'));
      const ctx = ContextoValidacion(rangos: rangos);
      expect(validarCampo('ingresoMensual', {...f, 'ingresoMensual': '25000'}, ctx), contains('no corresponde al rango'));
      expect(validarCampo('ingresoMensual', f, ctx), isNull);
    });

    test('formulario completo no tiene errores en ninguna etapa', () {
      final ctx = ContextoValidacion(rangos: rangos, colonias: const ['Del Valle Centro'], hoy: hoy);
      for (final e in [1, 2, 3, 4]) {
        expect(validarEtapa(e, formCompleto(), ctx), isEmpty, reason: 'etapa $e');
      }
    });

    test('CURP/RFC: solo con datos válidos y se invalidan al cambiar un dato de origen', () {
      final f = formCompleto();
      expect(datosClaveValidos(f, ContextoValidacion(hoy: hoy)), isTrue);
      expect(datosClaveValidos({...f, 'entidadNacimiento': ''}, ContextoValidacion(hoy: hoy)), isFalse);
      expect(firmaDatosClave({...f, 'correo': 'otro@x.com'}), firmaDatosClave(f));
      expect(firmaDatosClave({...f, 'fechaNacimiento': '1990-05-16'}), isNot(firmaDatosClave(f)));
    });

    test('envío único sin clienteId y errores del backend por campo', () {
      final s = construirSolicitudRegistro(formCompleto(), 'Investigadores');
      expect(s.containsKey('clienteId'), isFalse);
      expect((s['cliente'] as Map)['informacionLaboral']['ocupacion'], 'Investigadores');
      expect((s['credenciales'] as Map)['username'], 'juanp');
      final e = erroresDesdeBackend('Datos no validos: {cliente.nombre=Muy corto., credenciales.username=Ocupado.}');
      expect(e['nombre'], 'Muy corto.');
      expect(e['username'], 'Ocupado.');
      expect(erroresDesdeBackend("La CURP 'X' ya se encuentra registrada.")['curp'], isNotNull);
      expect(etapaDeCampo('ingresoMensual'), 3);
    });
  });

  group('Recargas por compañía', () {
    test('agrupa, ordena por precio y filtra', () {
      final c = agruparPorCompania([
        prod('ABIB', 'ABIB 200', 200),
        prod('ABIB', 'ABIB 100', 100),
        prod(' abib ', 'ABIB Libre', 0),
        prod('Telcel', 'Amigo 50', 50, cat: '13'),
      ]);
      expect(c.map((x) => x.nombre), ['ABIB', 'Telcel']);
      expect(c.first.productos.map((p) => p.producto), ['ABIB 100', 'ABIB 200', 'ABIB Libre']);
      expect(c.first.precioDesde, 100);
      expect(filtrarCompanias(c, 'amigo', 'ALL').map((x) => x.nombre), ['Telcel']);
    });
  });

  group('Ticket de pago no válido (código 01)', () {
    final json = {
      'codigo': 422,
      'mensaje': 'Operacion no valida',
      'data': {
        'estado': 'RECHAZADO',
        'upc': 'UPC-01',
        'codigoProveedor': '01',
        'mensaje': 'Operacion no valida',
        'comprobante': {
          'tipo': 'PAGO_NO_VALIDO',
          'upc': 'UPC-01',
          'fechaHora': '2026-11-29T10:30:00',
          'resultado': 'RECHAZADO',
          'codigoProveedor': '01',
          'mensajeProveedor': 'Operacion no valida',
          'producto': 'ABIB — ABIB 100',
          'leyendaProducto': 'Conserva tu comprobante de pago.',
          'monto': 100.0,
          'leyenda': 'PAGO NO VÁLIDO: la operación fue rechazada.',
        },
      },
    };

    test('el modelo conserva el comprobante y no inventa autorización', () {
      final r = PagoServicioResponse.fromEnvelope(json);
      expect(r.estado, 'RECHAZADO');
      expect(r.codigoProveedor, '01');
      expect(r.comprobante, isNotNull);
      expect(r.comprobante!.numAutorizacion, isNull);
      expect(r.comprobante!.leyendaProducto, 'Conserva tu comprobante de pago.');
      // Se guarda y se lee del historial local
      final tx = TransaccionRegistro.fromJson(jsonDecode(jsonEncode(TransaccionRegistro(
        upc: 'UPC-01', clienteId: 1, username: 'u', numCuenta: '4000', idServicio: '1', idProducto: '2',
        nombreServicio: 'ABIB', nombreProducto: 'ABIB 100', categoriaId: '1', monto: 100, moneda: 'MXN',
        estado: 'RECHAZADO', codigoRespuesta: 422, mensaje: 'x', fechaHora: 'f', comprobante: r.comprobante,
      ).toJson())) as Map<String, dynamic>);
      expect(tx.comprobante!.upc, 'UPC-01');
    });

    test('el ticket lleva UPC, código 01, leyenda y la leyenda del producto; genera un PDF válido', () async {
      final t = TicketPago.desdeComprobante(PagoServicioResponse.fromEnvelope(json).comprobante!);
      final filas = {for (final f in t.filas) f[0]: f[1]};
      expect(filas['Folio (UPC)'], 'UPC-01');
      expect(filas['Código de GestoPago'], '01');
      expect(filas['Número de autorización'], 'GestoPago no envió número de autorización');
      expect(t.leyendaEstado, contains('PAGO NO VÁLIDO'));
      expect(t.leyendaProducto, 'Conserva tu comprobante de pago.');
      expect(t.nombreArchivo, 'ticket-no-valido-UPC-01.pdf');

      final bytes = await generarTicketPdf(t);
      expect(String.fromCharCodes(bytes.take(5)), '%PDF-');
    });

    test('texto del PDF sin caracteres fuera de Latin-1', () {
      expect(textoPdf('ABIB — ABIB 100 • ok “x”'), 'ABIB - ABIB 100 - ok "x"');
      expect(textoPdf('Información'), 'Información');
    });
  });
}
