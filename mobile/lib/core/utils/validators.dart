import '../../models/api_models.dart';

class PaymentValidationResult {
  final bool valid;
  final String? error;
  final String? telefono;
  final String? referencia;
  final double? monto;

  const PaymentValidationResult({
    required this.valid,
    this.error,
    this.telefono,
    this.referencia,
    this.monto,
  });
}

const int longitudTelefono = 10;

/// Resultado de limpiar lo que escribe o pega el usuario en el campo de teléfono.
class AnalisisTelefono {
  final String digitos;
  final bool seDescartaron;
  const AnalisisTelefono(this.digitos, this.seDescartaron);
  int get faltan => longitudTelefono - digitos.length;
  bool get completo => digitos.length == longitudTelefono;
}

/// Regla del dato según el tipo de producto del catálogo de GestoPago (igual que la web y el backend).
class TelefonoProducto {
  /// tipoReferencia «a» o «t» = recargas y planes de telefonía (Telcel, Movistar, Unefon, AT&T, MVNO...): teléfono de
  /// 10 dígitos, sin letras. Sin tipoReferencia, tipoFront «1» también es teléfono. Los productos de referencia
  /// («b», «c», «bc»: servicios, tags...) conservan la referencia alfanumérica.
  static bool requiere(ProductoDto producto) {
    final tipoRef = producto.tipoReferencia.trim().toLowerCase();
    return tipoRef == 'a' || tipoRef == 't' || (tipoRef.isEmpty && producto.tipoFront.trim() == '1');
  }

  /// Solo dígitos y máximo 10; indica si se descartaron letras, espacios o símbolos.
  static AnalisisTelefono analizar(String entrada) {
    final soloDigitos = entrada.replaceAll(RegExp(r'\D'), '');
    final digitos = soloDigitos.length > longitudTelefono ? soloDigitos.substring(0, longitudTelefono) : soloDigitos;
    return AnalisisTelefono(digitos, soloDigitos.length != entrada.length);
  }

  /// Mensaje de error del teléfono (null si es válido).
  static String? error(String entrada) {
    final valor = entrada.trim();
    if (valor.isEmpty) return 'Captura el número telefónico de 10 dígitos.';
    if (!RegExp(r'^\d+$').hasMatch(valor)) {
      return 'Este servicio es una recarga o plan de telefonía: el número solo admite dígitos (sin letras, espacios ni guiones).';
    }
    if (valor.length != longitudTelefono) {
      final faltan = longitudTelefono - valor.length;
      return 'Un teléfono tiene exactamente $longitudTelefono dígitos; capturaste ${valor.length} '
          '(${faltan > 0 ? 'faltan $faltan' : 'sobran ${-faltan}'}).';
    }
    return null;
  }
}

class AppValidators {
  static PaymentValidationResult validatePaymentInput({
    required ProductoDto producto,
    required String rawInput,
    required String rawMonto,
    required String numCuenta,
  }) {
    final cleanAccount = numCuenta.trim();
    if (!RegExp(r'^\d{10,20}$').hasMatch(cleanAccount)) {
      return const PaymentValidationResult(
        valid: false,
        error: 'Seleccione una cuenta bancaria válida (10 a 20 dígitos numéricos).',
      );
    }

    final input = rawInput.trim();
    if (input.isEmpty) {
      return const PaymentValidationResult(
        valid: false,
        error: 'Debe ingresar el número telefónico o referencia del servicio.',
      );
    }

    if (input.length > 50) {
      return const PaymentValidationResult(
        valid: false,
        error: 'La referencia admite máximo 50 caracteres.',
      );
    }

    // Recargas y planes de telefonía: solo un teléfono de 10 dígitos, nunca letras.
    if (TelefonoProducto.requiere(producto)) {
      final errorTel = TelefonoProducto.error(input);
      if (errorTel != null) {
        return PaymentValidationResult(valid: false, error: errorTel);
      }
    }

    String? telefono;
    String? referencia;

    if (RegExp(r'^\d{10}$').hasMatch(input)) {
      telefono = input;
      referencia = input;
    } else if (RegExp(r'^[A-Za-z0-9-]+$').hasMatch(input)) {
      if (input.length < 4) {
        return const PaymentValidationResult(
          valid: false,
          error: 'La referencia debe contener al menos 4 caracteres alfanuméricos.',
        );
      }
      referencia = input;
    } else {
      return const PaymentValidationResult(
        valid: false,
        error:
            'Formato inválido. Ingrese un teléfono de 10 dígitos o una referencia alfanumérica (solo letras, números y guiones).',
      );
    }

    final double? fixedPrice = producto.precio > 0 ? producto.precio : null;
    final double? parsedMonto = fixedPrice ?? double.tryParse(rawMonto.trim());

    if (parsedMonto == null || parsedMonto < 0.01) {
      return const PaymentValidationResult(
        valid: false,
        error: 'El monto debe ser mayor a \$0.00 MXN.',
      );
    }

    if (fixedPrice != null && (parsedMonto - fixedPrice).abs() > 0.001) {
      return PaymentValidationResult(
        valid: false,
        error:
            'Este producto tiene un importe fijo de \$${fixedPrice.toStringAsFixed(2)} MXN en el catálogo.',
      );
    }

    return PaymentValidationResult(
      valid: true,
      telefono: telefono,
      referencia: referencia,
      monto: double.parse(parsedMonto.toStringAsFixed(2)),
    );
  }
}
