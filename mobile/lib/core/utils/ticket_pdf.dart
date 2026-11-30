import 'dart:typed_data';

import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../../models/api_models.dart';
import 'formatters.dart';

/// Contenido del ticket (mismo que la web): datos reales del comprobante y la leyenda del producto.
class TicketPago {
  final String titulo;
  final String? leyendaEstado;
  final List<List<String>> filas;
  final String? leyendaProducto;
  final String nombreArchivo;

  const TicketPago({
    required this.titulo,
    this.leyendaEstado,
    required this.filas,
    this.leyendaProducto,
    required this.nombreArchivo,
  });

  /// Ticket de una operación rechazada por GestoPago (p. ej. código 01). Nunca inventa autorización.
  factory TicketPago.desdeComprobante(
    ComprobantePago c, {
    String? servicio,
    String? cuenta,
    String? referencia,
    String? leyendaProducto,
  }) {
    final filas = <List<String>>[
      ['Folio (UPC)', c.upc],
      ['Fecha y hora', AppFormatters.formatDateTime(c.fechaHora)],
      ['Resultado', c.resultado],
      ['Código de GestoPago', c.codigoProveedor ?? 'No informado'],
      ['Respuesta de GestoPago', c.mensajeProveedor ?? 'Sin descripción'],
      ['Número de autorización', c.numAutorizacion ?? 'GestoPago no envió número de autorización'],
    ];
    final producto = c.producto ?? servicio;
    if (producto != null) filas.add(['Compañía / paquete', producto]);
    if (cuenta != null) filas.add(['Cuenta', cuenta]);
    if (referencia != null && referencia.isNotEmpty) filas.add(['Número / referencia', referencia]);
    if (c.monto != null) filas.add(['Importe (no cobrado)', AppFormatters.formatCurrency(c.monto, currency: c.moneda)]);
    final leyenda = c.leyendaProducto ?? ((leyendaProducto ?? '').isEmpty ? null : leyendaProducto);
    return TicketPago(
      titulo: 'COMPROBANTE DE PAGO NO VÁLIDO',
      leyendaEstado: c.leyenda,
      filas: filas,
      leyendaProducto: leyenda,
      nombreArchivo: 'ticket-no-valido-${c.upc}.pdf',
    );
  }

  /// Ticket de un pago aplicado. La autorización solo aparece si GestoPago la envió.
  factory TicketPago.pagoAplicado({
    required String upc,
    String? fechaHora,
    required String servicio,
    required double monto,
    String moneda = 'MXN',
    String? numAutorizacion,
    String? cuenta,
    String? referencia,
    String? leyendaProducto,
  }) {
    final filas = <List<String>>[
      ['Folio (UPC)', upc],
      ['Fecha y hora', AppFormatters.formatDateTime(fechaHora ?? DateTime.now().toIso8601String())],
      ['Resultado', 'APLICADO'],
      ['Compañía / paquete', servicio],
      if (numAutorizacion != null && numAutorizacion.isNotEmpty) ['Número de autorización', numAutorizacion],
      if (cuenta != null) ['Cuenta', cuenta],
      if (referencia != null && referencia.isNotEmpty) ['Número / referencia', referencia],
      ['Importe', AppFormatters.formatCurrency(monto, currency: moneda)],
    ];
    return TicketPago(
      titulo: 'COMPROBANTE DE PAGO',
      filas: filas,
      leyendaProducto: (leyendaProducto ?? '').isEmpty ? null : leyendaProducto,
      nombreArchivo: 'ticket-$upc.pdf',
    );
  }
}

/// Las fuentes estándar del PDF solo cubren Latin-1: se sustituyen los signos que no representan.
String textoPdf(String v) => v
    .replaceAll(RegExp('[—–]'), '-')
    .replaceAll('•', '-')
    .replaceAll(RegExp('[“”]'), '"')
    .replaceAll(RegExp(r'[^\x00-\xFF]'), '');

Future<Uint8List> generarTicketPdf(TicketPago t) async {
  final doc = pw.Document(title: textoPdf(t.titulo), author: 'GESTO PAGO');
  final rojo = PdfColor.fromInt(0xFFC81E1E);
  final gris = PdfColor.fromInt(0xFF778397);
  doc.addPage(
    pw.Page(
      pageFormat: PdfPageFormat.letter,
      margin: const pw.EdgeInsets.all(40),
      build: (_) => pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.Text('GESTO PAGO', style: pw.TextStyle(fontSize: 18, fontWeight: pw.FontWeight.bold)),
          pw.SizedBox(height: 6),
          pw.Text(textoPdf(t.titulo),
              style: pw.TextStyle(fontSize: 14, fontWeight: pw.FontWeight.bold, color: t.leyendaEstado != null ? rojo : null)),
          pw.Divider(),
          ...t.filas.map((f) => pw.Padding(
                padding: const pw.EdgeInsets.symmetric(vertical: 3),
                child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
                  pw.SizedBox(width: 160, child: pw.Text(textoPdf(f[0]), style: pw.TextStyle(color: gris))),
                  pw.Expanded(child: pw.Text(textoPdf(f[1]), style: pw.TextStyle(fontWeight: pw.FontWeight.bold))),
                ]),
              )),
          if (t.leyendaEstado != null) ...[
            pw.SizedBox(height: 14),
            pw.Text(textoPdf(t.leyendaEstado!), style: pw.TextStyle(color: rojo, fontWeight: pw.FontWeight.bold)),
          ],
          if (t.leyendaProducto != null) ...[
            pw.SizedBox(height: 14),
            pw.Text(textoPdf('Información del producto'), style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 4),
            pw.Text(textoPdf(t.leyendaProducto!)),
          ],
          pw.Spacer(),
          pw.Text(textoPdf('Generado el ${AppFormatters.formatDateTime(DateTime.now().toIso8601String())}'),
              style: pw.TextStyle(fontSize: 9, color: gris)),
        ],
      ),
    ),
  );
  return doc.save();
}
