import 'package:flutter/material.dart';
import '../../repositories/app_state_controller.dart';
import '../../routes/app_routes.dart';
import '../catalogo/catalogo_screen.dart';
import '../dashboard/dashboard_screen.dart';
import '../historial/historial_screen.dart';
import '../perfil/perfil_screen.dart';
import '../perfil/seguridad_screen.dart';

/// Contenedor de Navegación Móvil con Barra Inferior Obligatoria:
/// 1. Inicio (Dashboard)
/// 2. Servicios (Catálogo)
/// 3. Historial
/// 4. Perfil
class MainShellScreen extends StatefulWidget {
  final AppStateController controller;

  const MainShellScreen({super.key, required this.controller});

  @override
  State<MainShellScreen> createState() => _MainShellScreenState();
}

class _MainShellScreenState extends State<MainShellScreen> {
  int _selectedIndex = 0;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_onStateChanged);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onStateChanged);
    super.dispose();
  }

  void _onStateChanged() {
    if (!mounted) return;
    if (!widget.controller.isAuthenticated) {
      Navigator.pushNamedAndRemoveUntil(context, AppRoutes.login, (_) => false);
      return;
    }
    setState(() {});
  }

  void _switchTab(int index) {
    setState(() => _selectedIndex = index);
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      DashboardScreen(
        controller: widget.controller,
        onNavigateTab: _switchTab,
      ),
      CatalogoScreen(controller: widget.controller),
      HistorialScreen(controller: widget.controller),
      SeguridadScreen(controller: widget.controller),
      PerfilScreen(controller: widget.controller),
    ];

    return Scaffold(
      body: IndexedStack(
        index: _selectedIndex,
        children: pages,
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: _switchTab,
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.dashboard_outlined),
            selectedIcon: Icon(Icons.dashboard),
            label: 'Panel',
          ),
          NavigationDestination(
            icon: Icon(Icons.grid_view_outlined),
            selectedIcon: Icon(Icons.grid_view_rounded),
            label: 'Pagar',
          ),
          NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            selectedIcon: Icon(Icons.receipt_long),
            label: 'Historial',
          ),
          NavigationDestination(
            icon: Icon(Icons.lock_outline),
            selectedIcon: Icon(Icons.lock),
            label: 'Seguridad',
          ),
          NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'Perfil',
          ),
        ],
      ),
    );
  }
}
