import 'package:citizen_impetus/Authentication/screens/login_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Login screen loads', (WidgetTester tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: LoginScreen(),
      ),
    );

    expect(find.text('Select your role and continue'), findsOneWidget);
    expect(find.text('Create an account'), findsOneWidget);
  });
}
