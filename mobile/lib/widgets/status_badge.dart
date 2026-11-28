import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class StatusBadge extends StatelessWidget {
  final String estado;

  const StatusBadge({super.key, required this.estado});

  @override
  Widget build(BuildContext context) {
    final norm = estado.toUpperCase();

    Color bg = AppColors.lightBlue;
    Color fg = AppColors.primary;
    IconData icon = Icons.help_outline;
    String label = estado.isNotEmpty ? estado : 'No confirmado';

    if (norm == 'APLICADO') {
      bg = AppColors.successBg;
      fg = AppColors.success;
      icon = Icons.check_circle_outline;
      label = 'Exitoso (Aplicado)';
    } else if (norm == 'PENDIENTE_CONFIRMACION' || norm == 'PENDIENTE') {
      bg = AppColors.warningBg;
      fg = AppColors.warning;
      icon = Icons.schedule;
      label = 'Pendiente';
    } else if (norm == 'RECHAZADO') {
      bg = AppColors.dangerBg;
      fg = AppColors.danger;
      icon = Icons.cancel_outlined;
      label = 'Rechazado';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: fg.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: fg),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              color: fg,
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}
