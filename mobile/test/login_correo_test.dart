import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gestopago_mobile/features/auth/login_screen.dart';
import 'package:gestopago_mobile/repositories/app_state_controller.dart';

void main() {
  testWidgets('el login pide correo electrónico (igual que la web) y rechaza un nombre de usuario', (tester) async {
    await tester.pumpWidget(MaterialApp(home: LoginScreen(controller: AppStateController())));

    expect(find.text('Correo electrónico'), findsOneWidget);
    expect(find.text('Usuario'), findsNothing);

    // Un nombre de usuario no es un correo válido: no se envía al servidor.
    await tester.enterText(find.byType(TextFormField).at(0), 'lizet');
    await tester.enterText(find.byType(TextFormField).at(1), 'secreto1');
    await tester.ensureVisible(find.text('Iniciar Sesión').last);
    await tester.tap(find.text('Iniciar Sesión').last);
    await tester.pump();
    expect(find.text('Ingrese un correo electrónico válido, por ejemplo nombre@dominio.com.'), findsOneWidget);

    await tester.enterText(find.byType(TextFormField).at(0), '');
    await tester.tap(find.text('Iniciar Sesión').last);
    await tester.pump();
    expect(find.text('Ingrese su correo electrónico.'), findsOneWidget);
  });
}
