import 'package:supabase_flutter/supabase_flutter.dart';
import '../domain/meals_model.dart';
class MealsRepository {
  final SupabaseClient db;
  MealsRepository(this.db);
  Future<List<MealsItem>> all() async => (await db.from('meals').select()).map((r) => MealsItem(r['id'])).toList();
}
