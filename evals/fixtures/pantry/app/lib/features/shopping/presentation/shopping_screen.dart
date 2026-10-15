import 'package:flutter_riverpod/flutter_riverpod.dart';
final shoppingProvider = FutureProvider((ref) => ref.read(shoppingRepositoryProvider).all());
