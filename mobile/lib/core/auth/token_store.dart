import 'package:flutter_secure_storage/flutter_secure_storage.dart';

abstract interface class TokenStore {
  Future<String?> readAccessToken();
  Future<String?> readRefreshToken();
  Future<String?> readSessionKind();
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
    required String sessionKind,
  });
  Future<void> clear();
}

class SecureTokenStore implements TokenStore {
  SecureTokenStore({FlutterSecureStorage? storage})
    : _storage = storage ?? const FlutterSecureStorage();

  static const _accessTokenKey = 'app_access_token';
  static const _refreshTokenKey = 'app_refresh_token';
  static const _sessionKindKey = 'app_session_kind';
  // Legacy keys (staff-only builds) kept for migration.
  static const _legacyAccess = 'staff_access_token';
  static const _legacyRefresh = 'staff_refresh_token';

  final FlutterSecureStorage _storage;

  @override
  Future<String?> readAccessToken() async {
    return await _storage.read(key: _accessTokenKey) ??
        await _storage.read(key: _legacyAccess);
  }

  @override
  Future<String?> readRefreshToken() async {
    return await _storage.read(key: _refreshTokenKey) ??
        await _storage.read(key: _legacyRefresh);
  }

  @override
  Future<String?> readSessionKind() async {
    final kind = await _storage.read(key: _sessionKindKey);
    if (kind != null) return kind;
    // Migrate legacy staff session.
    final legacy = await _storage.read(key: _legacyRefresh);
    return legacy == null ? null : 'staff';
  }

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
    required String sessionKind,
  }) async {
    await _storage.write(key: _accessTokenKey, value: accessToken);
    await _storage.write(key: _refreshTokenKey, value: refreshToken);
    await _storage.write(key: _sessionKindKey, value: sessionKind);
    await _storage.delete(key: _legacyAccess);
    await _storage.delete(key: _legacyRefresh);
  }

  @override
  Future<void> clear() async {
    await _storage.delete(key: _accessTokenKey);
    await _storage.delete(key: _refreshTokenKey);
    await _storage.delete(key: _sessionKindKey);
    await _storage.delete(key: _legacyAccess);
    await _storage.delete(key: _legacyRefresh);
  }
}
