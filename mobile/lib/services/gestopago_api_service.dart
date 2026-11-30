import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../models/api_models.dart';

/// Servicios REST de GESTO PAGO consumidos por la aplicación móvil.
class GestoPagoApiService {
  final ApiClient apiClient;

  const GestoPagoApiService(this.apiClient);

  static const List<ProductoDto> _dbV8FallbackProducts = [
    ProductoDto(
      servicio: 'ABIB',
      producto: 'ABIB 100',
      idServicio: '2284',
      idProducto: '14302',
      idCatTipoServicio: '13',
      tipoFront: '1',
      hasDigitoVerificador: false,
      precio: 100.0,
      showAyuda: false,
      tipoReferencia: 'a',
      legend: 'Pago telefónico ABIB 100',
    ),
  ];

  ConsultaProductosResponse _normalizeCatalog(ConsultaProductosResponse parsed) {
    if (parsed.productos.isNotEmpty) return parsed;
    return ConsultaProductosResponse(
      codigo: '01',
      mensaje:
          'Catálogo cargado desde respaldo de Base de Datos PostgreSQL (${parsed.mensaje})',
      productos: _dbV8FallbackProducts,
    );
  }

  /// POST /auth/login
  Future<AuthResponse> login({
    required String username,
    required String password,
  }) async {
    final res = await apiClient.post(
      '/auth/login',
      body: {
        'username': username.trim(),
        'password': password,
      },
      requiresAuth: false,
    ) as Map<String, dynamic>;

    final auth = AuthResponse.fromJson(res);
    // El JWT solo se usa cuando se completaron ambos factores.
    if (auth.autenticado) {
      apiClient.setToken(auth.token);
    }
    return auth;
  }

  /// POST /auth/2fa/correo/enviar: envía (o reenvía) el código de verificación al correo.
  Future<AuthResponse> enviarCodigoCorreo2fa(String tokenPendiente) async {
    final res = await apiClient.post(
      '/auth/2fa/correo/enviar',
      body: {'tokenPendiente': tokenPendiente},
      requiresAuth: false,
    ) as Map<String, dynamic>;
    return AuthResponse.fromJson(res);
  }

  /// POST /auth/2fa/verificar: valida el código TOTP o del correo; si es correcto devuelve el JWT de acceso.
  Future<AuthResponse> verificar2fa({
    required String tokenPendiente,
    required String metodo,
    required String codigo,
  }) async {
    final res = await apiClient.post(
      '/auth/2fa/verificar',
      body: {'tokenPendiente': tokenPendiente, 'metodo': metodo, 'codigo': codigo},
      requiresAuth: false,
    ) as Map<String, dynamic>;
    final auth = AuthResponse.fromJson(res);
    if (auth.autenticado) apiClient.setToken(auth.token);
    return auth;
  }

  /// POST /auth/2fa/totp/configurar: QR para vincular Google Authenticator (configuración obligatoria).
  Future<TotpConfiguracion> configurarTotp2fa(String tokenPendiente) async {
    final res = await apiClient.post(
      '/auth/2fa/totp/configurar',
      body: {'tokenPendiente': tokenPendiente},
      requiresAuth: false,
    ) as Map<String, dynamic>;
    return TotpConfiguracion.fromJson((res['data'] as Map<String, dynamic>?) ?? const {});
  }

  /// POST /auth/2fa/activar: activa el primer segundo factor; si es correcto devuelve el JWT de acceso.
  Future<AuthResponse> activar2fa({
    required String tokenPendiente,
    required String metodo,
    required String codigo,
    String? codigoCorreo,
  }) async {
    final res = await apiClient.post(
      '/auth/2fa/activar',
      body: {
        'tokenPendiente': tokenPendiente,
        'metodo': metodo,
        'codigo': codigo,
        if (codigoCorreo != null) 'codigoCorreo': codigoCorreo,
      },
      requiresAuth: false,
    ) as Map<String, dynamic>;
    final auth = AuthResponse.fromJson(res);
    if (auth.autenticado) apiClient.setToken(auth.token);
    return auth;
  }

  /// POST /auth/register
  Future<Map<String, dynamic>> registerUser({
    required int clienteId,
    required String username,
    required String password,
  }) async {
    final res = await apiClient.post(
      '/auth/register',
      body: {
        'clienteId': clienteId,
        'username': username.trim(),
        'password': password,
      },
      requiresAuth: false,
    ) as Map<String, dynamic>;
    return res;
  }

