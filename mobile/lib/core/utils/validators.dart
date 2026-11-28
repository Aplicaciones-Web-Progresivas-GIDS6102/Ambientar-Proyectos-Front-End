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
