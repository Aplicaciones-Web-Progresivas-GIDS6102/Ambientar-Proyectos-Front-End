import 'package:flutter/material.dart';
import 'package:printing/printing.dart';

import '../../core/utils/ticket_pdf.dart';
import '../../widgets/comprobante_pago_no_valido.dart';

/// Vista previa del ticket dentro de la app (el mismo PDF que se descarga), sin salir a Archivos.
/// No ofrece compartir ni imprimir: solo ver y, si se desea, descargar.
class VistaTicketScreen extends StatelessWidget {
  final TicketPago ticket;

  const VistaTicketScreen({super.key, required this.ticket});

  /// Abre la vista previa del ticket.
  static Future<void> abrir(BuildContext context, TicketPago ticket) {
    return Navigator.of(context).push(MaterialPageRoute(builder: (_) => VistaTicketScreen(ticket: ticket)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Ticket'),
        actions: [
          IconButton(
            key: const Key('descargar-desde-vista'),
            tooltip: 'Descargar ticket PDF',
            icon: const Icon(Icons.download),
            onPressed: () => descargarTicket(context, ticket),
          ),
        ],
      ),
      body: PdfPreview(
        key: const Key('vista-previa-ticket'),
        build: (_) => generarTicketPdf(ticket),
        pdfFileName: ticket.nombreArchivo,
        allowPrinting: false,
        allowSharing: false,
        canChangeOrientation: false,
        canChangePageFormat: false,
        canDebug: false,
      ),
    );
  }
}
