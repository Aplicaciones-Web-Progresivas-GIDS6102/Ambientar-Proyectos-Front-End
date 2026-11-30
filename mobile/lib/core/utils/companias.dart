import '../../models/api_models.dart';
import 'formatters.dart';

/// Compañía del catálogo de GestoPago (campo `servicio`) con sus paquetes o recargas.
class Compania {
  final String clave;
  final String nombre;
  final String categoria;
  final List<ProductoDto> productos;
  final double? precioDesde;

  const Compania({required this.clave, required this.nombre, required this.categoria, required this.productos, this.precioDesde});
}

String claveCompania(String servicio) => servicio.trim().toUpperCase();

/// Agrupa el catálogo por compañía para elegir primero la compañía y después el paquete.
/// Los paquetes se ordenan por precio; los de importe libre van al final.
List<Compania> agruparPorCompania(List<ProductoDto> productos) {
  final mapa = <String, List<ProductoDto>>{};
  final nombres = <String, String>{};
  for (final p in productos) {
    final clave = claveCompania(p.servicio);
    if (clave.isEmpty) continue;
    mapa.putIfAbsent(clave, () => []).add(p);
    nombres.putIfAbsent(clave, () => p.servicio.trim());
  }
  final companias = mapa.entries.map((e) {
    final lista = [...e.value]
      ..sort((a, b) {
        final pa = a.precio > 0 ? a.precio : double.infinity;
        final pb = b.precio > 0 ? b.precio : double.infinity;
        final c = pa.compareTo(pb);
        return c != 0 ? c : a.producto.compareTo(b.producto);
      });
    final fijos = lista.where((p) => p.precio > 0).map((p) => p.precio);
    return Compania(
      clave: e.key,
      nombre: nombres[e.key]!,
      categoria: AppFormatters.getCategoryLabel(lista.first.idCatTipoServicio, lista.first.tipoFront),
      productos: lista,
      precioDesde: fijos.isEmpty ? null : fijos.reduce((a, b) => a < b ? a : b),
    );
  }).toList()
    ..sort((a, b) => a.nombre.toLowerCase().compareTo(b.nombre.toLowerCase()));
  return companias;
}

/// Filtra por texto (compañía o paquete) y por categoría ('ALL' = todas).
List<Compania> filtrarCompanias(List<Compania> companias, String texto, String categoria) {
  final q = texto.trim().toLowerCase();
  return companias.where((c) {
    if (categoria != 'ALL' && c.categoria != categoria) return false;
    if (q.isEmpty) return true;
    return c.nombre.toLowerCase().contains(q) || c.productos.any((p) => p.producto.toLowerCase().contains(q));
  }).toList();
}
