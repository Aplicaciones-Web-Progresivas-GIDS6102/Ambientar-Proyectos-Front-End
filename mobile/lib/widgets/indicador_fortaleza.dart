import 'package:flutter/material.dart';

import '../core/utils/password_policy.dart';
import '../theme/app_theme.dart';

/// Barra de fortaleza (Rojo Débil / Amarillo Media / Verde Fuerte) y lista de requisitos, en tiempo real.
class IndicadorFortaleza extends StatelessWidget {
  final String password;
  final List<String?> datosPersonales;

  const IndicadorFortaleza({super.key, required this.password, this.datosPersonales = const []});

  static const colores = {
    NivelFortaleza.debil: Color(0xFFD93025),
    NivelFortaleza.media: Color(0xFFE0A800),
    NivelFortaleza.fuerte: Color(0xFF1E8E3E),
  };

  @override
  Widget build(BuildContext context) {
    if (password.isEmpty) return const SizedBox.shrink();
    final ev = evaluarContrasena(password, datosPersonales);
    final color = colores[ev.nivel]!;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(
          key: const Key('barra-fortaleza'),
          children: List.generate(
            3,
            (i) => Expanded(
              child: Container(
                height: 6,
                margin: EdgeInsets.only(right: i < 2 ? 4 : 0),
                decoration: BoxDecoration(
                  color: i < ev.segmentos ? color : AppColors.border,
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 4),
        Semantics(
          liveRegion: true,
          child: Text.rich(TextSpan(children: [
            TextSpan(text: 'Seguridad: ${ev.etiqueta}', style: TextStyle(color: color, fontWeight: FontWeight.w800, fontSize: 13)),
            if (ev.recomendacion != null)
              TextSpan(text: ' — ${ev.recomendacion}', style: const TextStyle(color: AppColors.textSecondary, fontSize: 12)),
          ])),
        ),
        const SizedBox(height: 4),
        ...ev.requisitos.map((r) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 1),
              child: Row(children: [
                Icon(r.cumple ? Icons.check : Icons.close, size: 15, color: r.cumple ? AppColors.success : AppColors.danger),
                const SizedBox(width: 6),
                Expanded(
                  child: Semantics(
                    label: '${r.texto}${r.cumple ? ', cumplido' : ', pendiente'}',
                    excludeSemantics: true,
                    child: Text(r.texto,
                        style: TextStyle(fontSize: 12.5, color: r.cumple ? AppColors.success : AppColors.textSecondary)),
                  ),
                ),
              ]),
            )),
      ]),
    );
  }
}

/// Campo de contraseña con botón de ojo para mostrar u ocultar (oculto por defecto).
class CampoContrasena extends StatefulWidget {
  final TextEditingController? controller;
  final String etiqueta;
  final String? ayuda;
  final String? error;
  final int? maxLength;
  final ValueChanged<String>? onChanged;
  final String campoKey;

  const CampoContrasena({
    super.key,
    required this.etiqueta,
    required this.campoKey,
    this.controller,
    this.ayuda,
    this.error,
    this.maxLength,
    this.onChanged,
  });

  @override
  State<CampoContrasena> createState() => _CampoContrasenaState();
}

class _CampoContrasenaState extends State<CampoContrasena> {
  bool _visible = false;

  @override
  Widget build(BuildContext context) {
    return TextField(
      key: Key('campo-${widget.campoKey}'),
      controller: widget.controller,
      obscureText: !_visible,
      enableSuggestions: false,
      autocorrect: false,
      maxLength: widget.maxLength,
      onChanged: widget.onChanged,
      decoration: InputDecoration(
        labelText: widget.etiqueta,
        helperText: widget.ayuda,
        helperMaxLines: 3,
        errorText: widget.error,
        errorMaxLines: 4,
        counterText: '',
        suffixIcon: IconButton(
          key: Key('ojo-${widget.campoKey}'),
          tooltip: _visible ? 'Ocultar contraseña' : 'Mostrar contraseña',
          icon: Icon(_visible ? Icons.visibility_off_outlined : Icons.visibility_outlined),
          onPressed: () => setState(() => _visible = !_visible),
        ),
      ),
    );
  }
}
