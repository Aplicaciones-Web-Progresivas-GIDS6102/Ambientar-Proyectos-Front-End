import 'package:flutter/material.dart';
import '../../core/utils/formatters.dart';
import '../../models/api_models.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../../theme/app_theme.dart';
import '../../widgets/provider_avatar.dart';

/// 4. Pantalla de Catálogo de Servicios
class CatalogoScreen extends StatefulWidget {
  final AppStateController controller;

  const CatalogoScreen({super.key, required this.controller});

  @override
  State<CatalogoScreen> createState() => _CatalogoScreenState();
}

class _CatalogoScreenState extends State<CatalogoScreen> {
  String _searchQuery = '';
  String _selectedCat = 'ALL';

  @override
  Widget build(BuildContext context) {
    final productos = widget.controller.catalogo;

    final categorias = <String>{};
    for (final p in productos) {
      final cat = p.idCatTipoServicio.trim().isNotEmpty
          ? p.idCatTipoServicio.trim()
          : p.tipoFront.trim();
      categorias.add(cat.isEmpty ? '0' : cat);
    }

    final filtrados = productos.where((p) {
      final cat = p.idCatTipoServicio.trim().isNotEmpty
          ? p.idCatTipoServicio.trim()
          : p.tipoFront.trim();
      final normCat = cat.isEmpty ? '0' : cat;
      if (_selectedCat != 'ALL' && normCat != _selectedCat) return false;
      if (_searchQuery.trim().isEmpty) return true;
      final q = _searchQuery.trim().toLowerCase();
      return p.servicio.toLowerCase().contains(q) ||
          p.producto.toLowerCase().contains(q) ||
          p.idServicio.toLowerCase().contains(q) ||
          p.idProducto.toLowerCase().contains(q) ||
          p.legend.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Catálogo de Servicios'),
        actions: [
          IconButton(
            onPressed: widget.controller.loadingCatalogo
                ? null
                : () => widget.controller.cargarCatalogo(sincronizar: true),
            icon: const Icon(Icons.sync),
            tooltip: 'Sincronizar con GestoPago',
          ),
        ],
      ),
      body: Column(
        children: [
          Container(
            color: AppColors.white,
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
            child: Column(
              children: [
                TextField(
                  decoration: const InputDecoration(
                    hintText: 'Buscar proveedor, servicio o ID...',
                    prefixIcon: Icon(Icons.search),
                  ),
                  onChanged: (val) => setState(() => _searchQuery = val),
                ),
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      ChoiceChip(
                        label: const Text('Todas'),
                        selected: _selectedCat == 'ALL',
                        onSelected: (_) => setState(() => _selectedCat = 'ALL'),
                      ),
                      const SizedBox(width: 8),
                      ...categorias.map(
                        (cat) => Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(AppFormatters.getCategoryLabel(cat)),
                            selected: _selectedCat == cat,
                            onSelected: (_) => setState(() => _selectedCat = cat),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: _buildBody(filtrados),
          ),
        ],
      ),
    );
  }

  Widget _buildBody(List<ProductoDto> filtrados) {
    if (widget.controller.loadingCatalogo) {
      return const Center(child: CircularProgressIndicator());
    }

    if (widget.controller.catalogoError != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 48, color: AppColors.danger),
              const SizedBox(height: 12),
              Text(
                widget.controller.catalogoError!,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => widget.controller.cargarCatalogo(),
                child: const Text('Reintentar'),
              ),
            ],
          ),
        ),
      );
    }

    if (filtrados.isEmpty) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Text(
            'No se encontraron servicios para los criterios seleccionados.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.textSecondary),
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: filtrados.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final item = filtrados[index];
        return Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    ProviderAvatar(servicio: item.servicio, size: 46),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.servicio,
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.primary,
                            ),
                          ),
                          Text(
                            item.producto,
                            style: const TextStyle(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textMain,
                            ),
                          ),
                          Text(
                            '${AppFormatters.getCategoryLabel(item.idCatTipoServicio, item.tipoFront)} • #${item.idServicio}/${item.idProducto}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                if (item.legend.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(
                    item.legend,
                    style: const TextStyle(
                      fontSize: 12.5,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
                const Divider(height: 22),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Importe',
                          style: TextStyle(fontSize: 11, color: AppColors.textSecondary),
                        ),
                        Text(
                          item.precio > 0
                              ? AppFormatters.formatCurrency(item.precio)
                              : 'Monto Variable',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: AppColors.navy,
                          ),
                        ),
                      ],
                    ),
                    ElevatedButton(
                      onPressed: () {
                        Navigator.pushNamed(
                          context,
                          AppRoutes.servicioDetalle,
                          arguments: item,
                        );
                      },
                      child: const Text('Seleccionar'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
