import 'package:flutter/material.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/splash_screen.dart';
import 'features/dashboard/main_shell_screen.dart';
import 'features/historial/detalle_transaccion_screen.dart';
import 'features/pagos/confirmacion_pago_screen.dart';
import 'features/pagos/ingreso_referencia_screen.dart';
import 'features/pagos/resultado_transaccion_screen.dart';
import 'features/pagos/servicio_detalle_screen.dart';
import 'features/pagos/validacion_referencia_screen.dart';
import 'models/api_models.dart';
import 'repositories/app_state_controller.dart';
import 'routes/app_routes.dart';
import 'theme/app_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final controller = AppStateController();
  runApp(GestoPagoMobileApp(controller: controller));
}

class GestoPagoMobileApp extends StatelessWidget {
  final AppStateController controller;

  const GestoPagoMobileApp({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'GESTO PAGO',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      initialRoute: AppRoutes.splash,
      onGenerateRoute: (settings) {
        switch (settings.name) {
          case AppRoutes.splash:
            return MaterialPageRoute(
              builder: (_) => SplashScreen(controller: controller),
            );
          case AppRoutes.login:
            return MaterialPageRoute(
              builder: (_) => LoginScreen(controller: controller),
            );
          case AppRoutes.mainShell:
            return MaterialPageRoute(
              builder: (_) => MainShellScreen(controller: controller),
            );
          case AppRoutes.servicioDetalle:
            final producto = settings.arguments as ProductoDto;
            return MaterialPageRoute(
              builder: (_) => ServicioDetalleScreen(producto: producto),
            );
          case AppRoutes.ingresoReferencia:
            final producto = settings.arguments as ProductoDto;
            return MaterialPageRoute(
              builder: (_) => IngresoReferenciaScreen(
                controller: controller,
                producto: producto,
              ),
            );
          case AppRoutes.validacionReferencia:
            final args = settings.arguments as ValidacionReferenciaArgs;
            return MaterialPageRoute(
              builder: (_) => ValidacionReferenciaScreen(
                controller: controller,
                args: args,
              ),
            );
          case AppRoutes.confirmacionPago:
            final args = settings.arguments as ConfirmacionPagoArgs;
            return MaterialPageRoute(
              builder: (_) => ConfirmacionPagoScreen(
                controller: controller,
                args: args,
              ),
            );
          case AppRoutes.resultadoTransaccion:
            final args = settings.arguments as ResultadoTransaccionArgs;
            return MaterialPageRoute(
              builder: (_) => ResultadoTransaccionScreen(
                controller: controller,
                args: args,
              ),
            );
          case AppRoutes.detalleTransaccion:
            final tx = settings.arguments as TransaccionRegistro;
            return MaterialPageRoute(
              builder: (_) => DetalleTransaccionScreen(
                controller: controller,
                transaccion: tx,
              ),
            );
          default:
            return MaterialPageRoute(
              builder: (_) => SplashScreen(controller: controller),
            );
        }
      },
    );
  }
}
