import 'package:supabase_flutter/supabase_flutter.dart';
import '../domain/shopping_model.dart';
class ShoppingRepository {
  final SupabaseClient db;
  ShoppingRepository(this.db);
  Future<List<ShoppingItem>> all() async => (await db.from('shopping').select()).map((r) => ShoppingItem(r['id'])).toList();
}
