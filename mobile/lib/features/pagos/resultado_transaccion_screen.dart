import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import '../../core/utils/ticket_pdf.dart';
import '../../widgets/comprobante_pago_no_valido.dart';
import 'vista_ticket_screen.dart';
import '../../widgets/status_badge.dart';

class ResultadoTransaccionArgs {
  final PagoServicioResponse response;
  final ProductoDto producto;
  final String numCuenta;
  final String referencia;

  const ResultadoTransaccionArgs({
    required this.response,
    required this.producto,
    required this.numCuenta,
    required this.referencia,
  });
}

/// 9. Pantalla de Resultado de Transacción (Etapa 5 del Pago)
class ResultadoTransaccionScreen extends StatefulWidget {
  final AppStateController controller;
  final ResultadoTransaccionArgs args;

  const ResultadoTransaccionScreen({
    super.key,
    required this.controller,
    required this.args,
  });

  @override
  State<ResultadoTransaccionScreen> createState() =>
      _ResultadoTransaccionScreenState();
}

class _ResultadoTransaccionScreenState
    extends State<ResultadoTransaccionScreen> {
  late PagoServicioResponse _currentResponse;
  bool _conciliando = false;
  String? _errorMsg;

  @override
  void initState() {
    super.initState();
    _currentResponse = widget.args.response;
  }

  Future<void> _conciliarUpc() async {
    if (_currentResponse.upc.isEmpty) return;
    setState(() {
      _conciliando = true;
      _errorMsg = null;
    });
    try {
      final res = await widget.controller.apiService
          .conciliarTransaccion(_currentResponse.upc);
      final session = widget.controller.session;
      if (session != null) {
        await widget.controller.registrarTransaccion(
          TransaccionRegistro(
            upc: res.upc.isNotEmpty ? res.upc : _currentResponse.upc,
            clienteId: session.clienteId,
            username: session.username,
            numCuenta: widget.args.numCuenta,
            idServicio: widget.args.producto.idServicio,
            idProducto: widget.args.producto.idProducto,
            nombreServicio: widget.args.producto.servicio,
            nombreProducto: widget.args.producto.producto,
            categoriaId: widget.args.producto.idCatTipoServicio,
            referencia: widget.args.referencia,
            monto: res.monto > 0 ? res.monto : _currentResponse.monto,
            moneda: 'MXN',
            estado: res.estado,
            codigoRespuesta: res.codigoInterno,
            mensaje: res.mensaje,
            fechaHora: res.fechaOperacion ?? DateTime.now().toIso8601String(),
            codigoProveedor: res.codigoProveedor,
            numAutorizacion: res.numAutorizacion,
            leyendaProducto: widget.args.producto.legend,
            comprobante: res.comprobante,
            validacionServicio: res.validacionServicio,
          ),
        );
      }
      if (!mounted) return;
      setState(() {
        _currentResponse = res;
        _conciliando = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _errorMsg = e.toString();
        _conciliando = false;
      });
    }
  }

  /// Explica si el correo con el detalle de la operación no realizada salió o no (nunca se afirma sin confirmación).
  String _avisoCorreo() => AppFormatters.mensajeCorreoNoRealizada(
      _currentResponse.correoExplicacionEnviado, _currentResponse.correoEnmascarado);

  /// Ticket del pago aplicado con los datos de esta operación (UPC, fecha y validación del servicio).
  TicketPago _ticketAplicado(ProductoDto p) => TicketPago.pagoAplicado(
        upc: _currentResponse.upc,
        fechaHora: _currentResponse.fechaOperacion,
        servicio: '${p.servicio} — ${p.producto}',
        monto: _currentResponse.monto,
        numAutorizacion: _currentResponse.numAutorizacion,
        cuenta: 'N° ${widget.args.numCuenta}',
        referencia: widget.args.referencia,
        leyendaProducto: p.legend,
        validacionServicio: _currentResponse.validacionServicio,
      );

  @override
  Widget build(BuildContext context) {
    final estado = _currentResponse.estado.toUpperCase();

    IconData icon = Icons.help_outline;
    Color color = AppColors.primary;
    String titulo = 'Resultado No Confirmado';

    if (estado == 'APLICADO') {
      icon = Icons.check_circle_outline;
      color = AppColors.success;
      titulo = '¡Pago Aplicado Exitosamente!';
    } else if (estado == 'PENDIENTE_CONFIRMACION') {
      icon = Icons.schedule;
      color = AppColors.warning;
      titulo = 'Pago Pendiente de Confirmación';
    } else if (estado == 'RECHAZADO') {
      icon = Icons.cancel_outlined;
      color = AppColors.danger;
      titulo = 'No se pudo realizar la operación';
    }
    final p = widget.args.producto;

    return Scaffold(
      appBar: AppBar(
        title: const Text('5. Resultado'),
        automaticallyImplyLeading: false,
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          if (estado == 'RECHAZADO' && _currentResponse.comprobante != null)
            ComprobantePagoNoValido(
              comprobante: _currentResponse.comprobante!,
              servicio: '${p.servicio} — ${p.producto}',
              cuenta: widget.args.numCuenta,
              referencia: widget.args.referencia,
              leyendaProducto: p.legend,
            ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Icon(icon, size: 60, color: color),
                  const SizedBox(height: 12),
                  Text(
                    titulo,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 21,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    _currentResponse.mensaje,
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AppColors.textSecondary),
                  ),
                  if (estado == 'RECHAZADO') ...[
                    const SizedBox(height: 10),
                    Text(
                      _avisoCorreo(),
                      key: const Key('aviso-correo-no-realizada'),
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: _currentResponse.correoExplicacionEnviado == false ? AppColors.warning : AppColors.textMain,
                      ),
                    ),
                  ],
                  const Divider(height: 28),
                  _InfoRow(
                    'Folio Operación (UPC)',
                    _currentResponse.upc.isNotEmpty
                        ? _currentResponse.upc
                        : 'No generado',
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Estado Oficial',
                          style: TextStyle(color: AppColors.textSecondary),
                        ),
                        StatusBadge(estado: _currentResponse.estado),
                      ],
                    ),
                  ),
                  _InfoRow(
                    'Proveedor / Servicio',
                    '${widget.args.producto.servicio} — ${widget.args.producto.producto}',
                  ),
                  _InfoRow('Cuenta Origen', 'N° ${widget.args.numCuenta}'),
                  _InfoRow('Referencia / Teléfono', widget.args.referencia),
                  _InfoRow(
                    'Importe',
                    AppFormatters.formatCurrency(_currentResponse.monto),
                  ),
                  if (_currentResponse.numAutorizacion != null)
                    _InfoRow('N° de autorización (GestoPago)', _currentResponse.numAutorizacion!),
                  if (estado == 'APLICADO' && p.legend.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(p.legend, style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary)),
                  ],
                  if (_errorMsg != null) ...[
                    const SizedBox(height: 12),
                    Text(
                      _errorMsg!,
                      style: const TextStyle(color: AppColors.danger, fontSize: 12.5),
                    ),
                  ],
                  const SizedBox(height: 22),
                  if (estado == 'PENDIENTE_CONFIRMACION' &&
                      _currentResponse.upc.isNotEmpty) ...[
                    OutlinedButton.icon(
                      onPressed: _conciliando ? null : _conciliarUpc,
                      icon: const Icon(Icons.sync),
                      label: Text(
                        _conciliando
                            ? 'Consultando el estado...'
                            : 'Consultar estado del pago',
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  if (estado == 'APLICADO' && _currentResponse.upc.isNotEmpty) ...[
                    OutlinedButton.icon(
                      key: const Key('ver-ticket'),
                      onPressed: () => VistaTicketScreen.abrir(context, _ticketAplicado(p)),
                      icon: const Icon(Icons.visibility_outlined),
                      label: const Text('Ver ticket'),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: () => descargarTicket(context, _ticketAplicado(p)),
                      icon: const Icon(Icons.download),
                      label: const Text('Descargar ticket PDF'),
                    ),
                    const SizedBox(height: 10),
                  ],
                  ElevatedButton(
                    onPressed: () {
                      Navigator.pushNamedAndRemoveUntil(
                        context,
                        AppRoutes.mainShell,
                        (_) => false,
                      );
                    },
                    child: const Text('Volver al Panel Principal'),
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

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;

  const _InfoRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: AppColors.textSecondary)),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
    );
  }
}
