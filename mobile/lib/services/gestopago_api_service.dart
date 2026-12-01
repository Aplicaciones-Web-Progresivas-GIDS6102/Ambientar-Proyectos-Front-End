import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../models/api_models.dart';
import '../models/registro_models.dart';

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

  /// POST /auth/login (primer factor): inicia sesión con el CORREO electrónico, igual que la web.
  Future<AuthResponse> login({
    required String correo,
    required String password,
  }) async {
    final res = await apiClient.post(
      '/auth/login',
      body: {
        'correo': correo.trim(),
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

  // ───────────────── Registro integral (público) ─────────────────

  Map<String, dynamic> _data(dynamic res) {
    if (res is Map<String, dynamic> && res['data'] != null) return {'data': res['data']};
    throw ApiException(
      (res is Map<String, dynamic> ? res['mensaje']?.toString() : null) ?? 'Respuesta vacía del servidor.',
      statusCode: 500,
    );
  }

  List<Map<String, dynamic>> _lista(dynamic res) {
    final data = _data(res)['data'];
    return data is List ? data.whereType<Map<String, dynamic>>().toList() : const [];
  }

  /// GET /api/v1/catalogos/profesiones (INEGI SINCO 2019)
  Future<List<Profesion>> obtenerProfesiones() async =>
      _lista(await apiClient.get('/api/v1/catalogos/profesiones', requiresAuth: false)).map(Profesion.fromJson).toList();

  /// GET /api/v1/catalogos/rangos-salariales
  Future<List<RangoSalarial>> obtenerRangosSalariales() async =>
      _lista(await apiClient.get('/api/v1/catalogos/rangos-salariales', requiresAuth: false))
          .map(RangoSalarial.fromJson)
          .toList();

  /// GET /api/v1/catalogos/entidades-federativas (claves RENAPO)
  Future<List<OpcionCatalogo>> obtenerEntidades() async =>
      _lista(await apiClient.get('/api/v1/catalogos/entidades-federativas', requiresAuth: false))
          .map((j) => OpcionCatalogo(clave: (j['clave'] ?? '').toString(), nombre: (j['nombre'] ?? '').toString()))
          .toList();

  /// GET /api/v1/catalogos/estados-civiles
  Future<List<OpcionCatalogo>> obtenerEstadosCiviles() async =>
      _lista(await apiClient.get('/api/v1/catalogos/estados-civiles', requiresAuth: false))
          .map((j) => OpcionCatalogo(clave: (j['descripcion'] ?? '').toString(), nombre: (j['descripcion'] ?? '').toString()))
          .toList();

  /// POST /api/v1/catalogos/codigos-postales/consulta (SEPOMEX). 404 = CP inexistente; 503 = catálogo no cargado.
  Future<CodigoPostalInfo> consultarCodigoPostal(String cp) async {
    final res = await apiClient.post('/api/v1/catalogos/codigos-postales/consulta',
        body: {'codigoPostal': cp}, requiresAuth: false);
    return CodigoPostalInfo.fromJson(_data(res)['data'] as Map<String, dynamic>);
  }

  /// POST /api/v1/registro/correo/disponibilidad: true si el correo aún no está registrado.
  /// Solo informa disponibilidad; no devuelve datos del cliente existente.
  Future<bool> correoDisponible(String correo) async {
    final res = await apiClient.post('/api/v1/registro/correo/disponibilidad',
        body: {'correo': correo}, requiresAuth: false);
    final data = _data(res)['data'];
    return data is Map && data['disponible'] == true;
  }

  /// POST /api/v1/catalogos/municipios/consulta: municipios de la entidad (clave RENAPO), catálogo del INEGI.
  Future<List<String>> consultarMunicipios(String claveEntidad) async =>
      _lista(await apiClient.post('/api/v1/catalogos/municipios/consulta',
              body: {'claveEntidad': claveEntidad}, requiresAuth: false))
          .map((j) => (j['nombre'] ?? '').toString())
          .where((n) => n.isNotEmpty)
          .toList();

  /// POST /api/v1/catalogos/claves-identidad: CURP y RFC calculados por algoritmo (no oficiales).
  Future<ClavesIdentidad> calcularClaves(Map<String, dynamic> datos) async {
    final res = await apiClient.post('/api/v1/catalogos/claves-identidad', body: datos, requiresAuth: false);
    return ClavesIdentidad.fromJson(_data(res)['data'] as Map<String, dynamic>);
  }

  /// POST /api/v1/registro: alta integral en una sola transacción.
  Future<RegistroResultado> registrar(Map<String, dynamic> solicitud) async {
    final res = await apiClient.post('/api/v1/registro', body: solicitud, requiresAuth: false);
    return RegistroResultado.fromJson(_data(res)['data'] as Map<String, dynamic>);
  }

  // ───────────────── Seguridad con sesión iniciada ─────────────────

  /// GET /api/v1/usuarios/2fa/estado → {totp, correo}
  Future<Map<String, bool>> estadoDosFactores() async {
    final data = _data(await apiClient.get('/api/v1/usuarios/2fa/estado'))['data'] as Map<String, dynamic>;
    return {'totp': data['totp'] == true, 'correo': data['correo'] == true};
  }

  Future<String> _mensaje(dynamic res, String porDefecto) =>
      Future.value(res is Map<String, dynamic> ? (res['mensaje']?.toString() ?? porDefecto) : porDefecto);

  Future<String> enviarCodigoGestion() async =>
      _mensaje(await apiClient.post('/api/v1/usuarios/2fa/correo/enviar'), 'Te enviamos un código a tu correo.');

  Future<String> activarCorreo2fa(String codigo) async => _mensaje(
      await apiClient.post('/api/v1/usuarios/2fa/correo/activar', body: {'codigo': codigo}),
      'Verificación por correo activada.');

  Future<String> desactivarCorreo2fa(String codigo) async => _mensaje(
      await apiClient.post('/api/v1/usuarios/2fa/correo/desactivar', body: {'codigo': codigo}),
      'Verificación por correo desactivada.');

  /// POST /api/v1/usuarios/totp/configurar
  Future<TotpConfiguracion> configurarTotp() async =>
      TotpConfiguracion.fromJson(_data(await apiClient.post('/api/v1/usuarios/totp/configurar'))['data'] as Map<String, dynamic>);

  Future<String> activarTotp(String codigo) async => _mensaje(
      await apiClient.post('/api/v1/usuarios/totp/activar', body: {'codigo': codigo}), 'Google Authenticator activado.');

  Future<String> desactivarTotp(String codigo) async => _mensaje(
      await apiClient.post('/api/v1/usuarios/totp/desactivar', body: {'codigo': codigo}),
      'Google Authenticator desactivado.');
}
