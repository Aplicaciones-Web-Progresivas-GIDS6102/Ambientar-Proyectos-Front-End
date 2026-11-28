import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config/app_config.dart';

class ApiException implements Exception {
  final String message;
  final int statusCode;
  final dynamic codigo;

  const ApiException(this.message, {this.statusCode = 0, this.codigo});

  @override
  String toString() => message;
}

typedef SessionExpiredCallback = void Function(String message);

/// Capa centralizada HTTP para la aplicación móvil Flutter GESTO PAGO.
/// Soporta GET, POST, PUT, PATCH y DELETE, serialización JSON, timeouts,
/// manejo de token Bearer e interceptación de sesión expirada (401).
class ApiClient {
  final http.Client _client;
  String? _bearerToken;
  SessionExpiredCallback? onSessionExpired;

  ApiClient({http.Client? client}) : _client = client ?? http.Client();

  void setToken(String? token) {
    _bearerToken = token;
  }

  String? get token => _bearerToken;

  Uri _buildUri(String endpoint) {
    final base = AppConfig.apiBaseUrl.replaceAll(RegExp(r'/+$'), '');
    final path = endpoint.startsWith('/') ? endpoint : '/$endpoint';
    return Uri.parse('$base$path');
  }

  Map<String, String> _buildHeaders({bool requiresAuth = true, bool hasBody = false}) {
    final headers = <String, String>{
      'Accept': 'application/json',
    };
    if (hasBody) {
      headers['Content-Type'] = 'application/json';
    }
    if (requiresAuth && _bearerToken != null && _bearerToken!.isNotEmpty) {
      headers['Authorization'] =
          _bearerToken!.startsWith('Bearer ') ? _bearerToken! : 'Bearer $_bearerToken';
    }
    return headers;
  }

  Future<dynamic> get(
    String endpoint, {
    bool requiresAuth = true,
    Duration timeout = AppConfig.defaultTimeout,
  }) async {
    return _send(
      'GET',
      endpoint,
      requiresAuth: requiresAuth,
      timeout: timeout,
    );
  }

  Future<dynamic> post(
    String endpoint, {
    Map<String, dynamic>? body,
    bool requiresAuth = true,
    Duration timeout = AppConfig.defaultTimeout,
    List<int> allowedStatuses = const [],
  }) async {
    return _send(
      'POST',
      endpoint,
      body: body,
      requiresAuth: requiresAuth,
      timeout: timeout,
      allowedStatuses: allowedStatuses,
    );
  }

  Future<dynamic> put(
    String endpoint, {
    Map<String, dynamic>? body,
    bool requiresAuth = true,
    Duration timeout = AppConfig.defaultTimeout,
  }) async {
    return _send(
      'PUT',
      endpoint,
      body: body,
      requiresAuth: requiresAuth,
      timeout: timeout,
    );
  }

  Future<dynamic> delete(
    String endpoint, {
    bool requiresAuth = true,
    Duration timeout = AppConfig.defaultTimeout,
  }) async {
    return _send(
      'DELETE',
      endpoint,
      requiresAuth: requiresAuth,
      timeout: timeout,
    );
  }

  Future<dynamic> _send(
    String method,
    String endpoint, {
    Map<String, dynamic>? body,
    bool requiresAuth = true,
    Duration timeout = AppConfig.defaultTimeout,
    List<int> allowedStatuses = const [],
  }) async {
    final uri = _buildUri(endpoint);
    final headers = _buildHeaders(requiresAuth: requiresAuth, hasBody: body != null);
    final encodedBody = body != null ? jsonEncode(body) : null;

    http.Response response;
    try {
      switch (method) {
        case 'GET':
          response = await _client.get(uri, headers: headers).timeout(timeout);
          break;
        case 'POST':
          response =
              await _client.post(uri, headers: headers, body: encodedBody).timeout(timeout);
          break;
        case 'PUT':
          response =
              await _client.put(uri, headers: headers, body: encodedBody).timeout(timeout);
          break;
        case 'DELETE':
          response = await _client.delete(uri, headers: headers).timeout(timeout);
          break;
        default:
          throw const ApiException('Método HTTP no soportado.');
      }
    } on TimeoutException {
      throw const ApiException(
        'Tiempo de espera agotado al comunicarse con el servidor. Consulte el estado antes de reintentar.',
        statusCode: 408,
      );
    } catch (_) {
      throw const ApiException(
        'No fue posible conectar con el servidor de Gesto Pago. Verifique su conexión y que el backend esté activo.',
        statusCode: 0,
      );
    }

    dynamic decoded;
    if (response.bodyBytes.isNotEmpty) {
      final text = utf8.decode(response.bodyBytes);
      if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
        try {
          decoded = jsonDecode(text);
        } catch (_) {
          decoded = text;
        }
      } else {
        decoded = text;
      }
    }

    final isOk =
        (response.statusCode >= 200 && response.statusCode < 300) ||
        allowedStatuses.contains(response.statusCode);

    if (!isOk) {
      String? serverMsg;
      dynamic codigo = response.statusCode;

      if (decoded is Map<String, dynamic>) {
        serverMsg = decoded['mensaje']?.toString() ?? decoded['message']?.toString();
        codigo = decoded['codigo'] ?? response.statusCode;
      }

      final isLogin = endpoint.startsWith('/auth/login');
      final is2FaError = endpoint.contains('/gestopago/pagos') &&
          (serverMsg?.toLowerCase().contains('segunda autenticación') ?? false);

      if (response.statusCode == 401 && requiresAuth && !isLogin && !is2FaError) {
        onSessionExpired?.call(
          serverMsg ?? 'Su sesión ha expirado por inactividad (5 minutos). Inicie sesión nuevamente.',
        );
      }

      throw ApiException(
        serverMsg ?? 'Error HTTP ${response.statusCode} al procesar la solicitud.',
        statusCode: response.statusCode,
        codigo: codigo,
      );
    }

    return decoded;
  }
}
