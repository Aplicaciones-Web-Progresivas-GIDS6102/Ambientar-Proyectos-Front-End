import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../theme/app_theme.dart';

/// Seguridad de la cuenta (igual que la web): Google Authenticator y código por correo.
/// El backend exige que siempre quede al menos un método activo.
class SeguridadScreen extends StatefulWidget {
  final AppStateController controller;

  const SeguridadScreen({super.key, required this.controller});

  @override
  State<SeguridadScreen> createState() => _SeguridadScreenState();
}

class _SeguridadScreenState extends State<SeguridadScreen> {
  bool _cargando = true;
  String? _errorCarga;
  bool _totp = false;
  bool _correo = false;

  // Google Authenticator
  TotpConfiguracion? _qr;
  final _codigoTotp = TextEditingController();
  String? _errorTotp;

  // Correo
  bool _codigoCorreoEnviado = false;
  final _codigoCorreo = TextEditingController();
  String? _errorCorreo;

  bool _procesando = false;
  String? _aviso;

  @override
  void initState() {
    super.initState();
    _cargar();
  }

  @override
  void dispose() {
    _codigoTotp.dispose();
    _codigoCorreo.dispose();
    super.dispose();
  }

  Future<void> _cargar() async {
    setState(() {
      _cargando = true;
      _errorCarga = null;
    });
    try {
      final e = await widget.controller.apiService.estadoDosFactores();
      setState(() {
        _totp = e['totp'] ?? false;
        _correo = e['correo'] ?? false;
      });
    } catch (e) {
      setState(() => _errorCarga = e.toString());
    } finally {
      if (mounted) setState(() => _cargando = false);
    }
  }

  bool _seis(String v) => RegExp(r'^\d{6}$').hasMatch(v);

  Future<void> _accion(Future<void> Function() f, void Function(String) error) async {
    setState(() {
      _procesando = true;
      _aviso = null;
    });
    try {
      await f();
    } catch (e) {
      if (mounted) setState(() => error(e.toString()));
    } finally {
      if (mounted) setState(() => _procesando = false);
    }
  }

  // ── Google Authenticator ──
  Future<void> _configurarTotp() => _accion(() async {
        final qr = await widget.controller.apiService.configurarTotp();
        setState(() {
          _qr = qr;
          _codigoTotp.clear();
          _errorTotp = null;
        });
      }, (e) => _errorTotp = e);

  Future<void> _confirmarTotp() async {
    if (!_seis(_codigoTotp.text)) {
      setState(() => _errorTotp = 'Escribe los 6 dígitos de la app.');
      return;
    }
    await _accion(() async {
      final api = widget.controller.apiService;
      final msg = _totp ? await api.desactivarTotp(_codigoTotp.text) : await api.activarTotp(_codigoTotp.text);
      setState(() {
        _aviso = msg;
        _totp = !_totp;
        _qr = null;
        _codigoTotp.clear();
        _errorTotp = null;
      });
    }, (e) => _errorTotp = e);
  }

  // ── Correo ──
  Future<void> _enviarCorreo() => _accion(() async {
        final msg = await widget.controller.apiService.enviarCodigoGestion();
        setState(() {
          _aviso = msg;
          _codigoCorreoEnviado = true;
          _errorCorreo = null;
        });
      }, (e) => _errorCorreo = e);

  Future<void> _confirmarCorreo() async {
    if (!_seis(_codigoCorreo.text)) {
      setState(() => _errorCorreo = 'Escribe los 6 dígitos del código del correo.');
      return;
    }
    await _accion(() async {
      final api = widget.controller.apiService;
      final msg = _correo ? await api.desactivarCorreo2fa(_codigoCorreo.text) : await api.activarCorreo2fa(_codigoCorreo.text);
      setState(() {
        _aviso = msg;
        _correo = !_correo;
        _codigoCorreoEnviado = false;
        _codigoCorreo.clear();
        _errorCorreo = null;
      });
    }, (e) => _errorCorreo = e);
  }

