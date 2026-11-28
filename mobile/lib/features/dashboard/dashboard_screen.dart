import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import '../../widgets/provider_avatar.dart';
import '../../widgets/status_badge.dart';

/// 3. Pantalla de Dashboard Principal Móvil
class DashboardScreen extends StatelessWidget {
  final AppStateController controller;
  final void Function(int tabIndex) onNavigateTab;

  const DashboardScreen({
    super.key,
    required this.controller,
    required this.onNavigateTab,
  });

  @override
  Widget build(BuildContext context) {
    final user = controller.session;
    final cuenta = controller.cuentaActiva;
    final recientes = controller.historial.take(4).toList();
    final destacados = controller.catalogo.take(4).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('GESTO PAGO'),
        actions: [
          IconButton(
            onPressed: () {
              controller.refreshCuentas();
              controller.cargarCatalogo();
            },
            icon: const Icon(Icons.refresh),
            tooltip: 'Actualizar datos',
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          await Future.wait([
            controller.refreshCuentas(),
            controller.cargarCatalogo(),
            controller.cargarHistorial(),
          ]);
        },
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            // Tarjeta de Usuario y Saldo Real desde API (/cuentas/{num}/saldo)
            Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [AppColors.navy, Color(0xFF174372)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Hola, ${user?.username ?? 'Usuario'}',
                        style: const TextStyle(
                          color: AppColors.white,
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: AppColors.turquoise.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          'Cliente #${user?.clienteId ?? 0}',
                          style: const TextStyle(
                            color: AppColors.turquoise,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Text(
                    cuenta != null
                        ? 'CUENTA ACTIVA N° ${cuenta.numeroCuenta}'
                        : 'CUENTA BANCARIA',
                    style: TextStyle(
                      color: AppColors.white.withValues(alpha: 0.72),
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  if (controller.loadingCuentas)
                    const Text(
                      'Consultando saldo...',
                      style: TextStyle(color: AppColors.white, fontSize: 16),
                    )
                  else if (cuenta?.saldo != null) ...[
                    Text(
                      AppFormatters.formatCurrency(
                        cuenta!.saldo!.saldoDisponible,
                        currency: cuenta.saldo!.moneda,
                      ),
                      style: const TextStyle(
                        color: AppColors.white,
                        fontSize: 28,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Contable: ${AppFormatters.formatCurrency(cuenta.saldo!.saldoContable, currency: cuenta.saldo!.moneda)} • Estatus: ${cuenta.estatusNombre}',
                      style: TextStyle(
                        color: AppColors.white.withValues(alpha: 0.75),
                        fontSize: 12,
                      ),
                    ),
                  ] else
                    const Text(
                      'Sin saldo disponible para mostrar',
                      style: TextStyle(color: AppColors.white, fontSize: 14),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 22),

            // 3 Tarjetas de Acceso Rápido Obligatorias
            const Text(
              'Accesos Rápidos',
              style: TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.w800,
                color: AppColors.textMain,
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _QuickAccessCard(
                    icon: Icons.grid_view_rounded,
                    color: AppColors.primary,
                    title: 'Consultar\nServicios',
                    onTap: () => onNavigateTab(1),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickAccessCard(
                    icon: Icons.payments_outlined,
                    color: AppColors.turquoise,
                    title: 'Realizar\nun Pago',
                    onTap: () => onNavigateTab(1),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _QuickAccessCard(
                    icon: Icons.history,
                    color: AppColors.navy,
                    title: 'Consultar\nHistorial',
                    onTap: () => onNavigateTab(2),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 24),

            // Servicios del Catálogo GestoPago
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Servicios Gesto Pago',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                TextButton(
                  onPressed: () => onNavigateTab(1),
                  child: const Text('Ver todos'),
                ),
              ],
            ),
            if (controller.loadingCatalogo)
              const Padding(
                padding: EdgeInsets.all(20),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (destacados.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(18),
                  child: Text('No hay servicios cargados en el catálogo.'),
                ),
              )
            else
              ...destacados.map(
                (prod) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: ListTile(
                      onTap: () {
                        Navigator.pushNamed(
                          context,
                          AppRoutes.servicioDetalle,
                          arguments: prod,
                        );
                      },
                      leading: ProviderAvatar(servicio: prod.servicio),
                      title: Text(
                        '${prod.servicio} — ${prod.producto}',
                        style: const TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                      subtitle: Text(
                        prod.precio > 0
                            ? AppFormatters.formatCurrency(prod.precio)
                            : 'Importe variable',
                        style: const TextStyle(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                          fontSize: 12.5,
                        ),
                      ),
                      trailing: const Icon(Icons.chevron_right),
                    ),
                  ),
                ),
              ),

            const SizedBox(height: 16),

            // Resumen de Actividad Reciente
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Actividad Reciente',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                TextButton(
                  onPressed: () => onNavigateTab(2),
                  child: const Text('Historial'),
                ),
              ],
            ),
            if (recientes.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: Text(
                    'Aún no has registrado operaciones en esta sesión.',
                    style: TextStyle(color: AppColors.textSecondary),
                  ),
                ),
              )
            else
              ...recientes.map(
                (tx) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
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
                          fontWeight: FontWeight.w700,
                          fontSize: 13.5,
                        ),
                      ),
                      subtitle: Text(
                        'UPC: ${tx.upc}\n${AppFormatters.formatDateTime(tx.fechaHora)}',
                        style: const TextStyle(fontSize: 11.5),
                      ),
                      isThreeLine: true,
                      trailing: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            AppFormatters.formatCurrency(tx.monto, currency: tx.moneda),
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13,
                            ),
                          ),
                          const SizedBox(height: 4),
                          StatusBadge(estado: tx.estado),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _QuickAccessCard extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final VoidCallback onTap;

  const _QuickAccessCard({
    required this.icon,
    required this.color,
    required this.title,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 10),
          child: Column(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, color: color, size: 22),
              ),
              const SizedBox(height: 10),
              Text(
                title,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textMain,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
