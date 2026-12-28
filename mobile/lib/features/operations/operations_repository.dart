import '../../core/api/api_client.dart';

class OrderPayments {
  const OrderPayments({
    required this.payments,
    required this.netCollectedXof,
    required this.confirmedXof,
    required this.refundedXof,
    required this.paymentStatus,
  });

  factory OrderPayments.fromJson(Map<String, Object?> json) {
    final values = json['payments'];
    if (values is! List) {
      throw const FormatException('Le ledger de paiement est invalide.');
    }
    return OrderPayments(
      payments: values
          .map((value) => PaymentEntry.fromJson(_object(value)))
          .toList(growable: false),
      netCollectedXof: _money(json, 'netCollectedXof'),
      confirmedXof: _money(json, 'confirmedXof'),
      refundedXof: _money(json, 'refundedXof'),
      paymentStatus: _string(json, 'paymentStatus'),
    );
  }

  final List<PaymentEntry> payments;
  final String netCollectedXof;
  final String confirmedXof;
  final String refundedXof;
  final String paymentStatus;
}

class PaymentEntry {
  const PaymentEntry({
    required this.id,
    required this.orderId,
    required this.kind,
    required this.amountXof,
    required this.method,
    required this.isManualConfirmation,
    required this.createdAt,
    this.originPaymentId,
    this.recordedByStaffUserId,
    this.confirmedAt,
    this.evidence,
    this.reason,
    this.notes,
  });

  factory PaymentEntry.fromJson(Map<String, Object?> json) {
    return PaymentEntry(
      id: _string(json, 'id'),
      orderId: _string(json, 'orderId'),
      kind: _string(json, 'kind'),
      amountXof: _money(json, 'amountXof'),
      originPaymentId: _optionalString(json['originPaymentId']),
      method: _string(json, 'method'),
      isManualConfirmation: _boolean(json, 'isManualConfirmation'),
      recordedByStaffUserId: _optionalString(json['recordedByStaffUserId']),
      confirmedAt: _optionalDate(json['confirmedAt']),
      evidence: _optionalString(json['evidence']),
      reason: _optionalString(json['reason']),
      notes: _optionalString(json['notes']),
      createdAt: DateTime.parse(_string(json, 'createdAt')),
    );
  }

  final String id;
  final String orderId;
  final String kind;
  final String amountXof;
  final String? originPaymentId;
  final String method;
  final bool isManualConfirmation;
  final String? recordedByStaffUserId;
  final DateTime? confirmedAt;
  final String? evidence;
  final String? reason;
  final String? notes;
  final DateTime createdAt;
}

class StaffDelivery {
  const StaffDelivery({
    required this.id,
    required this.orderId,
    required this.status,
    required this.addressLine,
    required this.createdAt,
    this.zone,
    this.instructions,
    this.assignedToStaffUserId,
    this.dispatchedAt,
    this.deliveredAt,
    this.failedAt,
  });

  factory StaffDelivery.fromJson(Map<String, Object?> json) {
    return StaffDelivery(
      id: _string(json, 'id'),
      orderId: _string(json, 'orderId'),
      status: _string(json, 'status'),
      addressLine: _string(json, 'addressLine'),
      zone: _optionalString(json['zone']),
      instructions: _optionalString(json['instructions']),
      assignedToStaffUserId: _optionalString(json['assignedToStaffUserId']),
      createdAt: DateTime.parse(_string(json, 'createdAt')),
      dispatchedAt: _optionalDate(json['dispatchedAt']),
      deliveredAt: _optionalDate(json['deliveredAt']),
      failedAt: _optionalDate(json['failedAt']),
    );
  }

  final String id;
  final String orderId;
  final String status;
  final String addressLine;
  final String? zone;
  final String? instructions;
  final String? assignedToStaffUserId;
  final DateTime createdAt;
  final DateTime? dispatchedAt;
  final DateTime? deliveredAt;
  final DateTime? failedAt;
}

class WasteRecord {
  const WasteRecord({
    required this.id,
    required this.productNameSnapshot,
    required this.quantity,
    required this.reason,
    required this.recordedByStaffUserId,
    required this.occurredAt,
    this.productId,
    this.notes,
  });

  factory WasteRecord.fromJson(Map<String, Object?> json) {
    final quantity = json['quantity'];
    if (quantity is! int || quantity <= 0) {
      throw const FormatException('La quantité de perte est invalide.');
    }
    return WasteRecord(
      id: _string(json, 'id'),
      productId: _optionalString(json['productId']),
      productNameSnapshot: _string(json, 'productNameSnapshot'),
      quantity: quantity,
      reason: _string(json, 'reason'),
      recordedByStaffUserId: _string(json, 'recordedByStaffUserId'),
      occurredAt: DateTime.parse(_string(json, 'occurredAt')),
      notes: _optionalString(json['notes']),
    );
  }

  final String id;
  final String? productId;
  final String productNameSnapshot;
  final int quantity;
  final String reason;
  final String recordedByStaffUserId;
  final DateTime occurredAt;
  final String? notes;
}

class OperationsRepository {
  const OperationsRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<OrderPayments> fetchPayments(String orderId) async {
    return OrderPayments.fromJson(
      await _apiClient.getMap('/admin/orders/$orderId/payments'),
    );
  }

