import 'package:flutter/material.dart';
import '../../core/config/app_config.dart';
import '../../core/utils/formatters.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import 'seguridad_screen.dart';

/// 12. Pantalla de Perfil y Cierre de Sesión
class PerfilScreen extends StatelessWidget {
  final AppStateController controller;

  const PerfilScreen({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    final user = controller.session;
    final cuentas = controller.cuentas;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Perfil y Seguridad'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(22),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 28,
                    backgroundColor: AppColors.navy,
                    child: Text(
                      AppFormatters.getInitials(user?.username ?? 'GP'),
                      style: const TextStyle(
                        color: AppColors.white,
                        fontWeight: FontWeight.w800,
                        fontSize: 18,
                      ),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.username ?? 'Usuario',
                          style: const TextStyle(
                            fontSize: 19,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'ID de Cliente Bancario #${user?.clienteId ?? 0}',
                          style: const TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),

          const Text(
            'Cuentas Bancarias Asociadas',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 10),
          if (cuentas.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(18),
                child: Text('No se encontraron cuentas activas.'),
              ),
            )
          else
            ...cuentas.map(
              (c) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: ListTile(
                    leading: const Icon(
                      Icons.account_balance_wallet,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Cuenta N° ${c.numeroCuenta}',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    subtitle: Text('Estatus: ${c.estatusNombre}'),
                    trailing: Text(
                      AppFormatters.formatCurrency(
                        c.saldo?.saldoDisponible,
                        currency: c.saldo?.moneda ?? 'MXN',
                      ),
                      style: const TextStyle(
                        fontWeight: FontWeight.w900,
                        color: AppColors.navy,
                        fontSize: 14,
                      ),
                    ),
                  ),
                ),
              ),
            ),

          const SizedBox(height: 18),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Seguridad y Conexión REST',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Servidor API: ${AppConfig.apiBaseUrl}',
                    style: const TextStyle(
                      fontSize: 13,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Verificación en dos pasos y cifrado de pagos',
                    style: TextStyle(
                      fontSize: 13,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),

          ElevatedButton.icon(
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute(builder: (_) => SeguridadScreen(controller: controller)),
            ),
            icon: const Icon(Icons.lock_outline),
            label: const Text('Seguridad (verificación en dos pasos)'),
          ),
          const SizedBox(height: 12),

          OutlinedButton.icon(
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.danger,
              side: const BorderSide(color: AppColors.danger),
            ),
            onPressed: () async {
              await controller.logout();
              if (!context.mounted) return;
              Navigator.pushNamedAndRemoveUntil(
                context,
                AppRoutes.login,
                (_) => false,
              );
            },
            icon: const Icon(Icons.logout),
            label: const Text('Cerrar Sesión de Forma Segura'),
          ),
        ],
      ),
    );
  }
}
