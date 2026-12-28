import '../api/api_client.dart';
import 'staff_profile.dart';
import 'token_store.dart';

class AuthRepository {
  AuthRepository({required ApiClient apiClient, required TokenStore tokenStore})
    : _apiClient = apiClient,
      _tokenStore = tokenStore;

  static const _mobileHeader = {'X-Client-Type': 'mobile'};

  final ApiClient _apiClient;
  final TokenStore _tokenStore;

  Future<StaffProfile?> restoreSession() async {
    final refreshToken = await _tokenStore.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) {
      await _tokenStore.clear();
      return null;
    }

    try {
      final session = await _apiClient.postMap(
        '/auth/staff/refresh',
        body: {'refreshToken': refreshToken},
        headers: _mobileHeader,
        authenticated: false,
      );
      return _saveSession(session);
    } on ApiException catch (error) {
      if (error.statusCode == 401 || error.statusCode == 403) {
        await _tokenStore.clear();
        return null;
      }
      rethrow;
    }
  }

  Future<StaffProfile> signIn({
    required String email,
    required String password,
  }) async {
    final session = await _apiClient.postMap(
      '/auth/staff/login',
      body: {'email': email.trim(), 'password': password},
      headers: _mobileHeader,
      authenticated: false,
    );
    return _saveSession(session);
  }

  Future<void> signOut() async {
    final refreshToken = await _tokenStore.readRefreshToken();
    try {
      if (refreshToken != null && refreshToken.isNotEmpty) {
        await _apiClient.postVoid(
          '/auth/staff/logout',
          body: {'refreshToken': refreshToken},
          headers: _mobileHeader,
          authenticated: false,
        );
      }
    } finally {
      await _tokenStore.clear();
    }
  }

  Future<StaffProfile> _saveSession(Map<String, Object?> session) async {
    final accessToken = session['accessToken'];
    final refreshToken = session['refreshToken'];
    final profileValue = session['profile'];
    if (accessToken is! String ||
        accessToken.isEmpty ||
        refreshToken is! String ||
        refreshToken.isEmpty ||
        profileValue is! Map) {
      throw const ApiException(
        code: 'INVALID_SESSION_RESPONSE',
        message: 'Le serveur n’a pas renvoyé une session mobile complète.',
      );
    }

    final profile = StaffProfile.fromJson(
      profileValue.map((key, value) => MapEntry(key.toString(), value)),
    );
    await _tokenStore.saveTokens(
      accessToken: accessToken,
      refreshToken: refreshToken,
    );
    return profile;
  }
}
