import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import 'confirmacion_pago_screen.dart';

class ValidacionReferenciaArgs {
  final ProductoDto producto;
  final String numCuenta;
  final double monto;
  final String? telefono;
  final String? referencia;

  const ValidacionReferenciaArgs({
    required this.producto,
    required this.numCuenta,
    required this.monto,
    this.telefono,
    this.referencia,
  });
}

/// 7. Pantalla de Validación de Referencia y Solicitud 2FA (Etapa 3 del Pago)
class ValidacionReferenciaScreen extends StatefulWidget {
  final AppStateController controller;
  final ValidacionReferenciaArgs args;

  const ValidacionReferenciaScreen({
    super.key,
    required this.controller,
    required this.args,
  });

  @override
  State<ValidacionReferenciaScreen> createState() =>
      _ValidacionReferenciaScreenState();
}

class _ValidacionReferenciaScreenState
    extends State<ValidacionReferenciaScreen> {
  bool _loading = true;
  String? _errorMsg;
  Solicitud2FAResponseData? _otpData;

  @override
  void initState() {
    super.initState();
    _ejecutarVerificacion();
  }

  Future<void> _ejecutarVerificacion() async {
    setState(() {
      _loading = true;
      _errorMsg = null;
    });
    try {
      final res = await widget.controller.apiService.solicitar2FA(
        numCuenta: widget.args.numCuenta,
        idServicio: widget.args.producto.idServicio,
        idProducto: widget.args.producto.idProducto,
        monto: widget.args.monto,
        telefono: widget.args.telefono,
        referencia: widget.args.referencia,
      );
      if (!mounted) return;
      setState(() {
        _otpData = res;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMsg = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Etapa 3: Verificación de Referencia'),
      ),
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: _loading
            ? const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    CircularProgressIndicator(),
                    SizedBox(height: 16),
                    Text(
                      'Verificando referencia, producto y saldo con el servidor...',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
              )
            : _errorMsg != null
                ? Card(
                    child: Padding(
                      padding: const EdgeInsets.all(22),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Icon(
                            Icons.cancel_outlined,
                            color: AppColors.danger,
                            size: 52,
                          ),
                          const SizedBox(height: 12),
                          const Text(
                            'Validación Rechazada',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 19,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            _errorMsg!,
                            textAlign: TextAlign.center,
                            style: const TextStyle(color: AppColors.textSecondary),
                          ),
                          const SizedBox(height: 20),
                          OutlinedButton.icon(
                            onPressed: () => Navigator.pop(context),
                            icon: const Icon(Icons.arrow_back),
                            label: const Text('Corregir Datos'),
                          ),
                        ],
                      ),
                    ),
                  )
                : Card(
                    child: Padding(
                      padding: const EdgeInsets.all(22),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Icon(
                            Icons.check_circle_outline,
                            color: AppColors.success,
                            size: 52,
                          ),
                          const SizedBox(height: 12),
                          const Text(
                            'Referencia Validada Correctamente',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 19,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'Se envió el código OTP de 6 dígitos al correo registrado: ${_otpData?.correoEnmascarado}',
                            textAlign: TextAlign.center,
                            style: const TextStyle(color: AppColors.textSecondary),
                          ),
                          const Divider(height: 28),
                          Text(
                            'Proveedor: ${widget.args.producto.servicio} — ${widget.args.producto.producto}',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Referencia / Teléfono: ${widget.args.referencia ?? widget.args.telefono}',
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Importe Verificado: ${AppFormatters.formatCurrency(widget.args.monto)}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              color: AppColors.navy,
                              fontSize: 16,
                            ),
                          ),
                          const SizedBox(height: 22),
                          ElevatedButton.icon(
                            onPressed: () {
                              Navigator.pushNamed(
                                context,
                                AppRoutes.confirmacionPago,
                                arguments: ConfirmacionPagoArgs(
                                  validacionArgs: widget.args,
                                  otpData: _otpData!,
                                ),
                              );
                            },
                            icon: const Icon(Icons.arrow_forward),
                            label: const Text('Continuar a Confirmación del Pago'),
                          ),
                        ],
                      ),
                    ),
                  ),
      ),
    );
  }
}
