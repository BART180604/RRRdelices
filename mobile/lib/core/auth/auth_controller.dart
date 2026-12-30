import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_client.dart';
import '../api/api_config.dart';
import 'app_session.dart';
import 'auth_repository.dart';
import 'token_store.dart';

final tokenStoreProvider = Provider<TokenStore>((ref) {
  return SecureTokenStore();
});

final apiClientProvider = Provider<ApiClient>((ref) {
  final client = ApiClient(
    baseUrl: apiBaseUrl,
    tokenStore: ref.watch(tokenStoreProvider),
  );
  ref.onDispose(client.close);
  return client;
});

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(
    apiClient: ref.watch(apiClientProvider),
    tokenStore: ref.watch(tokenStoreProvider),
  );
});

final authControllerProvider =
    AsyncNotifierProvider<AuthController, AppSession?>(AuthController.new);

class AuthController extends AsyncNotifier<AppSession?> {
  @override
  Future<AppSession?> build() {
    ref.watch(apiClientProvider).onSessionExpired = () {
      state = const AsyncData(null);
    };
    return ref.watch(authRepositoryProvider).restoreSession();
  }

  Future<void> signInStaff({
    required String email,
    required String password,
  }) async {
    state = const AsyncLoading();
    try {
      final session = await ref
          .read(authRepositoryProvider)
          .signInStaff(email: email, password: password);
      state = AsyncData(session);
    } catch (error) {
      state = const AsyncData(null);
      rethrow;
    }
  }

  Future<void> registerCustomer({
    required String email,
    required String fullName,
    required String password,
    String? phone,
  }) async {
    await ref
        .read(authRepositoryProvider)
        .registerCustomer(
          email: email,
          fullName: fullName,
          password: password,
          phone: phone,
        );
  }

  Future<void> requestCustomerLogin({
    required String email,
    required String password,
  }) async {
    await ref
        .read(authRepositoryProvider)
        .requestCustomerLogin(email: email, password: password);
  }

  Future<void> verifyCustomerOtp({
    required String email,
    required String code,
    required String purpose,
  }) async {
    state = const AsyncLoading();
    try {
      final session = await ref
          .read(authRepositoryProvider)
          .verifyCustomerOtp(email: email, code: code, purpose: purpose);
      state = AsyncData(session);
    } catch (error) {
      state = const AsyncData(null);
      rethrow;
    }
  }

  Future<void> signOut() async {
    final current = state.valueOrNull;
    state = const AsyncLoading();
    try {
      await ref.read(authRepositoryProvider).signOut(current);
      state = const AsyncData(null);
    } catch (error) {
      state = const AsyncData(null);
      rethrow;
    }
  }
}
