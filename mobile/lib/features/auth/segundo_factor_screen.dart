import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/network/api_client.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../theme/app_theme.dart';

/// Segundo factor obligatorio del inicio de sesión.
/// - SEGUNDO_FACTOR_REQUERIDO: pide el código de Google Authenticator o del correo.
/// - CONFIGURACION_2FA_REQUERIDA: obliga a configurar un método antes de entrar.
/// Al terminar hace `Navigator.pop` (con un mensaje si hay que volver a iniciar sesión).
class SegundoFactorScreen extends StatefulWidget {
  final AppStateController controller;
  final AuthResponse pendiente;

  const SegundoFactorScreen({super.key, required this.controller, required this.pendiente});

  @override
  State<SegundoFactorScreen> createState() => _SegundoFactorScreenState();
}

class _SegundoFactorScreenState extends State<SegundoFactorScreen> {
  static const int _esperaReenvio = 30;

  final _codigoCtrl = TextEditingController();
  final _codigoCorreoCtrl = TextEditingController();

  late String? _metodo; // TOTP | EMAIL (null = eligiendo en configuración)
  bool _procesando = false;
  bool _correoEnviado = false;
  String? _error;
  String? _aviso;
  TotpConfiguracion? _qr;
  int _restantes = 0;
  Timer? _timer;

  bool get _configurando => widget.pendiente.estado == AuthResponse.configuracionRequerida;
  String get _token => widget.pendiente.tokenPendiente ?? '';
  String get _correo => widget.pendiente.correoEnmascarado ?? 'tu correo';

