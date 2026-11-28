import 'package:flutter/foundation.dart';

/// Configuración centralizada de entorno para la aplicación Flutter GESTO PAGO.
/// No incluye secretos ni credenciales hardcodeadas.
class AppConfig {
  static const String _envApiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  /// URL base inteligente según la plataforma:
  /// - En Web (Chrome/Edge): si no se define o viene con 10.0.2.2, usa `http://localhost:8080`.
  /// - En Android Emulator: usa `http://10.0.2.2:8080` por defecto.
  /// - En Desktop / iOS: usa `http://localhost:8080` por defecto.
  static String get apiBaseUrl {
    if (kIsWeb) {
      if (_envApiBaseUrl.isNotEmpty && !_envApiBaseUrl.contains('10.0.2.2')) {
        return _envApiBaseUrl;
      }
      return 'http://localhost:8080';
    }
    if (_envApiBaseUrl.isNotEmpty) {
      return _envApiBaseUrl;
    }
    if (defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8080';
    }
    return 'http://localhost:8080';
  }

  static const Duration defaultTimeout = Duration(seconds: 30);
  static const Duration paymentTimeout = Duration(seconds: 68);
}
