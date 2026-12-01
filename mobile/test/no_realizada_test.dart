import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/formatters.dart';
import 'package:gestopago_mobile/core/utils/ticket_pdf.dart';
import 'package:gestopago_mobile/features/pagos/resultado_transaccion_screen.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';

void main() {
  const validacion = <String, dynamic>{
    'codigoRespuesta': '05',
    'resultado': 'No validado',
    'numAutorizacion': '-1',
    'validacionCompletada': false,
    'isValid': false,
    'mensajeProveedor': 'Origen Valido',
    'idDistribuidor': '83',
    'ipOrigen': '52.9.155.108',
    'codigoDispositivo': 'GPS83-TPV-17',
  };

  PagoServicioResponse rechazo({bool? correo, String? correoMasc}) => PagoServicioResponse.fromEnvelope({
        'codigo': 422,
        'data': {
          'estado': 'RECHAZADO',
          'upc': 'GP7K2M9QX4',
          'monto': 30,
          'codigoProveedor': '05',
          'mensaje': 'Operación no exitosa: no se pudo realizar el pago porque la API de GestoPago no se pudo consumir (...)',
          'validacionServicio': validacion,
          if (correo != null) 'correoExplicacionEnviado': correo,
          if (correoMasc != null) 'correoEnmascarado': correoMasc,
        },
      });

  ProductoDto producto() => ProductoDto(
        servicio: 'Telcel',
        producto: 'Amigo Sin Limite 30',
        idServicio: '2',
        idProducto: '10',
        idCatTipoServicio: '2',
        tipoFront: '1',
        hasDigitoVerificador: false,
        precio: 30,
        showAyuda: true,
        tipoReferencia: 'a',
        legend: '',
      );

  test('el desglose incluye NUM_AUTORIZACION, MENSAJE, validationCompleted, distribuidor, IP y dispositivo', () {
    final v = ValidacionServicio.fromJson(validacion)!;
    final filas = {for (final f in filasRespuestaServicio(v)) f[0]: f[1]};
    expect(filas, {
      'NUM_AUTORIZACION': '-1',
      'MENSAJE': 'Origen Valido',
      'message': 'Origen Valido',
      'isValid': 'false',
      'validationCompleted': 'false',
      'idDistribuidor': '83',
      'IP de origen': '52.9.155.108',
      'codigoDispositivo': 'GPS83-TPV-17',
    });
    expect(ValidacionServicio.fromJson(v.toJson())!.ipOrigen, '52.9.155.108');
  });

  test('el aviso del correo solo afirma que se envió si el backend lo confirmó', () {
    expect(AppFormatters.mensajeCorreoNoRealizada(true, 'a***z@gmail.com'),
        'Te enviamos un correo a a***z@gmail.com con la explicación y el detalle de la respuesta de GestoPago.');
    expect(AppFormatters.mensajeCorreoNoRealizada(false, null), contains('No pudimos enviarte el correo'));
    expect(AppFormatters.mensajeCorreoNoRealizada(null, null), isNot(contains('Te enviamos')));
    final r = rechazo(correo: true, correoMasc: 'a***z@gmail.com');
    expect(r.correoExplicacionEnviado, isTrue);
    expect(r.correoEnmascarado, 'a***z@gmail.com');
  });

  testWidgets('la pantalla final dice que no se pudo realizar y avisa del correo', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: ResultadoTransaccionScreen(
        controller: AppStateController(),
        args: ResultadoTransaccionArgs(
            response: rechazo(correo: true, correoMasc: 'a***z@gmail.com'),
            producto: producto(),
            numCuenta: '4000743066',
            referencia: '5512345678'),
      ),
    ));
    await tester.pump();

    expect(find.text('No se pudo realizar la operación'), findsOneWidget);
    expect(find.byKey(const Key('aviso-correo-no-realizada')), findsOneWidget);
    expect(find.textContaining('Te enviamos un correo a a***z@gmail.com'), findsOneWidget);
    expect(find.textContaining('no se pudo realizar el pago porque la API de GestoPago'), findsOneWidget);
  });

  testWidgets('si el correo no salió, la pantalla lo dice sin afirmar que se envió', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: ResultadoTransaccionScreen(
        controller: AppStateController(),
        args: ResultadoTransaccionArgs(
            response: rechazo(correo: false), producto: producto(), numCuenta: '4000743066', referencia: '5512345678'),
      ),
    ));
    await tester.pump();

    expect(find.textContaining('No pudimos enviarte el correo'), findsOneWidget);
    expect(find.textContaining('Te enviamos'), findsNothing);
  });
}
