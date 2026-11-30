import 'package:flutter/foundation.dart';
import '../core/network/api_client.dart';
import '../data/secure_session_storage.dart';
import '../models/api_models.dart';
import '../services/gestopago_api_service.dart';

/// Controlador central de estado (ChangeNotifier) para la aplicación Flutter GESTO PAGO.
class AppStateController extends ChangeNotifier {
  final ApiClient apiClient;
  final GestoPagoApiService apiService;
  final SecureSessionStorage storage;

  AuthResponse? _session;
  List<CuentaResponse> _cuentas = [];
  CuentaResponse? _cuentaActiva;
  bool _loadingCuentas = false;

  List<ProductoDto> _catalogo = [];
  bool _loadingCatalogo = false;
  String? _catalogoError;
  String _catalogoMensaje = '';

  List<TransaccionRegistro> _historial = [];
  bool _loadingHistorial = false;

  String? _sessionExpiredAlert;

  AppStateController({
    ApiClient? apiClient,
    SecureSessionStorage? storage,
  }) : this._(apiClient ?? ApiClient(), storage ?? SecureSessionStorage());

  /// El controlador y el servicio comparten el MISMO ApiClient: así el token restaurado o emitido tras el
  /// segundo factor se usa en todas las peticiones y la sesión expirada se detecta en todas ellas.
  AppStateController._(this.apiClient, this.storage) : apiService = GestoPagoApiService(apiClient) {
    apiClient.onSessionExpired = (msg) {
      logout(sessionExpiredMessage: msg);
    };
  }

  AuthResponse? get session => _session;
  bool get isAuthenticated => _session != null && _session!.token.isNotEmpty;
  List<CuentaResponse> get cuentas => _cuentas;
  CuentaResponse? get cuentaActiva => _cuentaActiva;
  bool get loadingCuentas => _loadingCuentas;

  List<ProductoDto> get catalogo => _catalogo;
  bool get loadingCatalogo => _loadingCatalogo;
  String? get catalogoError => _catalogoError;
  String get catalogoMensaje => _catalogoMensaje;

  List<TransaccionRegistro> get historial => _historial;
  bool get loadingHistorial => _loadingHistorial;
  String? get sessionExpiredAlert => _sessionExpiredAlert;

  void clearSessionExpiredAlert() {
    _sessionExpiredAlert = null;
    notifyListeners();
  }

  Future<bool> restoreSession() async {
    final saved = await storage.readSession();
    if (saved == null) return false;
    _session = saved;
    apiClient.setToken(saved.token);
    notifyListeners();
    await Future.wait([
      refreshCuentas(),
      cargarCatalogo(),
      cargarHistorial(),
    ]);
    return true;
  }

  /// Primer factor. Devuelve la respuesta del backend: si no está AUTENTICADO, la sesión NO se inicia y la UI
  /// debe completar el segundo factor con [completarLogin].
  Future<AuthResponse> login(String username, String password) async {
    _sessionExpiredAlert = null;
    final auth = await apiService.login(username: username, password: password);
    if (auth.autenticado) {
      await completarLogin(auth);
    }
    return auth;
  }

  /// Inicia la sesión solo con la respuesta AUTENTICADO (contraseña + segundo factor validados).
  Future<void> completarLogin(AuthResponse auth) async {
    if (!auth.autenticado) {
      throw StateError('No se completó la verificación en dos pasos.');
    }
    apiClient.setToken(auth.token);
    _session = auth;
    await storage.saveSession(auth);
    notifyListeners();
    await Future.wait([
      refreshCuentas(),
      cargarCatalogo(),
      cargarHistorial(),
    ]);
  }

  Future<void> logout({String? sessionExpiredMessage}) async {
    await storage.clearSession();
    apiClient.setToken(null);
    _session = null;
    _cuentas = [];
    _cuentaActiva = null;
    _historial = [];
    _sessionExpiredAlert = sessionExpiredMessage;
    notifyListeners();
  }

  Future<void> refreshCuentas() async {
    if (_session == null) return;
    _loadingCuentas = true;
    notifyListeners();
    try {
      final list = await apiService.obtenerCuentasCliente(_session!.clienteId);
      _cuentas = list;
      if (_cuentaActiva != null) {
        final match = list.where((c) => c.numeroCuenta == _cuentaActiva!.numeroCuenta);
        _cuentaActiva = match.isNotEmpty ? match.first : (list.isNotEmpty ? list.first : null);
      } else {
        _cuentaActiva = list.isNotEmpty ? list.first : null;
      }
    } catch (_) {
      // Manejado por interceptor si es 401
    } finally {
      _loadingCuentas = false;
      notifyListeners();
    }
  }

  void seleccionarCuenta(String numeroCuenta) {
    final found = _cuentas.where((c) => c.numeroCuenta == numeroCuenta);
    if (found.isNotEmpty) {
      _cuentaActiva = found.first;
      notifyListeners();
    }
  }

  Future<void> cargarCatalogo({bool sincronizar = false}) async {
    _loadingCatalogo = true;
    _catalogoError = null;
    notifyListeners();
    try {
      final res = sincronizar
          ? await apiService.sincronizarCatalogo()
          : await apiService.obtenerCatalogo();
      _catalogo = res.productos;
      _catalogoMensaje = res.mensaje;
    } catch (e) {
      _catalogoError = e.toString();
    } finally {
      _loadingCatalogo = false;
      notifyListeners();
    }
  }

  Future<void> cargarHistorial() async {
    if (_session == null) return;
    _loadingHistorial = true;
    notifyListeners();
    try {
      _historial = await storage.readUserTransactions(
        _session!.clienteId,
        _session!.username,
      );
    } finally {
      _loadingHistorial = false;
      notifyListeners();
    }
  }

  Future<void> registrarTransaccion(TransaccionRegistro tx) async {
    await storage.upsertUserTransaction(tx);
    await cargarHistorial();
    await refreshCuentas();
  }
}
