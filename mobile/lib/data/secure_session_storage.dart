import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/api_models.dart';

/// Persistencia segura de sesión y de folios ejecutados por el usuario autenticado.
/// Nunca almacena contraseñas en texto plano.
class SecureSessionStorage {
  static const String _keyToken = 'gp_mobile_jwt_token';
  static const String _keyUsername = 'gp_mobile_username';
  static const String _keyClienteId = 'gp_mobile_cliente_id';
  static const String _keyHistoryPrefix = 'gp_mobile_tx_history_';

  Future<void> saveSession(AuthResponse auth) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_keyToken, auth.token);
    await prefs.setString(_keyUsername, auth.username);
    await prefs.setInt(_keyClienteId, auth.clienteId);
  }

  Future<AuthResponse?> readSession() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString(_keyToken);
    final username = prefs.getString(_keyUsername);
    final clienteId = prefs.getInt(_keyClienteId);

    if (token == null || token.isEmpty || username == null || clienteId == null) {
      return null;
    }

    return AuthResponse(
      token: token,
      tokenType: 'Bearer',
      username: username,
      clienteId: clienteId,
      expiresInSeconds: 86400,
    );
  }

  Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_keyToken);
    await prefs.remove(_keyUsername);
    await prefs.remove(_keyClienteId);
  }

  Future<List<TransaccionRegistro>> readUserTransactions(int clienteId, String username) async {
    final prefs = await SharedPreferences.getInstance();
    final key = '$_keyHistoryPrefix${clienteId}_$username';
    final raw = prefs.getString(key);
    if (raw == null || raw.isEmpty) return [];
    try {
      final list = jsonDecode(raw) as List<dynamic>;
      return list
          .whereType<Map<String, dynamic>>()
          .map(TransaccionRegistro.fromJson)
          .toList();
    } catch (_) {
      return [];
    }
  }

  Future<void> upsertUserTransaction(TransaccionRegistro tx) async {
    final prefs = await SharedPreferences.getInstance();
    final key = '$_keyHistoryPrefix${tx.clienteId}_${tx.username}';
    final current = await readUserTransactions(tx.clienteId, tx.username);
    final idx = current.indexWhere((item) => item.upc == tx.upc);
    if (idx >= 0) {
      current[idx] = tx;
    } else {
      current.insert(0, tx);
    }
    await prefs.setString(
      key,
      jsonEncode(current.map((e) => e.toJson()).toList()),
    );
  }
}
