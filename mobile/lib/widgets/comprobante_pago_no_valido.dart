import 'package:flutter/material.dart';

import '../core/utils/descarga_archivos.dart';
import '../core/utils/formatters.dart';
import '../core/utils/leyenda_producto.dart';
import '../features/pagos/vista_ticket_screen.dart';
import '../core/utils/ticket_pdf.dart';
import '../models/api_models.dart';
import '../theme/app_theme.dart';

/// Descarga directa del ticket en PDF a la carpeta «Descargas» del teléfono.
/// No abre el menú de compartir (WhatsApp, correo, Bluetooth, etc.).
Future<void> descargarTicket(BuildContext context, TicketPago ticket) async {
  final mensajero = ScaffoldMessenger.of(context);
  try {
    final bytes = await generarTicketPdf(ticket);
    final ruta = await DescargaArchivos.guardarPdf(bytes, ticket.nombreArchivo);
    mensajero.showSnackBar(SnackBar(content: Text('Comprobante descargado en $ruta')));
  } catch (e) {
    mensajero.showSnackBar(
        SnackBar(content: Text('No fue posible descargar el comprobante: ${e.toString().replaceFirst('Exception: ', '')}')));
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

    final validacion = seccionValidacion(c.upc, c.fechaHora, c.validacionServicio);
    final ticket = TicketPago.desdeComprobante(c,
        servicio: servicio,
        cuenta: cuenta != null ? 'N° $cuenta' : null,
        referencia: referencia,
        leyendaProducto: leyendaProducto);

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
        const SizedBox(height: 8),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(color: AppColors.white, borderRadius: BorderRadius.circular(8)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text.rich(TextSpan(children: [
              TextSpan(
                  text: leyenda != null ? '$tituloInformacionProducto: ' : tituloInformacionProducto,
                  style: const TextStyle(fontWeight: FontWeight.w700)),
              if (leyenda != null) TextSpan(text: leyenda),
            ]), style: const TextStyle(fontSize: 12.5)),
            const LeyendaProductoWidget(),
          ]),
        ),
        ...[ // La validación del servicio siempre se muestra
          const SizedBox(height: 10),
          const Divider(height: 1),
          const SizedBox(height: 8),
          const Text(tituloValidacion,
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: AppColors.navy, letterSpacing: 0.3)),
          const SizedBox(height: 4),
          ...validacion.filas.map((f) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  SizedBox(width: 140, child: Text(f[0], style: const TextStyle(color: AppColors.textSecondary, fontSize: 11.5))),
                  Expanded(child: Text(f[1], style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 11.5))),
                ]),
              )),
          const SizedBox(height: 4),
          Text(validacion.leyenda,
              style: const TextStyle(fontSize: 11, color: AppColors.textSecondary, fontStyle: FontStyle.italic)),
        ],
        const SizedBox(height: 12),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            key: const Key('ver-ticket'),
            onPressed: () => VistaTicketScreen.abrir(context, ticket),
            icon: const Icon(Icons.visibility_outlined),
            label: const Text('Ver ticket'),
          ),
        ),
        const SizedBox(height: 8),
        SizedBox(
          width: double.infinity,
          child: ElevatedButton.icon(
            onPressed: () => descargarTicket(context, ticket),
            icon: const Icon(Icons.download),
            label: const Text('Descargar ticket PDF'),
          ),
        ),
      ]),
    );
  }
}

/// Leyenda del producto en letra pequeña (mismo texto que el ticket PDF).
class LeyendaProductoWidget extends StatelessWidget {
  const LeyendaProductoWidget({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final bloque in leyendaProducto) ...[
        const SizedBox(height: 6),
        Text(bloque.titulo, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700)),
        for (final parrafo in bloque.parrafos)
          Padding(
            padding: const EdgeInsets.only(top: 2),
            child: Text(parrafo, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary)),
          ),
      ],
    ]);
  }
}
