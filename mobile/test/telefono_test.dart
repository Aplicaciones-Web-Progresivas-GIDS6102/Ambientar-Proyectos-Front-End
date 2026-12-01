import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/validators.dart';
import 'package:gestopago_mobile/features/pagos/ingreso_referencia_screen.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';

ProductoDto producto({String tipoReferencia = 'a', String tipoFront = '1', String servicio = 'Telcel', double precio = 30}) =>
    ProductoDto(
      servicio: servicio,
      producto: 'Paquetes Amigo — Amigo Sin Limite \$30',
      idServicio: '2',
      idProducto: '10',
      idCatTipoServicio: '2',
      tipoFront: tipoFront,
      hasDigitoVerificador: false,
      precio: precio,
      showAyuda: true,
      tipoReferencia: tipoReferencia,
      legend: '',
    );

void main() {
  const cuenta = '4000743066';

  group('Reglas del teléfono (igual que la web y el backend)', () {
    test('productos tipo «a»/«t» piden teléfono; los de referencia no', () {
      expect(TelefonoProducto.requiere(producto()), isTrue);
      expect(TelefonoProducto.requiere(producto(tipoReferencia: 't')), isTrue);
      expect(TelefonoProducto.requiere(producto(tipoReferencia: '', tipoFront: '1')), isTrue);
      expect(TelefonoProducto.requiere(producto(tipoReferencia: 'b', tipoFront: '2')), isFalse);
      expect(TelefonoProducto.requiere(producto(tipoReferencia: 'bc', tipoFront: '1')), isFalse);
    });

    test('el análisis descarta letras y símbolos, recorta a 10 y cuenta lo que falta', () {
      expect(TelefonoProducto.analizar('jaisskaba').digitos, '');
      expect(TelefonoProducto.analizar('jaisskaba').seDescartaron, isTrue);
      final pegado = TelefonoProducto.analizar('55 1234-5678');
      expect(pegado.digitos, '5512345678');
      expect(pegado.seDescartaron, isTrue);
      expect(pegado.completo, isTrue);
      expect(TelefonoProducto.analizar('55123').faltan, 5);
      expect(TelefonoProducto.analizar('551234567890').digitos, '5512345678');
    });

    test('los errores explican qué ocurre', () {
      expect(TelefonoProducto.error(''), 'Captura el número telefónico de 10 dígitos.');
      expect(TelefonoProducto.error('jaisskaba'), contains('solo admite dígitos'));
      expect(TelefonoProducto.error('55123'), 'Un teléfono tiene exactamente 10 dígitos; capturaste 5 (faltan 5).');
      expect(TelefonoProducto.error('551234567890'), contains('sobran 2'));
      expect(TelefonoProducto.error('5512345678'), isNull);
    });

    test('el pago a una recarga rechaza letras y acepta 10 dígitos; un servicio de referencia no cambia', () {
      final letras = AppValidators.validatePaymentInput(
          producto: producto(), rawInput: 'jaisskaba', rawMonto: '30', numCuenta: cuenta);
      expect(letras.valid, isFalse);
      expect(letras.error, contains('solo admite dígitos'));
      expect(AppValidators.validatePaymentInput(producto: producto(), rawInput: 'REF-987654', rawMonto: '30', numCuenta: cuenta).valid,
          isFalse);
      final bien = AppValidators.validatePaymentInput(
          producto: producto(), rawInput: '5512345678', rawMonto: '30', numCuenta: cuenta);
      expect(bien.valid, isTrue);
      expect(bien.telefono, '5512345678');

      final servicio = producto(servicio: 'CFE', tipoReferencia: 'b', tipoFront: '2', precio: 0);
      expect(AppValidators.validatePaymentInput(producto: servicio, rawInput: 'REF-987654', rawMonto: '150', numCuenta: cuenta).valid,
          isTrue);
    });
  });

  group('Campo del teléfono en la pantalla de pago', () {
    Future<void> abrir(WidgetTester tester, ProductoDto p) async {
      await tester.pumpWidget(MaterialApp(
          home: IngresoReferenciaScreen(controller: AppStateController(), producto: p)));
      await tester.pump();
    }

    TextField campo(WidgetTester tester) => tester.widget<TextField>(find.byKey(const Key('campo-referencia')));

    testWidgets('en una recarga no acepta letras: avisa de inmediato, limita a 10 y cuenta los dígitos', (tester) async {
      await abrir(tester, producto());
      expect(find.text('Número telefónico (10 dígitos)'), findsOneWidget);
      expect(campo(tester).maxLength, 10);
      expect(campo(tester).keyboardType, TextInputType.number);

      await tester.enterText(find.byKey(const Key('campo-referencia')), 'jaisskaba');
      await tester.pump();
      await tester.pump();
      expect(campo(tester).controller!.text, '');
      expect(find.textContaining('Solo se permiten números'), findsOneWidget);
      expect(find.text('0/10 dígitos'), findsOneWidget);

      await tester.enterText(find.byKey(const Key('campo-referencia')), '55123');
      await tester.pump();
      await tester.pump();
      expect(find.textContaining('Solo se permiten números'), findsNothing);
      expect(find.text('5/10 dígitos — faltan 5'), findsOneWidget);

      // Pegar un número con espacios y guiones: se limpia y se completa
      await tester.enterText(find.byKey(const Key('campo-referencia')), '55 1234-5678 99');
      await tester.pump();
      await tester.pump();
      expect(campo(tester).controller!.text, '5512345678');
      expect(find.text('10/10 dígitos — teléfono completo'), findsOneWidget);
    });

    testWidgets('un servicio con referencia conserva el campo alfanumérico de 50 caracteres', (tester) async {
      await abrir(tester, producto(servicio: 'CFE', tipoReferencia: 'b', tipoFront: '2', precio: 0));
      expect(campo(tester).maxLength, 50);
      await tester.enterText(find.byKey(const Key('campo-referencia')), 'REF-987654');
      await tester.pump();
      expect(campo(tester).controller!.text, 'REF-987654');
    });
  });
}