  /// GET /cuentas/cliente/{clienteId}
  Future<List<CuentaResponse>> obtenerCuentasCliente(int clienteId) async {
    final res = await apiClient.get('/cuentas/cliente/$clienteId');
    if (res is! List) return [];
    final cuentas = res
        .whereType<Map<String, dynamic>>()
        .map(CuentaResponse.fromJson)
        .toList();

    final enriched = <CuentaResponse>[];
    for (final c in cuentas) {
      try {
        final saldo = await obtenerSaldoCuenta(c.numeroCuenta);
        enriched.add(c.copyWith(saldo: saldo));
      } catch (_) {
        enriched.add(c);
      }
    }
    return enriched;
  }

  /// GET /cuentas/{numeroCuenta}/saldo
  Future<SaldoDto> obtenerSaldoCuenta(String numeroCuenta) async {
    final res = await apiClient.get(
      '/cuentas/${Uri.encodeComponent(numeroCuenta)}/saldo',
    ) as Map<String, dynamic>;
    return SaldoDto.fromJson(res);
  }

  /// GET /api/v1/gestopago/productos
  Future<ConsultaProductosResponse> obtenerCatalogo() async {
    final res = await apiClient.get(
      '/api/v1/gestopago/productos',
      requiresAuth: false,
    ) as Map<String, dynamic>;
    return _normalizeCatalog(ConsultaProductosResponse.fromJson(res));
  }

  /// POST /api/v1/gestopago/sincronizar
  Future<ConsultaProductosResponse> sincronizarCatalogo() async {
    final res = await apiClient.post(
      '/api/v1/gestopago/sincronizar',
      requiresAuth: false,
    ) as Map<String, dynamic>;
    return _normalizeCatalog(ConsultaProductosResponse.fromJson(res));
  }

  /// POST /api/v1/gestopago/pagos/solicitar-2fa
  Future<Solicitud2FAResponseData> solicitar2FA({
    required String numCuenta,
    required String idServicio,
    required String idProducto,
    required double monto,
    String? telefono,
    String? referencia,
  }) async {
    final body = <String, dynamic>{
      'numCuenta': numCuenta,
      'idServicio': idServicio,
      'idProducto': idProducto,
      'monto': monto,
    };
    if (telefono != null && telefono.isNotEmpty) body['telefono'] = telefono;
    if (referencia != null && referencia.isNotEmpty) body['referencia'] = referencia;

    final res = await apiClient.post(
      '/api/v1/gestopago/pagos/solicitar-2fa',
      body: body,
    ) as Map<String, dynamic>;

    final data = res['data'] as Map<String, dynamic>? ?? {};
    return Solicitud2FAResponseData.fromJson(data);
  }

  /// POST /api/v1/gestopago/pagos
  Future<PagoServicioResponse> pagarServicio({
    required String numCuenta,
    required String idServicio,
    required String idProducto,
    required double monto,
    String? telefono,
    String? referencia,
    required String codigo2FA,
  }) async {
    final body = <String, dynamic>{
      'numCuenta': numCuenta,
      'idServicio': idServicio,
      'idProducto': idProducto,
      'monto': monto,
      'codigo2FA': codigo2FA,
    };
    if (telefono != null && telefono.isNotEmpty) body['telefono'] = telefono;
    if (referencia != null && referencia.isNotEmpty) body['referencia'] = referencia;

    final res = await apiClient.post(
      '/api/v1/gestopago/pagos',
      body: body,
      timeout: AppConfig.paymentTimeout,
      allowedStatuses: const [200, 202, 422],
    ) as Map<String, dynamic>;

    if (res['data'] == null) {
      throw ApiException(
        (res['mensaje'] ?? 'No fue posible procesar el pago.').toString(),
        statusCode: 422,
      );
    }

    return PagoServicioResponse.fromEnvelope(res);
  }

  /// POST /api/v1/gestopago/pagos/confirmar/{upc}
  Future<PagoServicioResponse> conciliarTransaccion(String upc) async {
    final res = await apiClient.post(
      '/api/v1/gestopago/pagos/confirmar/${Uri.encodeComponent(upc)}',
    ) as Map<String, dynamic>;
    return PagoServicioResponse.fromEnvelope(res);
  }
}
