import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/core/utils/ticket_pdf.dart';
import 'package:gestopago_mobile/features/historial/detalle_transaccion_screen.dart';
import 'package:gestopago_mobile/features/pagos/vista_ticket_screen.dart';
import 'package:gestopago_mobile/models/api_models.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';
import 'package:gestopago_mobile/widgets/comprobante_pago_no_valido.dart';
import 'package:printing/printing.dart';

void main() {
  const validacion = {'codigoRespuesta': '05', 'resultado': 'No validado', 'isValid': false,
    'mensajeProveedor': 'Origen Valido', 'numAutorizacion': '-1'};

  testWidgets('"Ver ticket" abre la vista previa dentro de la app, sin compartir ni imprimir', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: ComprobantePagoNoValido(
            comprobante: ComprobantePago.fromJson({
              'upc': 'UPC-V1',
              'fechaHora': '2026-12-01T10:00:00',
              'resultado': 'RECHAZADO',
              'leyenda': 'PAGO NO VÁLIDO',
              'validacionServicio': validacion,
            }),
          ),
        ),
      ),
    ));

    await tester.ensureVisible(find.byKey(const Key('ver-ticket')));
    await tester.tap(find.byKey(const Key('ver-ticket')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.byType(VistaTicketScreen), findsOneWidget);
    expect(find.text('Ticket'), findsOneWidget);
    final vista = tester.widget<PdfPreview>(find.byKey(const Key('vista-previa-ticket')));
    expect(vista.allowSharing, isFalse);
    expect(vista.allowPrinting, isFalse);
    expect(vista.pdfFileName, 'ticket-no-valido-UPC-V1.pdf');
    expect(find.byKey(const Key('descargar-desde-vista')), findsOneWidget);
  });

  testWidgets('desde el historial, una compra aplicada también se puede ver', (tester) async {
    final tx = TransaccionRegistro(
      upc: 'UPC-H9', clienteId: 1, username: 'u', numCuenta: '123', idServicio: '1', idProducto: '2',
      nombreServicio: 'ABIB', nombreProducto: 'ABIB 100', categoriaId: '1', monto: 100, moneda: 'MXN',
      estado: 'APLICADO', codigoRespuesta: 0, mensaje: 'ok', fechaHora: '2026-12-01T10:00:00',
      validacionServicio: ValidacionServicio.fromJson(validacion),
    );
    final ticket = ticketDesdeRegistro(tx)!;
    final filas = {for (final f in ticket.validacion!.filas) f[0]: f[1]};
    expect(filas['NUM_AUTORIZACION'], '-1');
    expect(filas['MENSAJE'], 'Origen Valido');
    expect(ticketDesdeRegistro(TransaccionRegistro.fromJson({...tx.toJson(), 'estado': 'PENDIENTE_CONFIRMACION'})), isNull);

    await tester.pumpWidget(MaterialApp(home: DetalleTransaccionScreen(controller: AppStateController(), transaccion: tx)));
    await tester.pump();
    await tester.tap(find.byKey(const Key('ver-ticket')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.byType(VistaTicketScreen), findsOneWidget);
  });
}
