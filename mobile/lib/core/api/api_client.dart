import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/token_store.dart';

class ApiException implements Exception {
  const ApiException({
    required this.code,
    required this.message,
    this.statusCode,
  });

  final String code;
  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({
    required String baseUrl,
    required TokenStore tokenStore,
    http.Client? client,
  }) : _baseUri = _normalizeBaseUri(baseUrl),
       _tokenStore = tokenStore,
       _client = client ?? http.Client();

  final Uri _baseUri;
  final TokenStore _tokenStore;
  final http.Client _client;
  Future<bool>? _refreshInProgress;

  void Function()? onSessionExpired;

  Future<Map<String, Object?>> getMap(
    String path, {
    bool authenticated = true,
  }) async {
    final response = await _request('GET', path, authenticated: authenticated);
    return _decodeObject(response);
  }

  Future<List<Object?>> getList(
    String path, {
    bool authenticated = true,
  }) async {
    final response = await _request('GET', path, authenticated: authenticated);
    final decoded = _decodeResponse(response);
    if (decoded is! List) {
      throw const ApiException(
        code: 'INVALID_RESPONSE',
        message: 'Le serveur a renvoyé une réponse invalide.',
      );
    }
    return decoded;
  }

  Future<Map<String, Object?>> postMap(
    String path, {
    Map<String, Object?> body = const {},
    Map<String, String> headers = const {},
    bool authenticated = true,
  }) async {
    final response = await _request(
      'POST',
      path,
      body: body,
      headers: headers,
      authenticated: authenticated,
    );
    return _decodeObject(response);
  }

  Future<Map<String, Object?>> patchMap(
    String path, {
    Map<String, Object?> body = const {},
    Map<String, String> headers = const {},
    bool authenticated = true,
  }) async {
    final response = await _request(
      'PATCH',
      path,
      body: body,
      headers: headers,
      authenticated: authenticated,
    );
    return _decodeObject(response);
  }

  Future<void> postVoid(
    String path, {
    Map<String, Object?> body = const {},
    Map<String, String> headers = const {},
    bool authenticated = true,
  }) async {
    final response = await _request(
      'POST',
      path,
      body: body,
      headers: headers,
      authenticated: authenticated,
    );
    if (response.statusCode == 204) return;
    _decodeResponse(response);
  }

  Future<http.Response> _request(
    String method,
    String path, {
    Map<String, Object?>? body,
    Map<String, String> headers = const {},
    bool authenticated = true,
    bool allowRefresh = true,
  }) async {
    final accessToken = authenticated
        ? await _tokenStore.readAccessToken()
        : null;
    final response = await _sendRaw(
      method,
      path,
      body: body,
      headers: {
        ...headers,
        if (accessToken != null) 'Authorization': 'Bearer $accessToken',
      },
    );

    if (response.statusCode == 401 && authenticated && allowRefresh) {
      final refreshed = await _refreshSession();
      if (refreshed) {
        return _request(
          method,
          path,
          body: body,
          headers: headers,
          authenticated: authenticated,
          allowRefresh: false,
        );
      }
      await _tokenStore.clear();
      onSessionExpired?.call();
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      _throwResponseError(response);
    }
    return response;
  }

  Future<bool> _refreshSession() {
    final inProgress = _refreshInProgress;
    if (inProgress != null) return inProgress;

    final refresh = _performRefresh().whenComplete(() {
      _refreshInProgress = null;
    });
    _refreshInProgress = refresh;
    return refresh;
  }

  Future<bool> _performRefresh() async {
    final refreshToken = await _tokenStore.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return false;

    final response = await _sendRaw(
      'POST',
      '/auth/staff/refresh',
      body: {'refreshToken': refreshToken},
      headers: const {'X-Client-Type': 'mobile'},
    );
    if (response.statusCode == 401 || response.statusCode == 403) {
      return false;
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      _throwResponseError(response);
    }

    final session = _decodeObject(response);
    final accessToken = session['accessToken'];
    final nextRefreshToken = session['refreshToken'];
    if (accessToken is! String ||
        accessToken.isEmpty ||
        nextRefreshToken is! String ||
        nextRefreshToken.isEmpty) {
      throw const ApiException(
        code: 'INVALID_SESSION_RESPONSE',
        message: 'Le serveur n’a pas renouvelé la session mobile.',
      );
    }
    final kind = await _tokenStore.readSessionKind() ?? 'staff';
    await _tokenStore.saveTokens(
      accessToken: accessToken,
      refreshToken: nextRefreshToken,
      sessionKind: kind,
    );
    return true;
  }

  Future<http.Response> _sendRaw(
    String method,
    String path, {
    Map<String, Object?>? body,
    Map<String, String> headers = const {},
  }) async {
    final uri = _baseUri.resolve(path.replaceFirst(RegExp(r'^/+'), ''));
    final request = http.Request(method, uri)
      ..headers.addAll({
        'Accept': 'application/json',
        if (body != null) 'Content-Type': 'application/json',
        ...headers,
      });
    if (body != null) request.body = jsonEncode(body);

    try {
      return await http.Response.fromStream(
        await _client.send(request).timeout(const Duration(seconds: 20)),
      );
    } on http.ClientException {
      throw const ApiException(
        code: 'NETWORK_ERROR',
        message: 'Impossible de joindre le serveur. Vérifiez la connexion.',
      );
    } on TimeoutException {
      throw const ApiException(
        code: 'NETWORK_TIMEOUT',
        message: 'Le serveur met trop de temps à répondre.',
      );
    } catch (_) {
      throw const ApiException(
        code: 'NETWORK_ERROR',
        message: 'Impossible de joindre le serveur. Vérifiez la connexion.',
      );
    }
  }

  Map<String, Object?> _decodeObject(http.Response response) {
    final decoded = _decodeResponse(response);
    if (decoded is Map<String, Object?>) return decoded;
    if (decoded is Map) {
      return decoded.map((key, value) => MapEntry(key.toString(), value));
    }
    throw const ApiException(
      code: 'INVALID_RESPONSE',
      message: 'Le serveur a renvoyé une réponse invalide.',
    );
  }

  Object? _decodeResponse(http.Response response) {
    if (response.body.isEmpty) return null;
    try {
      return jsonDecode(response.body);
    } on FormatException {
      throw const ApiException(
        code: 'INVALID_RESPONSE',
        message: 'Le serveur a renvoyé une réponse invalide.',
      );
    }
  }

  Never _throwResponseError(http.Response response) {
    final decoded = _decodeResponse(response);
    final body = decoded is Map ? decoded : const <Object?, Object?>{};
    final error = body['error'];
    final details = error is Map ? error : const <Object?, Object?>{};
    final code = details['code'];
    final message = details['message'];
    throw ApiException(
      statusCode: response.statusCode,
      code: code is String ? code : 'REQUEST_FAILED',
      message: message is String
          ? message
          : 'La requête a échoué (${response.statusCode}).',
    );
  }

  void close() => _client.close();

  static Uri _normalizeBaseUri(String value) {
    final uri = Uri.tryParse(value);
    if (uri == null ||
        !uri.hasScheme ||
        (uri.scheme != 'https' && uri.scheme != 'http') ||
        uri.host.isEmpty ||
        uri.userInfo.isNotEmpty) {
      throw const ApiException(
        code: 'INVALID_API_URL',
        message: 'L’adresse du serveur est invalide.',
      );
    }
    return Uri.parse(value.endsWith('/') ? value : '$value/');
  }
}
