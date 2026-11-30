import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/models/api_models.dart';

void main() {
  test('Contraseña sola: estado pendiente sin acceso', () {
    final r = AuthResponse.fromJson({
      'estado': 'CONFIGURACION_2FA_REQUERIDA',
      'tokenPendiente': 'pre.2fa',
      'metodos': ['EMAIL', 'TOTP'],
      'correoEnmascarado': 'l***a@example.com',
    });
    expect(r.autenticado, isFalse);
    expect(r.token, isEmpty);
    expect(r.tokenPendiente, 'pre.2fa');
    expect(r.metodos, ['EMAIL', 'TOTP']);
  });

  test('Ambos factores validados: AUTENTICADO con token', () {
    final r = AuthResponse.fromJson({
      'estado': 'AUTENTICADO',
      'token': 'jwt.acceso',
      'username': 'lizeth',
      'clienteId': 7,
    });
    expect(r.autenticado, isTrue);
    expect(r.clienteId, 7);
  });

  test('Un token sin estado AUTENTICADO no se considera acceso', () {
    expect(AuthResponse.fromJson({'token': 'x'}).autenticado, isFalse);
    expect(AuthResponse.fromJson({'estado': 'AUTENTICADO'}).autenticado, isFalse);
  });

  test('Configuración de Google Authenticator', () {
    final c = TotpConfiguracion.fromJson({'secreto': 'ABC', 'qrBase64': 'data:image/png;base64,AAA', 'cuenta': 'a@b.c'});
    expect(c.secreto, 'ABC');
    expect(c.qrBase64.split(',').last, 'AAA');
  });
}
