import 'package:flutter_riverpod/flutter_riverpod.dart';
final mealsProvider = FutureProvider((ref) => ref.read(mealsRepositoryProvider).all());
