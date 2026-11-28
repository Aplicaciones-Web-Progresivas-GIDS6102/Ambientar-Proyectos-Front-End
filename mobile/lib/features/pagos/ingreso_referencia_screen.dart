import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/validators.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import 'validacion_referencia_screen.dart';

/// 6. Pantalla de Ingreso de Referencia (Etapa 2 del Pago)
class IngresoReferenciaScreen extends StatefulWidget {
  final AppStateController controller;
  final ProductoDto producto;

  const IngresoReferenciaScreen({
    super.key,
    required this.controller,
    required this.producto,
  });

  @override
  State<IngresoReferenciaScreen> createState() => _IngresoReferenciaScreenState();
}

class _IngresoReferenciaScreenState extends State<IngresoReferenciaScreen> {
  final _refCtrl = TextEditingController();
  late final TextEditingController _montoCtrl;
  String? _selectedCuenta;
  String? _errorMsg;

  @override
  void initState() {
    super.initState();
    _selectedCuenta = widget.controller.cuentaActiva?.numeroCuenta;
    _montoCtrl = TextEditingController(
      text: widget.producto.precio > 0
          ? widget.producto.precio.toStringAsFixed(2)
          : '',
    );
  }

  @override
  void dispose() {
    _refCtrl.dispose();
    _montoCtrl.dispose();
    super.dispose();
  }

  void _continuarAValidacion() {
    setState(() => _errorMsg = null);

    final check = AppValidators.validatePaymentInput(
      producto: widget.producto,
      rawInput: _refCtrl.text,
      rawMonto: _montoCtrl.text,
      numCuenta: _selectedCuenta ?? '',
    );

    if (!check.valid || check.monto == null) {
      setState(() => _errorMsg = check.error);
      return;
    }

    Navigator.pushNamed(
      context,
      AppRoutes.validacionReferencia,
      arguments: ValidacionReferenciaArgs(
        producto: widget.producto,
        numCuenta: _selectedCuenta!,
        monto: check.monto!,
        telefono: check.telefono,
        referencia: check.referencia,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cuentas = widget.controller.cuentas;
    final isFixedPrice = widget.producto.precio > 0;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Etapa 2: Ingreso de Referencia'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    '${widget.producto.servicio} — ${widget.producto.producto}',
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    widget.producto.legend.isNotEmpty
                        ? widget.producto.legend
                        : 'Ingrese el número telefónico (10 dígitos) o la referencia del servicio.',
                    style: const TextStyle(
                      fontSize: 13,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 18),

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

                  DropdownButtonFormField<String>(
                    initialValue: _selectedCuenta,
                    decoration: const InputDecoration(
                      labelText: 'Cuenta Bancaria de Cargo',
                      prefixIcon: Icon(Icons.account_balance_wallet_outlined),
                    ),
                    items: cuentas
                        .map(
                          (c) => DropdownMenuItem(
                            value: c.numeroCuenta,
                            child: Text(
                              'N° ${c.numeroCuenta} (${AppFormatters.formatCurrency(c.saldo?.saldoDisponible)})',
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (val) {
                      if (val != null) {
                        setState(() => _selectedCuenta = val);
                        widget.controller.seleccionarCuenta(val);
                      }
                    },
                  ),
                  const SizedBox(height: 16),

                  TextField(
                    controller: _refCtrl,
                    maxLength: 50,
                    decoration: const InputDecoration(
                      labelText: 'Referencia o Teléfono (10 dígitos)',
                      hintText: 'Ej. 4771234567 o REF-987654',
                      prefixIcon: Icon(Icons.tag),
                    ),
                  ),
                  const SizedBox(height: 10),

                  TextField(
                    controller: _montoCtrl,
                    readOnly: isFixedPrice,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: 'Importe a Pagar (MXN)',
                      prefixIcon: const Icon(Icons.attach_money),
                      helperText: isFixedPrice
                          ? 'Importe fijo establecido en el catálogo de Gesto Pago.'
                          : 'Ingrese el importe exacto a pagar.',
                    ),
                  ),
                  const SizedBox(height: 22),

                  ElevatedButton.icon(
                    onPressed: _continuarAValidacion,
                    icon: const Icon(Icons.verified_outlined),
                    label: const Text('Verificar Referencia'),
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
