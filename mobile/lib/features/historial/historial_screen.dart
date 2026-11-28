import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import '../../widgets/provider_avatar.dart';
import '../../widgets/status_badge.dart';

/// 10. Pantalla de Historial de Pagos
class HistorialScreen extends StatefulWidget {
  final AppStateController controller;

  const HistorialScreen({super.key, required this.controller});

  @override
  State<HistorialScreen> createState() => _HistorialScreenState();
}

class _HistorialScreenState extends State<HistorialScreen> {
  String _searchQuery = '';
  String _statusFilter = 'ALL';
  final _upcInputCtrl = TextEditingController();
  bool _verificandoUpc = false;

  @override
  void dispose() {
    _upcInputCtrl.dispose();
    super.dispose();
  }

  Future<void> _consultarUpcEnBackend() async {
    final upc = _upcInputCtrl.text.trim();
    final session = widget.controller.session;
    if (upc.isEmpty || session == null) return;

    setState(() => _verificandoUpc = true);
    try {
      final res = await widget.controller.apiService.conciliarTransaccion(upc);
      final tx = TransaccionRegistro(
        upc: res.upc.isNotEmpty ? res.upc : upc,
        clienteId: session.clienteId,
        username: session.username,
        numCuenta: widget.controller.cuentaActiva?.numeroCuenta ?? '—',
        idServicio: res.idServicio,
        idProducto: res.idProducto,
        nombreServicio: 'Servicio #${res.idServicio}',
        nombreProducto: 'Producto #${res.idProducto}',
        categoriaId: '0',
        monto: res.monto,
        moneda: 'MXN',
        estado: res.estado,
        codigoRespuesta: res.codigoInterno,
        mensaje: res.mensaje,
        fechaHora: DateTime.now().toIso8601String(),
      );
      await widget.controller.registrarTransaccion(tx);
      _upcInputCtrl.clear();
      if (!mounted) return;
      Navigator.pushNamed(context, AppRoutes.detalleTransaccion, arguments: tx);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString())),
      );
    } finally {
      if (mounted) {
        setState(() => _verificandoUpc = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.controller.historial.where((tx) {
      if (_statusFilter != 'ALL' && tx.estado != _statusFilter) return false;
      if (_searchQuery.trim().isEmpty) return true;
      final q = _searchQuery.trim().toLowerCase();
      return tx.upc.toLowerCase().contains(q) ||
          tx.nombreServicio.toLowerCase().contains(q) ||
          tx.nombreProducto.toLowerCase().contains(q) ||
          (tx.referencia?.toLowerCase().contains(q) ?? false);
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Historial de Pagos'),
        actions: [
          IconButton(
            onPressed: () => widget.controller.cargarHistorial(),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: Column(
        children: [
          Container(
            color: AppColors.white,
            padding: const EdgeInsets.all(14),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _upcInputCtrl,
                        decoration: const InputDecoration(
                          hintText: 'Consultar o conciliar folio UPC...',
                          prefixIcon: Icon(Icons.fact_check_outlined),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: _verificandoUpc ? null : _consultarUpcEnBackend,
                      child: Text(_verificandoUpc ? '...' : 'UPC'),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  decoration: const InputDecoration(
                    hintText: 'Filtrar historial por servicio, referencia o UPC...',
                    prefixIcon: Icon(Icons.search),
                  ),
                  onChanged: (val) => setState(() => _searchQuery = val),
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _FilterChip(
                        label: 'Todos',
                        selected: _statusFilter == 'ALL',
                        onTap: () => setState(() => _statusFilter = 'ALL'),
                      ),
                      const SizedBox(width: 8),
                      _FilterChip(
                        label: 'Exitosos',
                        selected: _statusFilter == 'APLICADO',
                        onTap: () => setState(() => _statusFilter = 'APLICADO'),
                      ),
                      const SizedBox(width: 8),
                      _FilterChip(
                        label: 'Pendientes',
                        selected: _statusFilter == 'PENDIENTE_CONFIRMACION',
                        onTap: () =>
                            setState(() => _statusFilter = 'PENDIENTE_CONFIRMACION'),
                      ),
                      const SizedBox(width: 8),
                      _FilterChip(
                        label: 'Rechazados',
                        selected: _statusFilter == 'RECHAZADO',
                        onTap: () => setState(() => _statusFilter = 'RECHAZADO'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: items.isEmpty
                ? const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No se encontraron transacciones registradas para este filtro.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppColors.textSecondary),
                      ),
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, idx) {
                      final tx = items[idx];
                      return Card(
                        child: ListTile(
                          onTap: () {
                            Navigator.pushNamed(
                              context,
                              AppRoutes.detalleTransaccion,
                              arguments: tx,
                            );
                          },
                          leading: ProviderAvatar(servicio: tx.nombreServicio),
                          title: Text(
                            '${tx.nombreServicio} — ${tx.nombreProducto}',
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 14,
                            ),
                          ),
                          subtitle: Text(
                            'Ref: ${tx.referencia ?? tx.telefono ?? '—'}\nUPC: ${tx.upc} • ${AppFormatters.formatDateTime(tx.fechaHora)}',
                            style: const TextStyle(fontSize: 12),
                          ),
                          isThreeLine: true,
                          trailing: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                AppFormatters.formatCurrency(
                                  tx.monto,
                                  currency: tx.moneda,
                                ),
                                style: const TextStyle(
                                  fontWeight: FontWeight.w900,
                                  fontSize: 13.5,
                                  color: AppColors.navy,
                                ),
                              ),
                              const SizedBox(height: 4),
                              StatusBadge(estado: tx.estado),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onTap(),
    );
  }
}
