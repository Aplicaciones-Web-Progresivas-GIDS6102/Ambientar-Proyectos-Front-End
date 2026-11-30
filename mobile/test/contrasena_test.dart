import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/password_policy.dart';
import 'package:gestopago_mobile/core/utils/registro_validators.dart';
import 'package:gestopago_mobile/features/auth/segundo_factor_screen.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';
import 'package:gestopago_mobile/widgets/indicador_fortaleza.dart';

void main() {
  group('Política de contraseñas (espejo del backend)', () {
    for (final p in ['Mx#9vLq2Tz', 'Tr0ub4dor&3xK9', 'Río-Verde_47k', r'Cafe$Luna81', 'k7#Pq!mZ2w']) {
      test('acepta $p', () => expect(evaluarContrasena(p).valida, isTrue));
    }
    for (final p in ['Password123!', 'P@ssw0rd123', r'Qwerty123$', 'Contraseña1!', 'Abc12345!', 'Admin2024#',
      'Aaaaaaa1!', 'Asdfgh123!', r'Abcdef123$', '12345678Aa!', 'Mexico2024!', 'Bienvenido1*']) {
      test('rechaza la contraseña común $p', () {
        expect(esContrasenaPredecible(p), isTrue);
        expect(evaluarContrasena(p).nivel, NivelFortaleza.debil);
      });
    }

    test('informa cada requisito faltante', () {
      List<String> faltan(String p) => evaluarContrasena(p).requisitos.where((r) => !r.cumple).map((r) => r.id).toList();
      expect(faltan('ab1!'), containsAll(['longitud', 'mayuscula']));
      expect(faltan('MX#9VLQ2TZ'), contains('minuscula'));
      expect(faltan('Mx#vLq!Tzk'), contains('numero'));
      expect(faltan('Mx9vLq2Tzk'), contains('especial'));
      expect(faltan(' Mx#9vLq2Tz'), contains('espacios'));
      expect(faltan('Mx#9vLq2Tz '), contains('espacios'));
      expect(faltan('Mx#9vLq2Tz' * 11), contains('maxima'));
      expect(errorContrasena(''), 'La contraseña es obligatoria.');
    });

    test('rechaza el usuario o el correo dentro de la contraseña', () {
      const datos = ['lizeth.r', 'lizeth.prueba@example.com'];
      expect(evaluarContrasena('Lizeth.R#2025x', datos).valida, isFalse);
      expect(evaluarContrasena('x9#LizethPrueba', datos).valida, isFalse);
      expect(evaluarContrasena('Mx#9vLq2Tz', datos).valida, isTrue);
    });

    test('niveles: Débil / Media / Fuerte; no es fuerte solo por longitud', () {
      expect(evaluarContrasena('abc').etiqueta, 'Débil');
      expect(evaluarContrasena('Mx#9vLq2Tz').etiqueta, 'Media');
      expect(evaluarContrasena('Mx#9vLq2Tz!Rw').etiqueta, 'Fuerte');
      expect(evaluarContrasena('Password1234567890!').etiqueta, 'Débil');
    });

    test('el validador del registro usa la política y los datos del formulario', () {
      final f = {'username': 'juanp', 'correo': 'juan.perez@correo.com', 'nombre': 'Juan', 'apellidoPaterno': 'Perez'};
      expect(validarCampo('password', {...f, 'password': '12345'}), contains('Al menos 8 caracteres'));
      expect(validarCampo('password', {...f, 'password': 'JuanPerez#91'}), contains('usuario, nombre ni correo'));
      expect(validarCampo('password', {...f, 'password': 'Mx#9vLq2Tz'}), isNull);
    });
  });

  testWidgets('la barra de fortaleza cambia de color y etiqueta en tiempo real', (tester) async {
    Future<void> pintar(String p) => tester.pumpWidget(MaterialApp(home: Scaffold(body: IndicadorFortaleza(password: p))));

    await pintar('');
    expect(find.byKey(const Key('barra-fortaleza')), findsNothing);

    await pintar('abc');
    expect(find.textContaining('Seguridad: Débil'), findsOneWidget);
    Color colorSegmento(int i) {
      final barra = tester.widget<Row>(find.byKey(const Key('barra-fortaleza')));
      final cont = (barra.children[i] as Expanded).child as Container;
      return (cont.decoration as BoxDecoration).color!;
    }
    expect(colorSegmento(0), IndicadorFortaleza.colores[NivelFortaleza.debil]);

    await pintar('Mx#9vLq2Tz');
    expect(find.textContaining('Seguridad: Media'), findsOneWidget);
    expect(colorSegmento(1), IndicadorFortaleza.colores[NivelFortaleza.media]);

    await pintar('Mx#9vLq2Tz!Rw');
    expect(find.textContaining('Seguridad: Fuerte'), findsOneWidget);
    expect(colorSegmento(2), IndicadorFortaleza.colores[NivelFortaleza.fuerte]);
  });

  testWidgets('el ojo muestra y oculta la contraseña (oculta por defecto)', (tester) async {
    await tester.pumpWidget(const MaterialApp(
        home: Scaffold(body: CampoContrasena(etiqueta: 'Contraseña', campoKey: 'password'))));
    TextField campo() => tester.widget<TextField>(find.byKey(const Key('campo-password')));

    expect(campo().obscureText, isTrue);
    expect(find.byTooltip('Mostrar contraseña'), findsOneWidget);

    await tester.tap(find.byKey(const Key('ojo-password')));
    await tester.pump();
    expect(campo().obscureText, isFalse);
    expect(find.byTooltip('Ocultar contraseña'), findsOneWidget);

    await tester.tap(find.byKey(const Key('ojo-password')));
    await tester.pump();
    expect(campo().obscureText, isTrue);
  });

  testWidgets('si el correo no se pudo enviar, lo informa como error (no como «código enviado»)', (tester) async {
    const pendiente = AuthResponse(
      token: '',
      tokenType: 'Bearer',
      username: 'lizeth',
      clienteId: 0,
      expiresInSeconds: 0,
      estado: 'SEGUNDO_FACTOR_REQUERIDO',
      tokenPendiente: 'pre.2fa',
      metodos: ['EMAIL'],
      metodoSugerido: 'EMAIL',
      correoEnmascarado: 'l***a@example.com',
      correoEnviado: false,
      mensaje: 'No pudimos enviar el código a tu correo en este momento. Usa «Reenviar código».',
    );
    await tester.pumpWidget(MaterialApp(home: SegundoFactorScreen(controller: AppStateController(), pendiente: pendiente)));

    expect(find.text('No pudimos enviar el código'), findsOneWidget);
    expect(find.text('Código enviado a tu correo'), findsNothing);
    expect(find.textContaining('No pudimos enviar el código a tu correo'), findsOneWidget);
    // Sin cuenta regresiva: puede pedir el código de inmediato
    expect(find.textContaining('Reenviar en'), findsNothing);
  });

  test('AuthResponse lee correoEnviado del backend', () {
    expect(AuthResponse.fromJson({'correoEnviado': false}).correoEnviado, isFalse);
    expect(AuthResponse.fromJson({'correoEnviado': true}).correoEnviado, isTrue);
    expect(AuthResponse.fromJson({}).correoEnviado, isNull);
  });
}
