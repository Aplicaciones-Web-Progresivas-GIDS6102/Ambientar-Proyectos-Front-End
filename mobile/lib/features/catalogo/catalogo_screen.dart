import 'package:flutter/material.dart';
import '../../core/utils/companias.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import '../../widgets/provider_avatar.dart';

/// 4. Recargas, paquetes y servicios: primero se elige la compañía y después el paquete (igual que la web).
class CatalogoScreen extends StatefulWidget {
  final AppStateController controller;

  const CatalogoScreen({super.key, required this.controller});

  @override
  State<CatalogoScreen> createState() => _CatalogoScreenState();
}

class _CatalogoScreenState extends State<CatalogoScreen> {
  String _busqueda = '';
  String _categoria = 'ALL';
  String? _companiaSel;

  @override
  Widget build(BuildContext context) {
    final companias = agruparPorCompania(widget.controller.catalogo);
    Compania? actual;
    for (final c in companias) {
      if (c.clave == _companiaSel) actual = c;
    }

    return PopScope(
      canPop: actual == null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && actual != null) setState(() => _companiaSel = null);
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(actual == null ? 'Recargas y servicios' : actual.nombre),
          leading: actual == null
              ? null
              : IconButton(icon: const Icon(Icons.arrow_back), onPressed: () => setState(() => _companiaSel = null)),
          actions: [
            IconButton(
              onPressed: widget.controller.loadingCatalogo ? null : () => widget.controller.cargarCatalogo(),
              icon: const Icon(Icons.refresh),
              tooltip: 'Actualizar',
            ),
          ],
        ),
        body: actual == null ? _companias(companias) : _paquetes(actual),
      ),
    );
  }

  Widget _estado() {
    if (widget.controller.loadingCatalogo) {
      return const Center(child: CircularProgressIndicator());
    }
    if (widget.controller.catalogoError != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            const Icon(Icons.error_outline, size: 48, color: AppColors.danger),
            const SizedBox(height: 12),
            const Text('No pudimos mostrar los servicios en este momento. Intenta de nuevo en unos minutos.',
                textAlign: TextAlign.center),
            const SizedBox(height: 16),
            ElevatedButton(onPressed: () => widget.controller.cargarCatalogo(), child: const Text('Reintentar')),
          ]),
        ),
      );
    }
    return const SizedBox.shrink();
  }

  Widget _companias(List<Compania> companias) {
    if (widget.controller.loadingCatalogo || widget.controller.catalogoError != null) return _estado();
    final categorias = companias.map((c) => c.categoria).toSet().toList();
    final visibles = filtrarCompanias(companias, _busqueda, _categoria);

    return Column(children: [
      Container(
        color: AppColors.white,
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
        child: Column(children: [
          TextField(
            decoration: const InputDecoration(hintText: 'Buscar compañía o paquete...', prefixIcon: Icon(Icons.search)),
            onChanged: (v) => setState(() => _busqueda = v),
          ),
          if (categorias.length > 1) ...[
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: [
                for (final cat in ['ALL', ...categorias])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(cat == 'ALL' ? 'Todas' : cat),
                      selected: _categoria == cat,
                      onSelected: (_) => setState(() => _categoria = cat),
                    ),
                  ),
              ]),
            ),
          ],
        ]),
      ),
      Expanded(
        child: visibles.isEmpty
            ? Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    companias.isEmpty
                        ? 'No hay compañías disponibles en este momento. Intenta más tarde.'
                        : 'No encontramos compañías con ese criterio.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AppColors.textSecondary),
                  ),
                ),
              )
            : ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: visibles.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (context, i) {
                  final c = visibles[i];
                  final opciones = '${c.productos.length} ${c.productos.length == 1 ? 'opción' : 'opciones'}';
                  final desde = c.precioDesde != null ? ' • desde ${AppFormatters.formatCurrency(c.precioDesde)}' : '';
                  return Card(
                    child: ListTile(
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                      leading: ProviderAvatar(servicio: c.nombre, size: 44),
                      title: Text(c.nombre, style: const TextStyle(fontWeight: FontWeight.w800)),
                      subtitle: Text('${c.categoria} • $opciones$desde'),
                      trailing: const Icon(Icons.chevron_right, color: AppColors.primary),
                      onTap: () => setState(() => _companiaSel = c.clave),
                    ),
                  );
                },
              ),
      ),
    ]);
  }

  Widget _paquetes(Compania c) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(children: [
          ProviderAvatar(servicio: c.nombre, size: 48),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(c.categoria, style: const TextStyle(fontSize: 12, color: AppColors.primary, fontWeight: FontWeight.w700)),
              const Text('Elige tu paquete', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            ]),
          ),
        ]),
        const SizedBox(height: 14),
        ...c.productos.map((p) => _paquete(p)),
      ],
    );
  }

  Widget _paquete(ProductoDto p) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(p.producto, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
          if (p.legend.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(p.legend, style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary)),
          ],
          const Divider(height: 20),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Text(
              p.precio > 0 ? AppFormatters.formatCurrency(p.precio) : 'Importe libre',
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppColors.navy),
            ),
            ElevatedButton(
              onPressed: () => Navigator.pushNamed(context, AppRoutes.servicioDetalle, arguments: p),
              child: const Text('Elegir'),
            ),
          ]),
        ]),
      ),
    );
  }
}
