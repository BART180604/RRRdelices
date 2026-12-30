import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:triple_r_staff/core/api/api_client.dart';
import 'package:triple_r_staff/core/auth/token_store.dart';

void main() {
  test('refreshes mobile tokens and retries the failed request once', () async {
    final tokenStore = _MemoryTokenStore(
      accessToken: 'expired-access',
      refreshToken: 'refresh-1',
    );
    final requests = <http.Request>[];
    final client = ApiClient(
      baseUrl: 'https://api.example.test',
      tokenStore: tokenStore,
      client: MockClient((request) async {
        requests.add(request);
        if (request.url.path == '/auth/staff/refresh') {
          expect(request.headers['X-Client-Type'], 'mobile');
          return http.Response(
            jsonEncode({
              'accessToken': 'access-2',
              'refreshToken': 'refresh-2',
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if (request.headers['Authorization'] == 'Bearer expired-access') {
          return http.Response(
            jsonEncode({
              'error': {'code': 'TOKEN_EXPIRED', 'message': 'Expired'},
            }),
            401,
            headers: {'content-type': 'application/json'},
          );
        }
        expect(request.headers['Authorization'], 'Bearer access-2');
        return http.Response('[]', 200);
      }),
    );
    addTearDown(client.close);

    expect(await client.getList('/admin/orders'), isEmpty);
    expect(tokenStore.accessToken, 'access-2');
    expect(tokenStore.refreshToken, 'refresh-2');
    expect(
      requests.where((request) => request.url.path == '/admin/orders'),
      hasLength(2),
    );
  });

  test(
    'clears tokens and reports expired session when refresh is rejected',
    () async {
      final tokenStore = _MemoryTokenStore(
        accessToken: 'expired-access',
        refreshToken: 'revoked-refresh',
      );
      final client = ApiClient(
        baseUrl: 'https://api.example.test',
        tokenStore: tokenStore,
        client: MockClient((request) async {
          if (request.url.path == '/auth/staff/refresh') {
            return http.Response(
              jsonEncode({
                'error': {'code': 'SESSION_EXPIRED', 'message': 'Expired'},
              }),
              401,
              headers: {'content-type': 'application/json'},
            );
          }
          return http.Response(
            jsonEncode({
              'error': {'code': 'TOKEN_EXPIRED', 'message': 'Expired'},
            }),
            401,
            headers: {'content-type': 'application/json'},
          );
        }),
      );
      addTearDown(client.close);
      var sessionExpired = false;
      client.onSessionExpired = () => sessionExpired = true;

      await expectLater(
        client.getList('/admin/orders'),
        throwsA(isA<ApiException>()),
      );
      expect(tokenStore.accessToken, isNull);
      expect(tokenStore.refreshToken, isNull);
      expect(sessionExpired, isTrue);
    },
  );
}

class _MemoryTokenStore implements TokenStore {
  _MemoryTokenStore({this.accessToken, this.refreshToken, this.sessionKind = 'staff'});

  String? accessToken;
  String? refreshToken;
  String? sessionKind;

  @override
  Future<String?> readAccessToken() async => accessToken;

  @override
  Future<String?> readRefreshToken() async => refreshToken;

  @override
  Future<String?> readSessionKind() async => sessionKind;

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
    required String sessionKind,
  }) async {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    this.sessionKind = sessionKind;
  }

  @override
  Future<void> clear() async {
    accessToken = null;
    refreshToken = null;
    sessionKind = null;
  }
}
