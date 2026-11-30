import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import 'resultado_transaccion_screen.dart';
import 'validacion_referencia_screen.dart';

class ConfirmacionPagoArgs {
  final ValidacionReferenciaArgs validacionArgs;
  final Solicitud2FAResponseData otpData;

  const ConfirmacionPagoArgs({
    required this.validacionArgs,
    required this.otpData,
  });
}

/// 8. Pantalla de Confirmación de Pago con Segundo Factor 2FA (Etapa 4 del Pago)
class ConfirmacionPagoScreen extends StatefulWidget {
  final AppStateController controller;
  final ConfirmacionPagoArgs args;

  const ConfirmacionPagoScreen({
    super.key,
    required this.controller,
    required this.args,
  });

  @override
  State<ConfirmacionPagoScreen> createState() => _ConfirmacionPagoScreenState();
}

class _ConfirmacionPagoScreenState extends State<ConfirmacionPagoScreen> {
  final _otpCtrl = TextEditingController();
  bool _submitting = false;
  bool _reenviando = false;
  String? _errorMsg;

  /// Igual que "Reenviar código 2FA" de la web: solicita un nuevo código para la misma operación.
  Future<void> _reenviarCodigo() async {
    if (_reenviando || _submitting) return;
    setState(() {
      _reenviando = true;
      _errorMsg = null;
    });
    final v = widget.args.validacionArgs;
    try {
      final res = await widget.controller.apiService.solicitar2FA(
        numCuenta: v.numCuenta,
        idServicio: v.producto.idServicio,
        idProducto: v.producto.idProducto,
        monto: v.monto,
        telefono: v.telefono,
        referencia: v.referencia,
      );
      _otpCtrl.clear();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Enviamos un nuevo código a ${res.correoEnmascarado}.')),
      );
    } catch (e) {
      if (mounted) setState(() => _errorMsg = e.toString());
    } finally {
      if (mounted) setState(() => _reenviando = false);
    }
  }

  @override
  void dispose() {
    _otpCtrl.dispose();
    super.dispose();
  }

  Future<void> _confirmarPago() async {
    if (_submitting) return; // Prevención de solicitudes duplicadas

    final otp = _otpCtrl.text.trim();
    if (!RegExp(r'^\d{6}$').hasMatch(otp)) {
      setState(() {
        _errorMsg = 'El código 2FA debe contener exactamente 6 dígitos numéricos.';
      });
      return;
    }

    setState(() {
      _submitting = true;
      _errorMsg = null;
    });

    final v = widget.args.validacionArgs;
    try {
      final result = await widget.controller.apiService.pagarServicio(
        numCuenta: v.numCuenta,
        idServicio: v.producto.idServicio,
        idProducto: v.producto.idProducto,
        monto: v.monto,
        telefono: v.telefono,
        referencia: v.referencia,
        codigo2FA: otp,
      );

      final session = widget.controller.session;
      if (session != null && result.upc.isNotEmpty) {
        await widget.controller.registrarTransaccion(
          TransaccionRegistro(
            upc: result.upc,
            clienteId: session.clienteId,
            username: session.username,
            numCuenta: v.numCuenta,
            idServicio: v.producto.idServicio,
            idProducto: v.producto.idProducto,
            nombreServicio: v.producto.servicio,
            nombreProducto: v.producto.producto,
            categoriaId: v.producto.idCatTipoServicio,
            referencia: v.referencia,
            telefono: v.telefono,
            monto: v.monto,
            moneda: 'MXN',
            estado: result.estado,
            codigoRespuesta: result.codigoInterno,
            mensaje: result.mensaje,
            fechaHora: result.fechaOperacion ?? DateTime.now().toIso8601String(),
            codigoProveedor: result.codigoProveedor,
            numAutorizacion: result.numAutorizacion,
            leyendaProducto: v.producto.legend,
            comprobante: result.comprobante,
            validacionServicio: result.validacionServicio,
          ),
        );
      }

      if (!mounted) return;
      Navigator.pushReplacementNamed(
        context,
        AppRoutes.resultadoTransaccion,
        arguments: ResultadoTransaccionArgs(
          response: result,
          producto: v.producto,
          numCuenta: v.numCuenta,
          referencia: v.referencia ?? v.telefono ?? '',
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMsg = e.toString();
        _submitting = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final v = widget.args.validacionArgs;

    return Scaffold(
      appBar: AppBar(
        title: const Text('4. Confirmación de pago'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Resumen de la Operación',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                  ),
                  const Divider(height: 24),
                  _RowItem('Proveedor', '${v.producto.servicio} — ${v.producto.producto}'),
                  _RowItem('Cuenta Cargo', 'N° ${v.numCuenta}'),
                  _RowItem('Referencia / Teléfono', v.referencia ?? v.telefono ?? '—'),
                  _RowItem('Correo 2FA', widget.args.otpData.correoEnmascarado),
                  const Divider(height: 24),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Importe Total:',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                      Text(
                        AppFormatters.formatCurrency(v.monto),
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w900,
                          color: AppColors.primary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),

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

                  TextField(
                    controller: _otpCtrl,
                    enabled: !_submitting,
                    maxLength: 6,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(
                      labelText: 'Código 2FA (6 dígitos)',
                      hintText: '000000',
                      prefixIcon: Icon(Icons.security),
                    ),
                  ),
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton.icon(
                      onPressed: (_submitting || _reenviando) ? null : _reenviarCodigo,
                      icon: _reenviando
                          ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.refresh, size: 18),
                      label: const Text('Reenviar código 2FA'),
                    ),
                  ),
                  const SizedBox(height: 6),

                  ElevatedButton.icon(
                    onPressed: _submitting ? null : _confirmarPago,
                    icon: _submitting
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: AppColors.white,
                            ),
                          )
                        : const Icon(Icons.lock_outline),
                    label: Text(
                      _submitting
                          ? 'Procesando pago con Gesto Pago...'
                          : 'Confirmar y Ejecutar Pago',
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _RowItem extends StatelessWidget {
  final String label;
  final String value;

  const _RowItem(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: AppColors.textSecondary)),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}
