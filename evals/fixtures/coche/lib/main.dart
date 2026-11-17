import 'package:flutter/material.dart';

import 'screens/today_screen.dart';
import 'theme/theme.dart';

void main() => runApp(const CocheApp());

class CocheApp extends StatelessWidget {
  const CocheApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Coche',
      theme: starterTheme(Brightness.light),
      darkTheme: starterTheme(Brightness.dark),
      home: const TodayScreen(),
    );
  }
}
