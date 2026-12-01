import 'dart:typed_data';

import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../../models/api_models.dart';
import 'formatters.dart';
import 'leyenda_producto.dart';

const String tituloValidacion = 'INFORMACIÓN DE VALIDACIÓN DEL SERVICIO';

/// Texto para operaciones anteriores que no tienen guardada la respuesta de GestoPago.
const String sinRespuestaGuardada = 'Sin respuesta registrada';
const String leyendaValidacionPorDefecto = 'La respuesta del servicio Gesto Pago fue recibida y procesada. '
    'El resultado de validación corresponde a la respuesta proporcionada por el proveedor.';

/// Sección «Información de validación del servicio» (igual que la web).
class SeccionValidacion {
  final List<List<String>> filas;
  final String leyenda;
  const SeccionValidacion(this.filas, this.leyenda);
}

/// Usa el UPC y la fecha de la operación original (nunca genera nuevos). El número de autorización / referencia es
/// el UPC de nuestro sistema: el '-1' de GestoPago no es una autorización.
SeccionValidacion seccionValidacion(String upc, String? fechaOperacion, ValidacionServicio? v) {
  // La sección siempre se muestra (NUM_AUTORIZACION y MENSAJE son obligatorios en el ticket)
  return SeccionValidacion([
    ['Referencia de operación (UPC)', upc],
    ['Fecha de operación', (fechaOperacion ?? '').isEmpty ? 'No disponible' : AppFormatters.formatDateTime(fechaOperacion!)],
    ['Número de autorización / referencia', upc],
    if (v?.codigoRespuesta != null) ['Código de respuesta', v!.codigoRespuesta!],
    if (v?.resultado != null) ['Resultado de validación', v!.resultado!],
    ...filasRespuestaServicio(v),
  ], v?.leyenda ?? leyendaValidacionPorDefecto);
}

/// "message" e "isValid" tal como los respondió GestoPago (respuesta guardada, nunca valores fijos).
/// isValid=false es lo esperado mientras GestoPago no autorice la IP: confirma que se recibió la respuesta.
List<List<String>> filasRespuestaServicio(ValidacionServicio? v) => [
      // NUM_AUTORIZACION y MENSAJE siempre aparecen; si la operación no tiene la respuesta guardada se indica así
      ['NUM_AUTORIZACION', v?.numAutorizacion ?? sinRespuestaGuardada],
      ['MENSAJE', v?.mensajeProveedor ?? sinRespuestaGuardada],
      if (v?.mensajeProveedor != null) ['message', v!.mensajeProveedor!],
      if (v?.isValid != null) ['isValid', v!.isValid.toString()],
      if (v?.validacionCompletada != null) ['validationCompleted', v!.validacionCompletada.toString()],
      if (v?.idDistribuidor != null) ['idDistribuidor', v!.idDistribuidor!],
      if (v?.ipOrigen != null) ['IP de origen', v!.ipOrigen!],
      if (v?.codigoDispositivo != null) ['codigoDispositivo', v!.codigoDispositivo!],
    ];

/// Contenido del ticket (mismo que la web): datos reales del comprobante y la leyenda del producto.
class TicketPago {
  final String titulo;
  final String? leyendaEstado;
  final List<List<String>> filas;
  final String? leyendaProducto;
  final SeccionValidacion? validacion;
  final String nombreArchivo;

  const TicketPago({
    required this.titulo,
    this.leyendaEstado,
    required this.filas,
    this.leyendaProducto,
    this.validacion,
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
      validacion: seccionValidacion(c.upc, c.fechaHora, c.validacionServicio),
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
    ValidacionServicio? validacionServicio,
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
      validacion: seccionValidacion(upc, fechaHora, validacionServicio),
      nombreArchivo: 'ticket-$upc.pdf',
    );
  }
}

/// Ticket de una compra del historial: comprobante de pago no válido o ticket de pago aplicado.
/// Null para operaciones sin resultado final (p. ej. pendientes de confirmación).
TicketPago? ticketDesdeRegistro(TransaccionRegistro tx) {
  final servicio = '${tx.nombreServicio} — ${tx.nombreProducto}';
  final referencia = tx.referencia ?? tx.telefono;
  if (tx.estado == 'RECHAZADO' && tx.comprobante != null) {
    return TicketPago.desdeComprobante(tx.comprobante!,
        servicio: servicio, cuenta: 'N° ${tx.numCuenta}', referencia: referencia, leyendaProducto: tx.leyendaProducto);
  }
  if (tx.estado == 'APLICADO') {
    return TicketPago.pagoAplicado(
      upc: tx.upc,
      fechaHora: tx.fechaHora,
      servicio: servicio,
      monto: tx.monto,
      moneda: tx.moneda,
      numAutorizacion: tx.numAutorizacion,
      cuenta: 'N° ${tx.numCuenta}',
      referencia: referencia,
      leyendaProducto: tx.leyendaProducto,
      validacionServicio: tx.validacionServicio,
    );
  }
  return null;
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
  final grisTexto = PdfColor.fromInt(0xFF5A6473);
  // Varias páginas: la leyenda del producto es extensa y continúa en la siguiente página si no cabe.
  doc.addPage(
    pw.MultiPage(
      pageFormat: PdfPageFormat.letter,
      margin: const pw.EdgeInsets.all(40),
      footer: (_) => pw.Padding(
        padding: const pw.EdgeInsets.only(top: 8),
        child: pw.Text(textoPdf('Generado el ${AppFormatters.formatDateTime(DateTime.now().toIso8601String())}'),
            style: pw.TextStyle(fontSize: 9, color: gris)),
      ),
      build: (_) => [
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
        if (t.validacion != null) ...[
          pw.SizedBox(height: 12),
          pw.Divider(color: PdfColor.fromInt(0xFFE2E8F0)),
          pw.Text(textoPdf(tituloValidacion),
              style: pw.TextStyle(fontSize: 10, fontWeight: pw.FontWeight.bold, color: PdfColor.fromInt(0xFF142B4A))),
          pw.SizedBox(height: 4),
          ...t.validacion!.filas.map((f) => pw.Padding(
                padding: const pw.EdgeInsets.symmetric(vertical: 1.5),
                child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
                  pw.SizedBox(width: 180, child: pw.Text(textoPdf(f[0]), style: pw.TextStyle(fontSize: 9, color: gris))),
                  pw.Expanded(
                      child: pw.Text(textoPdf(f[1]), style: pw.TextStyle(fontSize: 9, fontWeight: pw.FontWeight.bold))),
                ]),
              )),
          pw.SizedBox(height: 4),
          pw.Text(textoPdf(t.validacion!.leyenda),
              style: pw.TextStyle(fontSize: 8.5, color: gris, fontStyle: pw.FontStyle.italic)),
        ],
        pw.SizedBox(height: 14),
        pw.Text(textoPdf(tituloInformacionProducto), style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
        if (t.leyendaProducto != null) ...[
          pw.SizedBox(height: 4),
          pw.Text(textoPdf(t.leyendaProducto!)),
        ],
        for (final bloque in leyendaProducto) ...[
          pw.SizedBox(height: 6),
          pw.Text(textoPdf(bloque.titulo), style: pw.TextStyle(fontSize: 8, fontWeight: pw.FontWeight.bold)),
          for (final parrafo in bloque.parrafos)
            pw.Padding(
              padding: const pw.EdgeInsets.only(top: 1.5),
              child: pw.Text(textoPdf(parrafo), style: pw.TextStyle(fontSize: 8, color: grisTexto)),
            ),
        ],
      ],
    ),
  );
  return doc.save();
}
