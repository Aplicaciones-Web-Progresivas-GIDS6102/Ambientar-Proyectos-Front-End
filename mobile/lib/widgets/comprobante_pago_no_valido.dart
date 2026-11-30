import 'package:flutter/material.dart';
import 'package:printing/printing.dart';

import '../core/utils/formatters.dart';
import '../core/utils/ticket_pdf.dart';
import '../models/api_models.dart';
import '../theme/app_theme.dart';

/// Descarga o comparte un ticket en PDF (Guardar en archivos, WhatsApp, correo, etc.).
Future<void> compartirTicket(BuildContext context, TicketPago ticket) async {
  try {
    final bytes = await generarTicketPdf(ticket);
    await Printing.sharePdf(bytes: bytes, filename: ticket.nombreArchivo);
  } catch (e) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('No fue posible generar el PDF: $e')));
    }
  }
}

/// Comprobante de una operación rechazada por GestoPago (p. ej. código 01) con la leyenda del producto
/// y descarga en PDF. Solo muestra datos reales; la autorización solo si GestoPago la envió.
class ComprobantePagoNoValido extends StatelessWidget {
  final ComprobantePago comprobante;
  final String? servicio;
  final String? cuenta;
  final String? referencia;
  final String? leyendaProducto;

  const ComprobantePagoNoValido({
    super.key,
    required this.comprobante,
    this.servicio,
    this.cuenta,
    this.referencia,
    this.leyendaProducto,
  });

  @override
  Widget build(BuildContext context) {
    final c = comprobante;
    final producto = c.producto ?? servicio;
    final leyenda = c.leyendaProducto ?? ((leyendaProducto ?? '').isEmpty ? null : leyendaProducto);
    final filas = <List<String>>[
      ['Folio (UPC)', c.upc],
      ['Fecha y hora', AppFormatters.formatDateTime(c.fechaHora)],
      ['Resultado', c.resultado],
      ['Código de GestoPago', c.codigoProveedor ?? 'No informado'],
      ['Respuesta de GestoPago', c.mensajeProveedor ?? 'Sin descripción'],
      ['Número de autorización', c.numAutorizacion ?? 'GestoPago no envió número de autorización'],
      if (producto != null) ['Compañía / paquete', producto],
      if (cuenta != null) ['Cuenta', 'N° $cuenta'],
      if (referencia != null && referencia!.isNotEmpty) ['Número / referencia', referencia!],
      if (c.monto != null) ['Importe (no cobrado)', AppFormatters.formatCurrency(c.monto, currency: c.moneda)],
    ];

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.dangerBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.danger, width: 1.5),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Row(children: [
          Icon(Icons.block, color: AppColors.danger),
          SizedBox(width: 8),
          Expanded(
            child: Text('COMPROBANTE DE PAGO NO VÁLIDO',
                style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800, letterSpacing: 0.4)),
          ),
        ]),
        const SizedBox(height: 10),
        ...filas.map((f) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 3),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: 120, child: Text(f[0], style: const TextStyle(color: AppColors.textSecondary, fontSize: 12.5))),
                Expanded(child: Text(f[1], style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12.5))),
              ]),
            )),
        const SizedBox(height: 10),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(8)),
          child: Text(c.leyenda,
              style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w700, fontSize: 12.5)),
        ),
        if (leyenda != null) ...[
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(8)),
            child: Text.rich(TextSpan(children: [
              const TextSpan(text: 'Información del producto: ', style: TextStyle(fontWeight: FontWeight.w700)),
              TextSpan(text: leyenda),
            ]), style: const TextStyle(fontSize: 12.5)),
          ),
        ],
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => compartirTicket(
              context,
              TicketPago.desdeComprobante(c,
                  servicio: servicio,
                  cuenta: cuenta != null ? 'N° $cuenta' : null,
                  referencia: referencia,
                  leyendaProducto: leyendaProducto),
            ),
            icon: const Icon(Icons.download),
            label: const Text('Descargar ticket PDF'),
          ),
        ),
      ]),
    );
  }
}
