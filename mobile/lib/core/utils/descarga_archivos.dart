import 'package:flutter/services.dart';

/// Guarda un PDF directamente en la carpeta «Descargas» del teléfono (Android), sin abrir el menú de compartir.
/// Devuelve la ruta visible para el usuario (p. ej. «Descargas/ticket-UPC.pdf»).
class DescargaArchivos {
  static const MethodChannel _canal = MethodChannel('gestopago/descargas');

  static Future<String> guardarPdf(Uint8List bytes, String nombreArchivo) async {
    try {
      final ruta = await _canal.invokeMethod<String>('guardarPdf', {'nombre': nombreArchivo, 'bytes': bytes});
      return ruta ?? 'Descargas/$nombreArchivo';
    } on PlatformException catch (e) {
      throw Exception(e.message ?? 'No se pudo guardar el comprobante.');
    } on MissingPluginException {
      throw Exception('La descarga directa no está disponible en este dispositivo.');
    }
  }
}
