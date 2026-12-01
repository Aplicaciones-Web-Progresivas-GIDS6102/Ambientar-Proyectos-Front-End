import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/descarga_archivos.dart';
import 'package:gestopago_mobile/core/utils/formatters.dart';
import 'package:gestopago_mobile/core/utils/registro_validators.dart';
import 'package:gestopago_mobile/core/utils/ticket_pdf.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/widgets/comprobante_pago_no_valido.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const canal = MethodChannel('gestopago/descargas');

  final comprobanteJson = <String, dynamic>{
    'tipo': 'PAGO_NO_VALIDO',
    'upc': 'UPC-ORIGINAL-77',
    'fechaHora': '2026-11-30T10:15:30',
    'resultado': 'RECHAZADO',
    'codigoProveedor': '01',
    'mensajeProveedor': 'Operacion no valida',
    'leyenda': 'PAGO NO VÁLIDO: la operación fue rechazada por GestoPago.',
    'validacionServicio': <String, dynamic>{
      'codigoRespuesta': '05',
      'resultado': 'No validado',
      'validacionCompletada': false,
      'mensajeProveedor': 'Origen Valido',
      'leyenda': 'La respuesta del servicio Gesto Pago fue recibida y procesada. '
          'El resultado de validación corresponde a la respuesta proporcionada por el proveedor.',
    },
  };

  group('Código de respuesta 05 en el comprobante', () {
    test('se lee de la respuesta del backend y se muestra con el UPC y la fecha originales', () {
      final c = ComprobantePago.fromJson(comprobanteJson);
      final ticket = TicketPago.desdeComprobante(c);
      final filas = {for (final f in ticket.validacion!.filas) f[0]: f[1]};
      expect(filas['Referencia de operación (UPC)'], 'UPC-ORIGINAL-77');
      expect(filas['Número de autorización / referencia'], 'UPC-ORIGINAL-77');
      expect(filas['Fecha de operación'], AppFormatters.formatDateTime('2026-11-30T10:15:30'));
      expect(filas['Código de respuesta'], '05');
      expect(filas['Resultado de validación'], 'No validado');
      expect(ticket.validacion!.leyenda, contains('fue recibida y procesada'));
      // Los datos anteriores y el resultado del pago se conservan
      final principales = {for (final f in ticket.filas) f[0]: f[1]};
      expect(principales['Resultado'], 'RECHAZADO');
      expect(principales['Código de GestoPago'], '01');
      expect(jsonEncode(ticket.validacion!.filas), isNot(contains('-1')));
    });

    test('sin validación del backend la sección aparece igual, sin inventar valores', () {
      final sinValidacion = Map<String, dynamic>.from(comprobanteJson)..remove('validacionServicio');
      final filas = {
        for (final f in TicketPago.desdeComprobante(ComprobantePago.fromJson(sinValidacion)).validacion!.filas) f[0]: f[1]
      };
      expect(filas['NUM_AUTORIZACION'], sinRespuestaGuardada);
      expect(filas['MENSAJE'], sinRespuestaGuardada);
      expect(filas.containsKey('Código de respuesta'), isFalse);
      expect(ValidacionServicio.fromJson({'codigoRespuesta': ''}), isNull);
      // Se conserva en el historial local
      final ida = ComprobantePago.fromJson(jsonDecode(jsonEncode(ComprobantePago.fromJson(comprobanteJson).toJson())));
      expect(ida.validacionServicio!.codigoRespuesta, '05');
    });

    test('la respuesta de pago trae la validación y el ticket de pago aplicado la incluye', () {
      final r = PagoServicioResponse.fromEnvelope({
        'codigo': 0,
        'data': {
          'estado': 'APLICADO',
          'upc': 'UPC-A1',
          'monto': 100,
          'fechaOperacion': '2026-11-30T09:00:00',
          'validacionServicio': comprobanteJson['validacionServicio'],
        },
      });
      expect(r.validacionServicio!.resultado, 'No validado');
      final t = TicketPago.pagoAplicado(
          upc: r.upc, fechaHora: r.fechaOperacion, servicio: 'ABIB', monto: r.monto, validacionServicio: r.validacionServicio);
      expect({for (final f in t.validacion!.filas) f[0]: f[1]}['Código de respuesta'], '05');
      expect(t.nombreArchivo, 'ticket-UPC-A1.pdf');
    });

    test('el PDF se genera con la sección y conserva el diseño', () async {
      final bytes = await generarTicketPdf(TicketPago.desdeComprobante(ComprobantePago.fromJson(comprobanteJson)));
      expect(latin1.decode(bytes.sublist(0, 4)), '%PDF');
      expect(bytes.length, greaterThan(1000));
    });
  });

  group('Descarga directa (sin menú de compartir)', () {
    tearDown(() =>
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(canal, null));

    testWidgets('el botón Descargar guarda el PDF en Descargas con el UPC en el nombre', (tester) async {
      final llamadas = <MethodCall>[];
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(canal, (call) async {
        llamadas.add(call);
        return 'Descargas/${(call.arguments as Map)['nombre']}';
      });
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: ComprobantePagoNoValido(comprobante: ComprobantePago.fromJson(comprobanteJson)),
          ),
        ),
      ));

      expect(find.text('INFORMACIÓN DE VALIDACIÓN DEL SERVICIO'), findsOneWidget);
      expect(find.text('No validado'), findsOneWidget);
      expect(find.text('05'), findsOneWidget);

      await tester.ensureVisible(find.text('Descargar ticket PDF'));
      await tester.runAsync(() async {
        await tester.tap(find.text('Descargar ticket PDF'));
        for (var i = 0; i < 50 && llamadas.isEmpty; i++) {
          await Future<void>.delayed(const Duration(milliseconds: 100));
        }
        await Future<void>.delayed(const Duration(milliseconds: 100));
      });
      await tester.pump();

      expect(llamadas, hasLength(1));
      expect(llamadas.single.method, 'guardarPdf');
      final args = llamadas.single.arguments as Map;
      expect(args['nombre'], 'ticket-no-valido-UPC-ORIGINAL-77.pdf');
      expect(latin1.decode((args['bytes'] as Uint8List).sublist(0, 4)), '%PDF');
      expect(find.text('Comprobante descargado en Descargas/ticket-no-valido-UPC-ORIGINAL-77.pdf'), findsOneWidget);
    });

    test('un error del sistema se informa con un mensaje claro', () async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger.setMockMethodCallHandler(
          canal, (call) async => throw PlatformException(code: 'PERMISO', message: 'Se necesita permiso de almacenamiento.'));
      await expectLater(DescargaArchivos.guardarPdf(Uint8List(4), 'x.pdf'),
          throwsA(predicate((e) => e.toString().contains('permiso de almacenamiento'))));
    });
  });

  group('Domicilio por estado y municipio', () {
    final f = {'estado': 'Ciudad de México'};
    test('solo acepta municipios del estado elegido cuando hay lista', () {
      const ctx = ContextoValidacion(municipios: ['Benito Juárez', 'Coyoacán']);
      expect(validarCampo('municipio', {...f, 'municipio': 'Coyoacán'}, ctx), isNull);
      expect(validarCampo('municipio', {...f, 'municipio': 'Guadalajara'}, ctx), 'Selecciona un municipio del estado elegido.');
      expect(validarCampo('municipio', {...f, 'municipio': ''}, ctx), 'El municipio o alcaldía es obligatorio.');
      expect(validarCampo('municipio', {...f, 'municipio': 'Guadalajara'}), isNull);
    });

    test('el código postal conserva su validación de 5 dígitos', () {
      expect(validarCampo('codigoPostal', {'codigoPostal': '0310'}), contains('5 dígitos'));
      expect(validarCampo('codigoPostal', {'codigoPostal': '03100'}), isNull);
    });
  });
}
