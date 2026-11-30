import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/leyenda_producto.dart';
import 'package:gestopago_mobile/core/utils/ticket_pdf.dart';
import 'package:gestopago_mobile/features/historial/detalle_transaccion_screen.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';
import 'package:gestopago_mobile/widgets/comprobante_pago_no_valido.dart';

void main() {
  final validacionJson = <String, dynamic>{
    'codigoRespuesta': '05',
    'resultado': 'No validado',
    'validacionCompletada': false,
    'isValid': false,
    'mensajeProveedor': 'Origen Valido',
  };

  TransaccionRegistro registro({ValidacionServicio? validacion, String estado = 'APLICADO'}) => TransaccionRegistro(
        upc: 'UPC-H1',
        clienteId: 1,
        username: 'lizeth',
        numCuenta: '1234567890',
        idServicio: '2284',
        idProducto: '14302',
        nombreServicio: 'ABIB',
        nombreProducto: 'ABIB 100',
        categoriaId: '1',
        monto: 100,
        moneda: 'MXN',
        estado: estado,
        codigoRespuesta: 0,
        mensaje: 'Operacion realizada',
        fechaHora: '2026-11-30T10:15:30',
        validacionServicio: validacion,
      );

  group('message e isValid', () {
    test('salen de la respuesta guardada (no son fijos) y se agregan a la sección de validación', () {
      final v = ValidacionServicio.fromJson(validacionJson)!;
      expect(v.isValid, isFalse);
      expect(filasRespuestaServicio(v), [
        ['message', 'Origen Valido'],
        ['isValid', 'false'],
      ]);
      final filas = {for (final f in seccionValidacion('U1', '2026-11-30T10:15:30', v)!.filas) f[0]: f[1]};
      expect(filas['message'], 'Origen Valido');
      expect(filas['isValid'], 'false');
      expect(filasRespuestaServicio(const ValidacionServicio(mensajeProveedor: 'Otro', isValid: true)), [
        ['message', 'Otro'],
        ['isValid', 'true'],
      ]);
      expect(filasRespuestaServicio(null), isEmpty);
    });

    test('el historial local conserva la validación', () {
      final r = registro(validacion: ValidacionServicio.fromJson(validacionJson));
      final copia = TransaccionRegistro.fromJson(jsonDecode(jsonEncode(r.toJson())) as Map<String, dynamic>);
      expect(copia.validacionServicio!.mensajeProveedor, 'Origen Valido');
      expect(copia.validacionServicio!.isValid, isFalse);
    });

    testWidgets('el detalle de la compra en el historial muestra message e isValid', (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: DetalleTransaccionScreen(
          controller: AppStateController(),
          transaccion: registro(validacion: ValidacionServicio.fromJson(validacionJson)),
        ),
      ));
      await tester.pump();
      final caja = find.byKey(const Key('validacion-servicio-historial'));
      expect(caja, findsOneWidget);
      expect(find.descendant(of: caja, matching: find.textContaining('código 05')), findsOneWidget);
      expect(find.descendant(of: caja, matching: find.textContaining('message: Origen Valido', findRichText: true)), findsOneWidget);
      expect(find.descendant(of: caja, matching: find.textContaining('isValid: false', findRichText: true)), findsOneWidget);
    });

    testWidgets('sin validación guardada no se muestra la caja', (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: DetalleTransaccionScreen(controller: AppStateController(), transaccion: registro()),
      ));
      await tester.pump();
      expect(find.byKey(const Key('validacion-servicio-historial')), findsNothing);
    });
  });

  group('Leyenda del producto', () {
    test('es el texto indicado, en cuatro bloques', () {
      expect(leyendaProducto.map((b) => b.titulo).toList(), [
        'Declaracion bajo protesta de decir verdad',
        'Aviso de Privacidad',
        'Advertencias para evitar fraudes al consumidor:',
        'Estimado cliente',
      ]);
      expect(leyendaProducto.last.parrafos.last, contains('registro 22477 de fecha 8 de julio de 2024.'));
    });

    test('el PDF con leyenda y validación se genera aunque ocupe más de una página', () async {
      final ticket = TicketPago.pagoAplicado(
        upc: 'UPC-A1',
        fechaHora: '2026-11-30T09:00:00',
        servicio: 'ABIB',
        monto: 100,
        leyendaProducto: 'Recibe soporte las 24h.',
        validacionServicio: ValidacionServicio.fromJson(validacionJson),
      );
      final bytes = await generarTicketPdf(ticket);
      expect(latin1.decode(bytes.sublist(0, 4)), '%PDF');
      expect(bytes.length, greaterThan(2000));
    });

    testWidgets('el comprobante en pantalla muestra la leyenda', (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: ComprobantePagoNoValido(
              comprobante: ComprobantePago.fromJson({
                'upc': 'UPC-1',
                'fechaHora': '2026-11-30T10:15:30',
                'resultado': 'RECHAZADO',
                'leyenda': 'PAGO NO VÁLIDO',
                'validacionServicio': validacionJson,
              }),
            ),
          ),
        ),
      ));
      expect(find.textContaining('Información del producto', findRichText: true), findsOneWidget);
      expect(find.text('Aviso de Privacidad'), findsOneWidget);
      expect(find.text('message'), findsOneWidget);
      expect(find.text('Origen Valido'), findsOneWidget);
      expect(find.text('isValid'), findsOneWidget);
      expect(find.text('false'), findsOneWidget);
    });
  });
}
