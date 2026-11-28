import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import '../../widgets/provider_avatar.dart';

/// 5. Pantalla de Detalle del Servicio (Etapa 1 del Pago)
class ServicioDetalleScreen extends StatelessWidget {
  final ProductoDto producto;

  const ServicioDetalleScreen({super.key, required this.producto});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Etapa 1: Detalle del Servicio'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(22),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      ProviderAvatar(servicio: producto.servicio, size: 54),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              producto.servicio,
                              style: const TextStyle(
                                color: AppColors.primary,
                                fontWeight: FontWeight.w800,
                                fontSize: 13,
                              ),
                            ),
                            Text(
                              producto.producto,
                              style: const TextStyle(
                                fontSize: 20,
                                fontWeight: FontWeight.w900,
                                color: AppColors.textMain,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 28),
                  _InfoRow(
                    label: 'Categoría',
                    value: AppFormatters.getCategoryLabel(
                      producto.idCatTipoServicio,
                      producto.tipoFront,
                    ),
                  ),
                  _InfoRow(label: 'ID Servicio', value: producto.idServicio),
                  _InfoRow(label: 'ID Producto', value: producto.idProducto),
                  _InfoRow(
                    label: 'Tipo de Referencia',
                    value: producto.tipoReferencia.isNotEmpty
                        ? producto.tipoReferencia
                        : 'Estándar',
                  ),
                  _InfoRow(
                    label: 'Importe Catálogo',
                    value: producto.precio > 0
                        ? AppFormatters.formatCurrency(producto.precio)
                        : 'Importe Variable',
                  ),
                  if (producto.legend.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.lightBlue,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.info_outline, color: AppColors.primary, size: 18),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              producto.legend,
                              style: const TextStyle(
                                fontSize: 13,
                                color: AppColors.navy,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          ElevatedButton.icon(
            onPressed: () {
              Navigator.pushNamed(
                context,
                AppRoutes.ingresoReferencia,
                arguments: producto,
              );
            },
            icon: const Icon(Icons.arrow_forward),
            label: const Text('Continuar a Ingreso de Referencia'),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;

  const _InfoRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(color: AppColors.textSecondary, fontSize: 13.5),
          ),
          Text(
            value,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
          ),
        ],
      ),
    );
  }
}