  Widget _campo(TextEditingController c, String etiqueta, String? error) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 10),
        child: TextField(
          controller: c,
          enabled: !_procesando,
          keyboardType: TextInputType.number,
          maxLength: 6,
          textAlign: TextAlign.center,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          style: const TextStyle(fontSize: 20, letterSpacing: 6, fontWeight: FontWeight.w700),
          decoration: InputDecoration(labelText: etiqueta, errorText: error, errorMaxLines: 3, counterText: ''),
        ),
      );

  Widget _insignia(bool activo) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        decoration: BoxDecoration(
          color: activo ? AppColors.successBg : AppColors.warningBg,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(activo ? 'ACTIVO' : 'INACTIVO',
            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: activo ? AppColors.success : AppColors.warning)),
      );

  Widget _tarjetaTotp() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            const Icon(Icons.phonelink_lock, color: AppColors.primary),
            const SizedBox(width: 8),
            const Expanded(child: Text('Google Authenticator', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
            _insignia(_totp),
          ]),
          const SizedBox(height: 8),
          Text(
            _totp
                ? 'Para desactivarlo escribe un código vigente de la app. Debe quedar activa la verificación por correo.'
                : 'Usa los códigos de 6 dígitos de la app Google Authenticator al iniciar sesión.',
            style: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
          ),
          if (!_totp && _qr == null) ...[
            const SizedBox(height: 12),
            ElevatedButton.icon(
              onPressed: _procesando ? null : _configurarTotp,
              icon: const Icon(Icons.qr_code),
              label: const Text('Configurar Google Authenticator'),
            ),
            if (_errorTotp != null) Text(_errorTotp!, style: const TextStyle(color: AppColors.danger, fontSize: 12.5)),
          ],
          if (!_totp && _qr != null) ...[
            const SizedBox(height: 12),
            const Text('1. En Google Authenticator toca + → Escanear un código QR.\n2. Escribe el código que muestra la app.'),
            const SizedBox(height: 12),
            if (_qr!.qrBase64.contains(','))
              Center(child: Image.memory(base64Decode(_qr!.qrBase64.split(',').last), width: 200, height: 200)),
            const SizedBox(height: 8),
            SelectableText('Clave manual: ${_qr!.secreto}', textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700)),
            TextButton.icon(
              onPressed: () => Clipboard.setData(ClipboardData(text: _qr!.secreto)),
              icon: const Icon(Icons.copy),
              label: const Text('Copiar clave'),
            ),
            _campo(_codigoTotp, 'Código de la app', _errorTotp),
            ElevatedButton(onPressed: _procesando ? null : _confirmarTotp, child: const Text('Confirmar y activar')),
            TextButton(onPressed: _procesando ? null : () => setState(() => _qr = null), child: const Text('Cancelar')),
          ],
          if (_totp) ...[
            _campo(_codigoTotp, 'Código de la app', _errorTotp),
            OutlinedButton(onPressed: _procesando ? null : _confirmarTotp, child: const Text('Desactivar Google Authenticator')),
          ],
        ]),
      ),
    );
  }

  Widget _tarjetaCorreo() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Row(children: [
            const Icon(Icons.mail_outline, color: AppColors.primary),
            const SizedBox(width: 8),
            const Expanded(child: Text('Código por correo', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
            _insignia(_correo),
          ]),
          const SizedBox(height: 8),
          Text(
            _correo
                ? 'Al iniciar sesión puedes recibir un código en tu correo. Solo puedes desactivarlo si Google Authenticator está activo.'
                : 'Actívalo para poder recibir el código de acceso en tu correo.',
            style: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
          ),
          const SizedBox(height: 12),
          if (!_codigoCorreoEnviado)
            ElevatedButton.icon(
              onPressed: _procesando ? null : _enviarCorreo,
              icon: const Icon(Icons.mail),
              label: Text(_correo ? 'Desactivar verificación por correo' : 'Activar verificación por correo'),
            )
          else ...[
            _campo(_codigoCorreo, 'Código del correo', _errorCorreo),
            ElevatedButton(
              onPressed: _procesando ? null : _confirmarCorreo,
              child: Text(_correo ? 'Confirmar desactivación' : 'Confirmar activación'),
            ),
            TextButton(
              onPressed: _procesando ? null : () => setState(() => _codigoCorreoEnviado = false),
              child: const Text('Cancelar'),
            ),
          ],
          if (_errorCorreo != null && !_codigoCorreoEnviado)
            Text(_errorCorreo!, style: const TextStyle(color: AppColors.danger, fontSize: 12.5)),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Seguridad de la cuenta')),
      body: _cargando
          ? const Center(child: CircularProgressIndicator())
          : ListView(padding: const EdgeInsets.all(16), children: [
              const Text(
                'Tu inicio de sesión siempre pide un segundo factor además de la contraseña. '
                'Puedes usar Google Authenticator, un código por correo o ambos; debe quedar al menos uno activo.',
                style: TextStyle(color: AppColors.textSecondary),
              ),
              const SizedBox(height: 12),
              if (_errorCarga != null)
                Card(
                  color: AppColors.dangerBg,
                  child: ListTile(
                    title: Text(_errorCarga!, style: const TextStyle(color: AppColors.danger)),
                    trailing: TextButton(onPressed: _cargar, child: const Text('Reintentar')),
                  ),
                ),
              if (_aviso != null)
                Card(
                  color: AppColors.successBg,
                  child: ListTile(
                    leading: const Icon(Icons.check_circle, color: AppColors.success),
                    title: Text(_aviso!),
                  ),
                ),
              if (_errorCarga == null) ...[_tarjetaTotp(), const SizedBox(height: 12), _tarjetaCorreo()],
            ]),
    );
  }
}
