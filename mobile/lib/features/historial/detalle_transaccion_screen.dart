import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../core/utils/ticket_pdf.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../theme/app_theme.dart';
import '../../widgets/provider_avatar.dart';
import '../../widgets/status_badge.dart';
import '../../widgets/comprobante_pago_no_valido.dart';
import '../pagos/vista_ticket_screen.dart';

/// 11. Pantalla de Detalle de Transacción
class DetalleTransaccionScreen extends StatefulWidget {
  final AppStateController controller;
  final TransaccionRegistro transaccion;

  const DetalleTransaccionScreen({
    super.key,
    required this.controller,
    required this.transaccion,
  });

  @override
  State<DetalleTransaccionScreen> createState() =>
      _DetalleTransaccionScreenState();
}

class _DetalleTransaccionScreenState extends State<DetalleTransaccionScreen> {
  late TransaccionRegistro _tx;
  bool _sincronizando = false;

  @override
  void initState() {
    super.initState();
    _tx = widget.transaccion;
  }

  Future<void> _sincronizarConServidor() async {
    setState(() => _sincronizando = true);
    try {
      final res =
          await widget.controller.apiService.conciliarTransaccion(_tx.upc);
      final updated = TransaccionRegistro(
        upc: _tx.upc,
        clienteId: _tx.clienteId,
        username: _tx.username,
        numCuenta: _tx.numCuenta,
        idServicio: _tx.idServicio,
        idProducto: _tx.idProducto,
        nombreServicio: _tx.nombreServicio,
        nombreProducto: _tx.nombreProducto,
        categoriaId: _tx.categoriaId,
        referencia: _tx.referencia,
        telefono: _tx.telefono,
        monto: _tx.monto,
        moneda: _tx.moneda,
        estado: res.estado,
        codigoRespuesta: res.codigoInterno,
        mensaje: res.mensaje,
        fechaHora: _tx.fechaHora,
        codigoProveedor: res.codigoProveedor ?? _tx.codigoProveedor,
        numAutorizacion: res.numAutorizacion ?? _tx.numAutorizacion,
        leyendaProducto: _tx.leyendaProducto,
        comprobante: res.comprobante ?? (res.estado == 'RECHAZADO' ? _tx.comprobante : null),
        validacionServicio: res.validacionServicio ?? _tx.validacionServicio,
      );
      await widget.controller.registrarTransaccion(updated);
      if (!mounted) return;
      setState(() => _tx = updated);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Estado actualizado: ${res.estado}')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    } finally {
      if (mounted) {
        setState(() => _sincronizando = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Detalle de Transacción'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          if (_tx.estado == 'RECHAZADO' && _tx.comprobante != null)
            ComprobantePagoNoValido(
              comprobante: _tx.comprobante!,
              servicio: '${_tx.nombreServicio} — ${_tx.nombreProducto}',
              cuenta: _tx.numCuenta,
              referencia: _tx.referencia ?? _tx.telefono,
              leyendaProducto: _tx.leyendaProducto,
            ),
          if (_tx.estado == 'APLICADO') ...[
            Row(children: [
              Expanded(
                child: OutlinedButton.icon(
                  key: const Key('ver-ticket'),
                  onPressed: () => VistaTicketScreen.abrir(context, ticketDesdeRegistro(_tx)!),
                  icon: const Icon(Icons.visibility_outlined),
                  label: const Text('Ver ticket'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => descargarTicket(context, ticketDesdeRegistro(_tx)!),
                  icon: const Icon(Icons.download),
                  label: const Text('Descargar'),
                ),
              ),
            ]),
            const SizedBox(height: 12),
          ],
          Card(
            child: Padding(
              padding: const EdgeInsets.all(22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      ProviderAvatar(servicio: _tx.nombreServicio, size: 50),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _tx.nombreServicio,
                              style: const TextStyle(
                                color: AppColors.primary,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              _tx.nombreProducto,
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 28),
                  _DetailItem('Folio Operación (UPC)', _tx.upc),
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Estado',
                          style: TextStyle(color: AppColors.textSecondary),
                        ),
                        StatusBadge(estado: _tx.estado),
                      ],
                    ),
                  ),
                  _DetailItem('Cuenta Cargo', 'N° ${_tx.numCuenta}'),
                  _DetailItem(
                    'Referencia / Teléfono',
                    _tx.referencia ?? _tx.telefono ?? '—',
                  ),
                  _DetailItem(
                    'Fecha y Hora',
                    AppFormatters.formatDateTime(_tx.fechaHora),
                  ),
                  _DetailItem(
                    'Importe',
                    AppFormatters.formatCurrency(_tx.monto, currency: _tx.moneda),
                  ),
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.background,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _tx.codigoProveedor != null
                              ? 'Respuesta de GestoPago (código ${_tx.codigoProveedor}):'
                              : 'Respuesta del servicio:',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _tx.mensaje,
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 13.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                  ...[ // La validación del servicio siempre se muestra
                    const SizedBox(height: 8),
                    Container(
                      key: const Key('validacion-servicio-historial'),
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(
                          'Validación del servicio GestoPago'
                          '${_tx.validacionServicio?.codigoRespuesta != null ? ' (código ${_tx.validacionServicio!.codigoRespuesta})' : ''}',
                          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 4),
                        ...filasRespuestaServicio(_tx.validacionServicio).map((f) => Text.rich(
                              TextSpan(children: [
                                TextSpan(text: '${f[0]}: ', style: const TextStyle(fontFamily: 'monospace')),
                                TextSpan(text: f[1], style: const TextStyle(fontWeight: FontWeight.w700)),
                              ]),
                              style: const TextStyle(fontSize: 12.5),
                            )),
                      ]),
                    ),
                  ],
                  const SizedBox(height: 20),
                  ElevatedButton.icon(
                    onPressed: _sincronizando ? null : _sincronizarConServidor,
                    icon: const Icon(Icons.sync),
                    label: Text(
                      _sincronizando
                          ? 'Verificando en servidor...'
                          : 'Consultar estado del pago',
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

class _DetailItem extends StatelessWidget {
  final String label;
  final String value;

  const _DetailItem(this.label, this.value);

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
