import 'package:flutter/material.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import 'registro_screen.dart';
import 'segundo_factor_screen.dart';

/// 2. Pantalla de Inicio de Sesión Obligatoria
class LoginScreen extends StatefulWidget {
  final AppStateController controller;

  const LoginScreen({super.key, required this.controller});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _correoCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscurePassword = true;
  bool _loading = false;
  String? _errorMsg;

  @override
  void dispose() {
    _correoCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    widget.controller.clearSessionExpiredAlert();
    setState(() => _errorMsg = null);

    if (!_formKey.currentState!.validate()) return;

    setState(() => _loading = true);
    try {
      final auth = await widget.controller.login(_correoCtrl.text.trim(), _passwordCtrl.text);
      if (!mounted) return;
      if (auth.autenticado) {
        Navigator.pushReplacementNamed(context, AppRoutes.mainShell);
        return;
      }
      // Contraseña correcta: falta el segundo factor o configurarlo.
      final mensaje = await Navigator.push<String?>(
        context,
        MaterialPageRoute(
          builder: (_) => SegundoFactorScreen(controller: widget.controller, pendiente: auth),
        ),
      );
      if (!mounted) return;
      if (widget.controller.isAuthenticated) {
        Navigator.pushReplacementNamed(context, AppRoutes.mainShell);
      } else {
        _passwordCtrl.clear();
        if (mensaje != null) setState(() => _errorMsg = mensaje);
      }
    } catch (e) {
      setState(() => _errorMsg = e.toString());
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  void _abrirRegistro() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => RegistroScreen(controller: widget.controller)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final expiredAlert = widget.controller.sessionExpiredAlert;

    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 28),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Cabecera Identidad Visual GESTO PAGO
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: AppColors.navy,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        alignment: Alignment.center,
                        child: const Text(
                          'GP',
                          style: TextStyle(
                            color: AppColors.turquoise,
                            fontWeight: FontWeight.w900,
                            fontSize: 18,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      const Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'GESTO PAGO',
                            style: TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                              color: AppColors.navy,
                            ),
                          ),
                          Text(
                            'Banca & Pago de Servicios',
                            style: TextStyle(
                              fontSize: 12,
                              color: AppColors.textSecondary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 28),

                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text(
                              'Iniciar Sesión',
                              style: TextStyle(
                                fontSize: 21,
                                fontWeight: FontWeight.w800,
                                color: AppColors.textMain,
                              ),
                            ),
                            const SizedBox(height: 4),
                            const Text(
                              'Ingresa el correo electrónico y la contraseña de tu cuenta.',
                              style: TextStyle(
                                fontSize: 13,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 18),

                            if (expiredAlert != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: AppColors.warningBg,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  expiredAlert,
                                  style: const TextStyle(
                                    color: AppColors.warning,
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 14),
                            ],

                            if (_errorMsg != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: AppColors.dangerBg,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  _errorMsg!,
                                  style: const TextStyle(
                                    color: AppColors.danger,
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 14),
                            ],

                            TextFormField(
                              controller: _correoCtrl,
                              enabled: !_loading,
                              keyboardType: TextInputType.emailAddress,
                              autofillHints: const [AutofillHints.email],
                              textInputAction: TextInputAction.next,
                              decoration: const InputDecoration(
                                labelText: 'Correo electrónico',
                                hintText: 'Ej. nombre@dominio.com',
                                prefixIcon: Icon(Icons.mail_outline),
                              ),
                              // Mismas reglas que la web (LoginPage): obligatorio, máximo 100 y formato de correo.
                              validator: (val) {
                                final correo = (val ?? '').trim();
                                if (correo.isEmpty) return 'Ingrese su correo electrónico.';
                                if (correo.length > 100) return 'El correo no puede exceder 100 caracteres.';
                                if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$').hasMatch(correo)) {
                                  return 'Ingrese un correo electrónico válido, por ejemplo nombre@dominio.com.';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),

                            TextFormField(
                              controller: _passwordCtrl,
                              enabled: !_loading,
                              obscureText: _obscurePassword,
                              decoration: InputDecoration(
                                labelText: 'Contraseña',
                                prefixIcon: const Icon(Icons.lock_outline),
                                suffixIcon: IconButton(
                                  onPressed: () {
                                    setState(() => _obscurePassword = !_obscurePassword);
                                  },
                                  icon: Icon(
                                    _obscurePassword
                                        ? Icons.visibility_outlined
                                        : Icons.visibility_off_outlined,
                                  ),
                                  tooltip: _obscurePassword
                                      ? 'Mostrar contraseña'
                                      : 'Ocultar contraseña',
                                ),
                              ),
                              validator: (val) {
                                if (val == null || val.isEmpty) {
                                  return 'Ingrese su contraseña.';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 22),

                            ElevatedButton.icon(
                              onPressed: _loading ? null : _submit,
                              icon: _loading
                                  ? const SizedBox(
                                      width: 18,
                                      height: 18,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: AppColors.white,
                                      ),
                                    )
                                  : const Icon(Icons.login),
                              label: Text(_loading ? 'Autenticando...' : 'Iniciar Sesión'),
                            ),

                            const SizedBox(height: 14),
                            TextButton(
                              onPressed: _loading ? null : _abrirRegistro,
                              child: const Text('¿Deseas registrar otro cliente o usuario? Registrar cliente / usuario',
                                  textAlign: TextAlign.center),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
