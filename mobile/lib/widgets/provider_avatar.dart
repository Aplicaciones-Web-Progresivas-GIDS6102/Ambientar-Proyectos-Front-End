import 'package:flutter/material.dart';
import '../core/utils/formatters.dart';
import '../theme/app_theme.dart';

class ProviderAvatar extends StatelessWidget {
  final String servicio;
  final double size;

  const ProviderAvatar({
    super.key,
    required this.servicio,
    this.size = 44,
  });

  @override
  Widget build(BuildContext context) {
    final initials = AppFormatters.getInitials(servicio);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.lightBlue,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: AppColors.primary.withValues(alpha: 0.22),
        ),
      ),
      alignment: Alignment.center,
      child: Text(
        initials,
        style: TextStyle(
          color: AppColors.primary,
          fontWeight: FontWeight.w800,
          fontSize: size * 0.36,
          letterSpacing: 0.4,
        ),
      ),
    );
  }
}
