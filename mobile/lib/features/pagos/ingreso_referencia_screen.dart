import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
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
  /// Aviso inmediato cuando se intentó escribir algo que no es un dígito en un teléfono.
  String? _avisoReferencia;

  bool get _esTelefono => TelefonoProducto.requiere(widget.producto);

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
        title: const Text('2. Número o referencia'),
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
                    key: const Key('campo-referencia'),
                    controller: _refCtrl,
                    maxLength: _esTelefono ? longitudTelefono : 50,
                    keyboardType: _esTelefono ? TextInputType.number : TextInputType.text,
                    // En recargas y planes solo entran dígitos (máx. 10); lo demás se descarta con un aviso inmediato.
                    inputFormatters: _esTelefono
                        ? [
                            _SoloTelefono(
                              (descartaron) => setState(() => _avisoReferencia = descartaron
                                  ? 'Solo se permiten números: una recarga o plan se paga a un teléfono de 10 dígitos. '
                                      'Quitamos las letras o símbolos.'
                                  : null),
                            ),
                          ]
                        : null,
                    buildCounter: _esTelefono
                        ? (context, {required currentLength, required isFocused, maxLength}) => Text(
                              currentLength == longitudTelefono
                                  ? '$currentLength/$longitudTelefono dígitos — teléfono completo'
                                  : currentLength == 0
                                      ? '0/$longitudTelefono dígitos'
                                      : '$currentLength/$longitudTelefono dígitos — faltan ${longitudTelefono - currentLength}',
                              key: const Key('contador-telefono'),
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: currentLength == longitudTelefono ? AppColors.success : AppColors.textSecondary,
                              ),
                            )
                        : null,
                    decoration: InputDecoration(
                      labelText: _esTelefono ? 'Número telefónico (10 dígitos)' : 'Referencia o Teléfono (10 dígitos)',
                      hintText: _esTelefono ? 'Ej. 5512345678' : 'Ej. 4771234567 o REF-987654',
                      prefixIcon: Icon(_esTelefono ? Icons.phone_android : Icons.tag),
                      errorText: _avisoReferencia,
                      errorMaxLines: 3,
                      helperText: _esTelefono
                          ? 'Es una recarga o plan de telefonía: escribe solo los 10 dígitos de la línea, '
                              'sin letras, espacios ni guiones.'
                          : null,
                      helperMaxLines: 3,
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

/// Deja solo dígitos (máximo 10) y avisa cuando descartó letras, espacios o símbolos (también al pegar).
class _SoloTelefono extends TextInputFormatter {
  final ValueChanged<bool> alDescartar;
  _SoloTelefono(this.alDescartar);

  @override
  TextEditingValue formatEditUpdate(TextEditingValue anterior, TextEditingValue nuevo) {
    final analisis = TelefonoProducto.analizar(nuevo.text);
    // Se notifica después del cuadro actual: setState no debe ejecutarse durante la edición del campo.
    WidgetsBinding.instance.addPostFrameCallback((_) => alDescartar(analisis.seDescartaron));
    return TextEditingValue(
      text: analisis.digitos,
      selection: TextSelection.collapsed(offset: analisis.digitos.length),
    );
  }
}
