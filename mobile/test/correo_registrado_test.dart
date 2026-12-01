import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/network/api_client.dart';
import 'package:gestopago_mobile/core/utils/registro_validators.dart';
import 'package:gestopago_mobile/features/auth/registro_screen.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  const registrado = 'ana.registrada@example.com';
  final consultas = <String>[];

  AppStateController controlador() {
    final cliente = MockClient((req) async {
      final ok = {'codigo': 0, 'mensaje': 'ok'};
      if (req.url.path.endsWith('/api/v1/registro/correo/disponibilidad')) {
        final correo = (jsonDecode(req.body) as Map)['correo'] as String;
        consultas.add(correo);
        return http.Response(
            jsonEncode({...ok, 'data': {'disponible': correo != registrado}}), 200,
            headers: {'content-type': 'application/json; charset=utf-8'});
      }
      // Catálogos vacíos: no influyen en la validación del correo
      return http.Response(jsonEncode({...ok, 'data': []}), 200, headers: {'content-type': 'application/json'});
    });
    return AppStateController(apiClient: ApiClient(client: cliente));
  }

  Finder campoCorreo() => find.byWidgetPredicate(
      (w) => w is TextField && (w.decoration?.labelText ?? '').startsWith('Correo electrónico'));

  testWidgets('marca en rojo de inmediato un correo ya registrado y lo quita al corregirlo', (tester) async {
    consultas.clear();
    await tester.pumpWidget(MaterialApp(home: RegistroScreen(controller: controlador())));
    await tester.pumpAndSettle();

    // Formato incompleto: no se consulta
    await tester.enterText(campoCorreo(), 'ana.registrada@exa');
    await tester.pump(const Duration(milliseconds: 600));
    expect(consultas, isEmpty);

    // Correo registrado: indicador de carga mientras consulta y luego error en rojo
    await tester.enterText(campoCorreo(), registrado);
    await tester.pump();
    expect(find.byKey(const Key('verificando-correo')), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();
    expect(consultas, [registrado]);
    expect(find.text(mensajeCorreoRegistrado), findsOneWidget);
    expect(tester.widget<TextField>(campoCorreo()).decoration!.errorText, mensajeCorreoRegistrado);

    // No permite avanzar de etapa
    await tester.ensureVisible(find.text('Continuar'));
    await tester.tap(find.text('Continuar'));
    await tester.pumpAndSettle();
    expect(campoCorreo(), findsOneWidget);
    expect(find.text(mensajeCorreoRegistrado), findsOneWidget);

    // Al corregirlo, la advertencia desaparece y se marca disponible
    await tester.enterText(campoCorreo(), 'ana.nueva@example.com');
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();
    expect(find.text(mensajeCorreoRegistrado), findsNothing);
    expect(find.byKey(const Key('correo-disponible')), findsOneWidget);
    expect(consultas.last, 'ana.nueva@example.com');
  });

  test('el correo se normaliza igual que al registrar', () {
    expect(normalizarCorreo('  Ana.Registrada@Example.com '), 'ana.registrada@example.com');
  });
}
