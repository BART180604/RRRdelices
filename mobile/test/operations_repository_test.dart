import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:triple_r_staff/core/api/api_client.dart';
import 'package:triple_r_staff/core/api/idempotency_key.dart';
import 'package:triple_r_staff/core/auth/token_store.dart';
import 'package:triple_r_staff/features/operations/operations_repository.dart';

void main() {
  test('uses the staff payment and delivery API contracts', () async {
    final requests = <http.Request>[];
    final client = ApiClient(
      baseUrl: 'https://api.example.test',
      tokenStore: _MemoryTokenStore(),
      client: MockClient((request) async {
        requests.add(request);
        final response =
            request.method == 'POST' &&
                request.url.path == '/admin/orders/order-1/payments'
            ? switch ((jsonDecode(request.body) as Map)['kind']) {
                'ATTEMPT' => _payment(id: 'attempt-1', kind: 'ATTEMPT'),
                'CONFIRMED' => _payment(
                  id: 'confirmed-1',
                  kind: 'CONFIRMED',
                  originPaymentId: 'attempt-1',
                ),
                _ => throw StateError('Unexpected payment outcome'),
              }
            : switch ('${request.method} ${request.url.path}') {
                'GET /admin/orders/order-1/payments' => {
                  'payments': [_payment(id: 'confirmed-1', kind: 'CONFIRMED')],
                  'netCollectedXof': '900719925474099312345',
                  'confirmedXof': '900719925474099312345',
                  'refundedXof': '0',
                  'paymentStatus': 'PAID',
                },
                'POST /admin/payments/confirmed-1/refund' => _payment(
                  id: 'refund-1',
                  kind: 'REFUND',
                ),
                'GET /admin/deliveries' => [_delivery()],
                'PATCH /admin/deliveries/delivery-1' => _delivery(
                  status: 'IN_TRANSIT',
                ),
                'GET /admin/waste' => [_waste()],
                'POST /admin/waste' => _waste(id: 'waste-2'),
                _ => throw StateError(
                  'Unexpected request: ${request.method} ${request.url.path}',
                ),
              };
        return http.Response(
          jsonEncode(response),
          200,
          headers: {'content-type': 'application/json'},
        );
      }),
    );
    addTearDown(client.close);
    final repository = OperationsRepository(client);
    const key = '8d70e2ae-fc41-4cf5-8af7-30e2ad095e71';

    final ledger = await repository.fetchPayments('order-1');
    expect(ledger.netCollectedXof, '900719925474099312345');
    expect(ledger.payments.single.kind, 'CONFIRMED');

    await repository.recordAttempt(
      orderId: 'order-1',
      amountXof: '1500',
      method: 'CASH',
      idempotencyKey: key,
    );
    final attemptRequest = requests.singleWhere(
      (request) =>
          request.method == 'POST' &&
          request.url.path.endsWith('/payments') &&
          (jsonDecode(request.body) as Map)['kind'] == 'ATTEMPT',
    );
    expect(attemptRequest.headers['Idempotency-Key'], key);
    expect(jsonDecode(attemptRequest.body), {
      'kind': 'ATTEMPT',
      'amountXof': '1500',
      'method': 'CASH',
    });

    await repository.recordOutcome(
      orderId: 'order-1',
      attemptId: 'attempt-1',
      amountXof: '1500',
      method: 'CASH',
      kind: 'CONFIRMED',
      evidence: 'Reçu espèces',
      idempotencyKey: key,
    );
    final outcomeRequest = requests.last;
    expect(outcomeRequest.headers['Idempotency-Key'], key);
    expect(jsonDecode(outcomeRequest.body), {
      'kind': 'CONFIRMED',
      'originPaymentId': 'attempt-1',
      'amountXof': '1500',
      'method': 'CASH',
      'isManualConfirmation': true,
      'evidence': 'Reçu espèces',
    });

    await repository.refund(
      confirmedPaymentId: 'confirmed-1',
      amountXof: '500',
      reason: 'Correction',
      idempotencyKey: key,
    );
    final refundRequest = requests.last;
    expect(refundRequest.url.path, '/admin/payments/confirmed-1/refund');
    expect(refundRequest.headers['Idempotency-Key'], key);
    expect(jsonDecode(refundRequest.body), {
      'amountXof': '500',
      'reason': 'Correction',
    });

    final deliveries = await repository.fetchDeliveries();
    expect(deliveries.single.orderId, 'order-1');
    final updated = await repository.updateDelivery(
      deliveryId: 'delivery-1',
      changes: const {'status': 'IN_TRANSIT'},
    );
    expect(updated.status, 'IN_TRANSIT');
    expect(requests.last.method, 'PATCH');
    expect(requests.last.url.path, '/admin/deliveries/delivery-1');

    final wasteRecords = await repository.fetchWasteRecords();
    expect(wasteRecords.single.quantity, 2);
    final waste = await repository.createWasteRecord(
      productNameSnapshot: 'Riz au gras',
      quantity: 2,
      reason: 'UNSOLD',
      notes: 'Fin de service',
      idempotencyKey: key,
    );
    expect(waste.reason, 'UNSOLD');
    expect(requests.last.headers['Idempotency-Key'], key);
    expect(jsonDecode(requests.last.body), {
      'productNameSnapshot': 'Riz au gras',
      'quantity': 2,
      'reason': 'UNSOLD',
      'notes': 'Fin de service',
    });
  });

  test('generates UUID-shaped idempotency keys', () {
    final key = newIdempotencyKey();
    expect(
      key,
      matches(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ),
      ),
    );
  });
}

Map<String, Object?> _payment({
  required String id,
  required String kind,
  String? originPaymentId,
}) {
  return {
    'id': id,
    'orderId': 'order-1',
    'kind': kind,
    'amountXof': '1500',
    'originPaymentId': originPaymentId,
    'method': 'CASH',
    'isManualConfirmation': kind == 'CONFIRMED',
    'recordedByStaffUserId': 'staff-1',
    'confirmedAt': null,
    'evidence': null,
    'reason': null,
    'notes': null,
    'createdAt': '2026-12-28T10:00:00.000Z',
  };
}

Map<String, Object?> _delivery({String status = 'PENDING'}) {
  return {
    'id': 'delivery-1',
    'orderId': 'order-1',
    'status': status,
    'addressLine': 'Rue de la paix',
    'zone': 'Centre',
    'instructions': null,
    'assignedToStaffUserId': 'staff-1',
    'createdAt': '2026-12-28T10:00:00.000Z',
    'dispatchedAt': null,
    'deliveredAt': null,
    'failedAt': null,
  };
}

Map<String, Object?> _waste({String id = 'waste-1'}) {
  return {
    'id': id,
    'productId': null,
    'productNameSnapshot': 'Riz au gras',
    'quantity': 2,
    'reason': 'UNSOLD',
    'recordedByStaffUserId': 'staff-1',
    'occurredAt': '2026-12-28T10:00:00.000Z',
    'notes': 'Fin de service',
  };
}

class _MemoryTokenStore implements TokenStore {
  @override
  Future<String?> readAccessToken() async => 'test-access-token';

  @override
  Future<String?> readRefreshToken() async => 'test-refresh-token';

  @override
  Future<String?> readSessionKind() async => 'staff';

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
    required String sessionKind,
  }) async {}

  @override
  Future<void> clear() async {}
}
