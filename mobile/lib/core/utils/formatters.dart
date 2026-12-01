import 'package:intl/intl.dart';

class AppFormatters {
  /// Aviso del final de una operación no realizada sobre el correo con la explicación. Solo afirma que se envió cuando el
  /// backend lo confirmó (el proveedor de correo aceptó el mensaje).
  static String mensajeCorreoNoRealizada(bool? enviado, String? correoEnmascarado) {
    if (enviado == true) {
      return 'Te enviamos un correo${correoEnmascarado != null ? ' a $correoEnmascarado' : ''} con la explicación y el detalle de la respuesta de GestoPago.';
    }
    if (enviado == false) {
      return 'No pudimos enviarte el correo con la explicación. El detalle de la respuesta de GestoPago está arriba y en el ticket.';
    }
    return 'El detalle de la respuesta de GestoPago está arriba y en el ticket.';
  }

  static String formatCurrency(num? amount, {String currency = 'MXN'}) {
    if (amount == null) return '\$0.00 $currency';
    final formatter = NumberFormat.currency(
      locale: 'es_MX',
      symbol: '\$',
      decimalDigits: 2,
    );
    return '${formatter.format(amount)} $currency';
  }

  static String formatDateTime(String? isoString) {
    if (isoString == null || isoString.isEmpty) return '—';
    final parsed = DateTime.tryParse(isoString);
    if (parsed == null) return isoString;
    return DateFormat('dd/MM/yyyy HH:mm').format(parsed.toLocal());
  }

  static String getInitials(String text) {
    final cleaned = text.trim().replaceAll(RegExp(r'[^a-zA-Z0-9\s]'), '');
    if (cleaned.isEmpty) return 'GP';
    final parts = cleaned.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.isEmpty) return 'GP';
    if (parts.length == 1) {
      final w = parts.first;
      return w.substring(0, w.length >= 2 ? 2 : 1).toUpperCase();
    }
    return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
  }

  static String getCategoryLabel(String idCatTipoServicio, [String? tipoFront]) {
    final cat = idCatTipoServicio.trim();
    const map = <String, String>{
      '1': 'Tiempo Aire y Telefonía',
      '2': 'Servicios del Hogar',
      '3': 'Televisión y Streaming',
      '4': 'Internet y Telecomunicaciones',
      '5': 'Agua y Saneamiento',
      '6': 'Energía y Gas',
      '7': 'Gobierno e Impuestos',
      '8': 'Financieros y Catálogo',
      '9': 'Peajes y Movilidad',
      '10': 'Entretenimiento y Pines',
      '13': 'Servicios y Telefonía Especializada',
    };
    if (cat.isNotEmpty && map.containsKey(cat)) {
      return '${map[cat]} (Cat. $cat)';
    }
    if (cat.isNotEmpty) return 'Categoría $cat';
    if (tipoFront != null && tipoFront.isNotEmpty) return 'Tipo Front $tipoFront';
    return 'Servicios Generales';
  }
}