  Future<PaymentEntry> recordAttempt({
    required String orderId,
    required String amountXof,
    required String method,
    required String idempotencyKey,
    String? notes,
  }) async {
    return PaymentEntry.fromJson(
      await _apiClient.postMap(
        '/admin/orders/$orderId/payments',
        headers: {'Idempotency-Key': idempotencyKey},
        body: {
          'kind': 'ATTEMPT',
          'amountXof': amountXof,
          'method': method,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
        },
      ),
    );
  }

  Future<PaymentEntry> recordOutcome({
    required String orderId,
    required String attemptId,
    required String amountXof,
    required String method,
    required String kind,
    required String idempotencyKey,
    String? evidence,
    String? reason,
  }) async {
    return PaymentEntry.fromJson(
      await _apiClient.postMap(
        '/admin/orders/$orderId/payments',
        headers: {'Idempotency-Key': idempotencyKey},
        body: {
          'kind': kind,
          'originPaymentId': attemptId,
          'amountXof': amountXof,
          'method': method,
          if (kind == 'CONFIRMED') ...{
            'isManualConfirmation': true,
            'evidence': evidence,
          },
          'reason': ?reason,
        },
      ),
    );
  }

  Future<PaymentEntry> refund({
    required String confirmedPaymentId,
    required String amountXof,
    required String reason,
    required String idempotencyKey,
  }) async {
    return PaymentEntry.fromJson(
      await _apiClient.postMap(
        '/admin/payments/$confirmedPaymentId/refund',
        headers: {'Idempotency-Key': idempotencyKey},
        body: {'amountXof': amountXof, 'reason': reason},
      ),
    );
  }

  Future<List<StaffDelivery>> fetchDeliveries() async {
    return (await _apiClient.getList('/admin/deliveries'))
        .map((value) => StaffDelivery.fromJson(_object(value)))
        .toList(growable: false);
  }

  Future<StaffDelivery> updateDelivery({
    required String deliveryId,
    required Map<String, Object?> changes,
  }) async {
    return StaffDelivery.fromJson(
      await _apiClient.patchMap('/admin/deliveries/$deliveryId', body: changes),
    );
  }

  Future<List<WasteRecord>> fetchWasteRecords() async {
    return (await _apiClient.getList('/admin/waste'))
        .map((value) => WasteRecord.fromJson(_object(value)))
        .toList(growable: false);
  }

  Future<WasteRecord> createWasteRecord({
    required String productNameSnapshot,
    required int quantity,
    required String reason,
    required String idempotencyKey,
    String? notes,
  }) async {
    return WasteRecord.fromJson(
      await _apiClient.postMap(
        '/admin/waste',
        headers: {'Idempotency-Key': idempotencyKey},
        body: {
          'productNameSnapshot': productNameSnapshot,
          'quantity': quantity,
          'reason': reason,
          if (notes != null && notes.isNotEmpty) 'notes': notes,
        },
      ),
    );
  }
}

String paymentKindLabel(String value) => switch (value) {
  'ATTEMPT' => 'Tentative',
  'CONFIRMED' => 'Encaissé',
  'FAILED' => 'Échec',
  'VOID' => 'Annulé',
  'REFUND' => 'Remboursé',
  _ => value,
};

String paymentMethodLabel(String value) => switch (value) {
  'CASH' => 'Espèces',
  'MOBILE_MONEY_MANUAL' => 'Mobile Money (confirmation manuelle)',
  'OTHER_MANUAL' => 'Autre (confirmation manuelle)',
  _ => value,
};

String deliveryStatusLabel(String value) => switch (value) {
  'PENDING' => 'À affecter',
  'ASSIGNED' => 'Affectée',
  'IN_TRANSIT' => 'En cours',
  'DELIVERED' => 'Livrée',
  'FAILED' => 'Échec',
  'CANCELLED' => 'Annulée',
  _ => value,
};

String wasteReasonLabel(String value) => switch (value) {
  'SPOILAGE' => 'Altération / péremption',
  'UNSOLD' => 'Invendu',
  'PREPARATION_ERROR' => 'Erreur de préparation',
  'DAMAGED' => 'Détérioration / casse',
  'QUALITY_ISSUE' => 'Problème de qualité',
  'OTHER' => 'Autre',
  _ => value,
};

Map<String, Object?> _object(Object? value) {
  if (value is Map<String, Object?>) return value;
  if (value is Map) {
    return value.map((key, item) => MapEntry(key.toString(), item));
  }
  throw const FormatException('Le serveur a renvoyé un objet invalide.');
}

String _string(Map<String, Object?> json, String key) {
  final value = json[key];
  if (value is! String || value.trim().isEmpty) {
    throw FormatException('Champ d’opération invalide : $key.');
  }
  return value;
}

String _money(Map<String, Object?> json, String key) {
  final value = _string(json, key);
  if (!RegExp(r'^\d+$').hasMatch(value)) {
    throw FormatException('Montant invalide : $key.');
  }
  return value;
}

String? _optionalString(Object? value) => value is String ? value : null;

DateTime? _optionalDate(Object? value) =>
    value is String ? DateTime.tryParse(value) : null;

bool _boolean(Map<String, Object?> json, String key) {
  final value = json[key];
  if (value is! bool) {
    throw FormatException('Champ d’opération invalide : $key.');
  }
  return value;
}