  @override
  void initState() {
    super.initState();
    if (_configurando) {
      _metodo = null;
    } else {
      _metodo = widget.pendiente.metodoSugerido ??
          (widget.pendiente.metodos.isNotEmpty ? widget.pendiente.metodos.first : 'TOTP');
      if (widget.pendiente.correoEnviado == false) {
        // El proveedor no confirmó el correo: se informa como error (nunca como «código enviado») y se puede reenviar ya.
        _error = widget.pendiente.mensaje ?? 'No pudimos enviar el código a tu correo. Usa «Reenviar código».';
      } else {
        _aviso = widget.pendiente.mensaje;
        if (_metodo == 'EMAIL') {
          _correoEnviado = true;
          _iniciarEspera();
        }
      }
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _codigoCtrl.dispose();
    _codigoCorreoCtrl.dispose();
    super.dispose();
  }

  void _iniciarEspera() {
    _timer?.cancel();
    setState(() => _restantes = _esperaReenvio);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) return t.cancel();
      setState(() => _restantes--);
      if (_restantes <= 0) t.cancel();
    });
  }

  /// Errores del segundo factor: si la verificación venció, vuelve al login; si no, muestra el mensaje.
  void _fallar(Object e) {
    final mensaje = e.toString();
    final reiniciar = e is ApiException &&
        e.statusCode == 401 &&
        RegExp(r'inicia sesión de nuevo|expiró o no es válida|tiempo para completar', caseSensitive: false)
            .hasMatch(mensaje);
    if (reiniciar) {
      Navigator.pop(context, mensaje);
      return;
    }
    setState(() => _error = mensaje);
  }

  Future<void> _ejecutar(Future<void> Function() accion) async {
    setState(() {
      _procesando = true;
      _error = null;
    });
    try {
      await accion();
    } catch (e) {
      if (mounted) _fallar(e);
    } finally {
      if (mounted) setState(() => _procesando = false);
    }
  }

  Future<void> _enviarCorreo() => _ejecutar(() async {
        final r = await widget.controller.apiService.enviarCodigoCorreo2fa(_token);
        setState(() {
          _correoEnviado = true;
          _aviso = r.mensaje ?? 'Te enviamos un código a $_correo.';
        });
        _iniciarEspera();
      });

  Future<void> _terminar(AuthResponse r) async {
    if (!r.autenticado) {
      setState(() => _error = 'No se completó la verificación. Intenta de nuevo.');
      return;
    }
    await widget.controller.completarLogin(r);
    if (mounted) Navigator.pop(context);
  }

  bool _seisDigitos(String v) => RegExp(r'^\d{6}$').hasMatch(v);

  Future<void> _verificar() async {
    final codigo = _codigoCtrl.text.trim();
    if (!_seisDigitos(codigo)) {
      setState(() => _error = 'Escribe los 6 dígitos del código.');
      return;
    }
    await _ejecutar(() async {
      try {
        final r = await widget.controller.apiService
            .verificar2fa(tokenPendiente: _token, metodo: _metodo!, codigo: codigo);
        await _terminar(r);
      } finally {
        _codigoCtrl.clear();
      }
    });
  }

  Future<void> _elegir(String metodo) async {
    setState(() {
      _metodo = metodo;
      _error = null;
      _aviso = null;
      _codigoCtrl.clear();
      _codigoCorreoCtrl.clear();
    });
    if (metodo == 'TOTP') {
      await _ejecutar(() async {
        final qr = await widget.controller.apiService.configurarTotp2fa(_token);
        setState(() => _qr = qr);
      });
    }
  }

  Future<void> _activar() async {
    final codigo = _codigoCtrl.text.trim();
    final codigoCorreo = _codigoCorreoCtrl.text.trim();
    if (!_seisDigitos(codigo) || (_metodo == 'TOTP' && !_seisDigitos(codigoCorreo))) {
      setState(() => _error = 'Escribe los 6 dígitos de cada código.');
      return;
    }
    await _ejecutar(() async {
      final r = await widget.controller.apiService.activar2fa(
        tokenPendiente: _token,
        metodo: _metodo!,
        codigo: codigo,
        codigoCorreo: _metodo == 'TOTP' ? codigoCorreo : null,
      );
      await _terminar(r);
    });
  }

  Future<void> _cambiarMetodoVerificacion(String nuevo) async {
    setState(() {
      _metodo = nuevo;
      _error = null;
      _codigoCtrl.clear();
      _aviso = nuevo == 'TOTP' ? 'Escribe el código de 6 dígitos de Google Authenticator.' : null;
    });
    if (nuevo == 'EMAIL') await _enviarCorreo();
  }

  // ───────────────── UI ─────────────────

  Widget _campoCodigo(TextEditingController ctrl, String etiqueta, {bool enabled = true}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: TextField(
        controller: ctrl,
        enabled: enabled && !_procesando,
        keyboardType: TextInputType.number,
        maxLength: 6,
        textAlign: TextAlign.center,
        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        style: const TextStyle(fontSize: 22, letterSpacing: 8, fontWeight: FontWeight.w700),
        decoration: InputDecoration(labelText: etiqueta, counterText: '', hintText: '123456'),
      ),
    );
  }

  Widget _boton(String texto, IconData icono, VoidCallback? onPressed) {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: _procesando ? null : onPressed,
        icon: _procesando
            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
            : Icon(icono),
        label: Text(_procesando ? 'Verificando...' : texto),
      ),
    );
  }

  Widget _alerta(String texto, {bool esError = false}) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: esError ? AppColors.dangerBg : AppColors.lightBlue,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(texto,
          style: TextStyle(color: esError ? AppColors.danger : AppColors.navy, fontSize: 13.5)),
    );
  }

  Widget _botonReenviar() {
    final texto = !_correoEnviado
        ? 'Enviar código a $_correo'
        : (_restantes > 0 ? 'Reenviar en $_restantes s' : 'Reenviar código');
    return TextButton.icon(
      onPressed: (_procesando || _restantes > 0) ? null : _enviarCorreo,
      icon: const Icon(Icons.mail_outline),
      label: Text(texto),
    );
  }

  Widget _verificacion() {
    final metodos = widget.pendiente.metodos;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
            _metodo == 'TOTP'
                ? 'Código de Google Authenticator'
                : (_correoEnviado ? 'Código enviado a tu correo' : 'No pudimos enviar el código'),
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        Text(
          _metodo == 'TOTP'
              ? 'Abre Google Authenticator y escribe el código de Banco GestoPago.'
              : 'Revisa tu bandeja de entrada ($_correo) y escribe el código.',
          style: const TextStyle(color: AppColors.textSecondary),
        ),
        const SizedBox(height: 16),
        if (_error != null) _alerta(_error!, esError: true) else if (_aviso != null) _alerta(_aviso!),
        _campoCodigo(_codigoCtrl, 'Código de verificación'),
        _boton('Verificar y entrar', Icons.verified_user, _verificar),
        const SizedBox(height: 8),
        if (_metodo == 'EMAIL') _botonReenviar(),
        if (metodos.contains('EMAIL') && _metodo != 'EMAIL')
          TextButton.icon(
            onPressed: _procesando ? null : () => _cambiarMetodoVerificacion('EMAIL'),
            icon: const Icon(Icons.mail_outline),
            label: const Text('Recibir código por correo'),
          ),
        if (metodos.contains('TOTP') && _metodo != 'TOTP')
          TextButton.icon(
            onPressed: _procesando ? null : () => _cambiarMetodoVerificacion('TOTP'),
            icon: const Icon(Icons.phonelink_lock),
            label: const Text('Usar Google Authenticator'),
          ),
      ],
    );
  }

  Widget _opcion(String titulo, String detalle, IconData icono, String metodo) {
    return Card(
      child: ListTile(
        leading: Icon(icono, color: AppColors.primary, size: 30),
        title: Text(titulo, style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text(detalle),
        trailing: const Icon(Icons.chevron_right),
        onTap: _procesando ? null : () => _elegir(metodo),
      ),
    );
  }

  Widget _configuracion() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('Configura tu verificación en dos pasos',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
        const SizedBox(height: 6),
        const Text(
          'Por seguridad, tu cuenta necesita un segundo factor antes de entrar. Solo lo harás una vez.',
          style: TextStyle(color: AppColors.textSecondary),
        ),
        const SizedBox(height: 16),
        if (_error != null) _alerta(_error!, esError: true) else if (_aviso != null) _alerta(_aviso!),
        if (_metodo == null) ...[
          _opcion('Código por correo', 'Recibirás un código en $_correo cada vez que inicies sesión.',
              Icons.mail_outline, 'EMAIL'),
          _opcion('Google Authenticator',
              'Usa los códigos de la app. Para vincularla confirmaremos también tu correo.',
              Icons.phonelink_lock, 'TOTP'),
        ],
        if (_metodo == 'EMAIL') ...[
          const Text('Te enviaremos un código para confirmar que este correo es tuyo.'),
          const SizedBox(height: 8),
          _botonReenviar(),
          if (_correoEnviado) ...[
            _campoCodigo(_codigoCtrl, 'Código del correo'),
            _boton('Activar y entrar', Icons.verified_user, _activar),
          ],
        ],
        if (_metodo == 'TOTP') ...[
          if (_qr == null && _procesando) const Center(child: CircularProgressIndicator()),
          if (_qr != null) ...[
            const Text('1. En Google Authenticator toca + → Escanear un código QR.\n'
                '2. Escribe el código de la app.\n'
                '3. Pide el código de tu correo y escríbelo también.'),
            const SizedBox(height: 12),
            if (_qr!.qrBase64.contains(','))
              Center(
                child: Image.memory(base64Decode(_qr!.qrBase64.split(',').last),
                    width: 200, height: 200, gaplessPlayback: true),
              ),
            const SizedBox(height: 8),
            SelectableText('Clave manual: ${_qr!.secreto}',
                textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700)),
            TextButton.icon(
              onPressed: () => Clipboard.setData(ClipboardData(text: _qr!.secreto)),
              icon: const Icon(Icons.copy),
              label: const Text('Copiar clave'),
            ),
            _campoCodigo(_codigoCtrl, 'Código de Google Authenticator'),
            _botonReenviar(),
            _campoCodigo(_codigoCorreoCtrl, 'Código del correo', enabled: _correoEnviado),
            _boton('Activar y entrar', Icons.verified_user, _activar),
          ],
        ],
        if (_metodo != null)
          TextButton.icon(
            onPressed: _procesando
                ? null
                : () => setState(() {
                      _metodo = null;
                      _qr = null;
                      _error = null;
                      _aviso = null;
                    }),
            icon: const Icon(Icons.arrow_back),
            label: const Text('Elegir otro método'),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Verificación en dos pasos')),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: _configurando ? _configuracion() : _verificacion(),
        ),
      ),
    );
  }
}
