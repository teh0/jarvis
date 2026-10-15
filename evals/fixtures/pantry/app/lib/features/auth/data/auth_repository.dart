import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:sign_in_with_apple/sign_in_with_apple.dart';
class AuthRepository {
  final GoTrueClient auth;
  AuthRepository(this.auth);
  Future<void> withEmail(String email, String password) => auth.signInWithPassword(email: email, password: password);
  Future<void> withApple() async {
    final c = await SignInWithApple.getAppleIDCredential(scopes: [AppleIDAuthorizationScopes.email]);
    await auth.signInWithIdToken(provider: OAuthProvider.apple, idToken: c.identityToken!);
  }
}
