import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/formatters.dart';
import 'package:gestopago_mobile/core/utils/validators.dart';
import 'package:gestopago_mobile/models/api_models.dart';

void main() {
  const sampleProducto = ProductoDto(
    servicio: 'ABIB',
    producto: 'ABIB 100',
    idServicio: '2284',
    idProducto: '14302',
    idCatTipoServicio: '13',
    tipoFront: '1',
    hasDigitoVerificador: false,
    precio: 100.0,
    showAyuda: false,
    tipoReferencia: 'a',
    legend: 'Pago telefónico ABIB 100',
  );

  test('Valida referencia telefónica de 10 dígitos y monto fijo en Flutter', () {
    final res = AppValidators.validatePaymentInput(
      producto: sampleProducto,
      rawInput: '4771234567',
      rawMonto: '100.00',
      numCuenta: '4000123456',
    );
    expect(res.valid, isTrue);
    expect(res.telefono, equals('4771234567'));
    expect(res.monto, equals(100.0));
  });

  test('Rechaza referencia con caracteres inválidos', () {
    final res = AppValidators.validatePaymentInput(
      producto: sampleProducto,
      rawInput: 'REF@@!!',
      rawMonto: '100.00',
      numCuenta: '4000123456',
    );
    expect(res.valid, isFalse);
  });

  test('Formateadores producen iniciales y categoría esperadas', () {
    expect(AppFormatters.getInitials('Gesto Pago'), equals('GP'));
    expect(AppFormatters.getCategoryLabel('13'), contains('Cat. 13'));
  });
}
