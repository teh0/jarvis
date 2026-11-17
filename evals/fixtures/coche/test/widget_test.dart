import 'package:coche/main.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('opens on today', (tester) async {
    await tester.pumpWidget(const CocheApp());
    expect(find.text('Coche'), findsOneWidget);
  });
}
