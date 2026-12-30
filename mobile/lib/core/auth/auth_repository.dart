import '../api/api_client.dart';
import 'app_session.dart';
import 'staff_profile.dart';
import 'token_store.dart';

class AuthRepository {
  AuthRepository({required ApiClient apiClient, required TokenStore tokenStore})
    : _apiClient = apiClient,
      _tokenStore = tokenStore;

  static const _mobileHeader = {'X-Client-Type': 'mobile'};

  final ApiClient _apiClient;
  final TokenStore _tokenStore;

  Future<AppSession?> restoreSession() async {
    final refreshToken = await _tokenStore.readRefreshToken();
    final kind = await _tokenStore.readSessionKind();
    if (refreshToken == null || refreshToken.isEmpty) {
      await _tokenStore.clear();
      return null;
    }

    final sessionKind = kind == 'customer'
        ? SessionKind.customer
        : SessionKind.staff;
    final path = sessionKind == SessionKind.customer
        ? '/auth/customer/refresh'
        : '/auth/staff/refresh';
    try {
      final session = await _apiClient.postMap(
        path,
        body: {'refreshToken': refreshToken},
        headers: _mobileHeader,
        authenticated: false,
      );
      return _saveSession(session, sessionKind);
    } on ApiException catch (error) {
      if (error.statusCode == 401 || error.statusCode == 403) {
        await _tokenStore.clear();
        return null;
      }
      rethrow;
    }
  }

  Future<AppSession> signInStaff({
    required String email,
    required String password,
  }) async {
    final session = await _apiClient.postMap(
      '/auth/staff/login',
      body: {'email': email.trim(), 'password': password},
      headers: _mobileHeader,
      authenticated: false,
    );
    return _saveSession(session, SessionKind.staff);
  }

  Future<void> registerCustomer({
    required String email,
    required String fullName,
    required String password,
    String? phone,
  }) async {
    await _apiClient.postMap(
      '/auth/customer/register',
      body: {
        'email': email.trim(),
        'fullName': fullName.trim(),
        'password': password,
        if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
      },
      headers: _mobileHeader,
      authenticated: false,
    );
  }

  Future<void> requestCustomerLogin({
    required String email,
    required String password,
  }) async {
    await _apiClient.postMap(
      '/auth/customer/login',
      body: {'email': email.trim(), 'password': password},
      headers: _mobileHeader,
      authenticated: false,
    );
  }

  Future<AppSession> verifyCustomerOtp({
    required String email,
    required String code,
    required String purpose,
  }) async {
    final session = await _apiClient.postMap(
      '/auth/customer/otp/verify',
      body: {'email': email.trim(), 'code': code.trim(), 'purpose': purpose},
      headers: _mobileHeader,
      authenticated: false,
    );
    return _saveSession(session, SessionKind.customer);
  }

  Future<void> signOut(AppSession? session) async {
    final refreshToken = await _tokenStore.readRefreshToken();
    final kind = session?.kind ?? SessionKind.staff;
    try {
      if (refreshToken != null && refreshToken.isNotEmpty) {
        final path = kind == SessionKind.customer
            ? '/auth/customer/logout'
            : '/auth/staff/logout';
        await _apiClient.postVoid(
          path,
          body: {'refreshToken': refreshToken},
          headers: _mobileHeader,
          authenticated: false,
        );
      }
    } finally {
      await _tokenStore.clear();
    }
  }

  Future<AppSession> _saveSession(
    Map<String, Object?> session,
    SessionKind kind,
  ) async {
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

    final profileMap = profileValue.map(
      (key, value) => MapEntry(key.toString(), value),
    );
    await _tokenStore.saveTokens(
      accessToken: accessToken,
      refreshToken: refreshToken,
      sessionKind: kind == SessionKind.customer ? 'customer' : 'staff',
    );

    if (kind == SessionKind.customer) {
      return AppSession.customer(CustomerProfile.fromJson(profileMap));
    }
    return AppSession.staff(StaffProfile.fromJson(profileMap));
  }
}
