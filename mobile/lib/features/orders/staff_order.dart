import '../../core/auth/staff_profile.dart';

class StaffOrder {
  const StaffOrder({
    required this.id,
    required this.referenceCode,
    required this.orderStatus,
    required this.paymentStatus,
    required this.fulfillmentMode,
    required this.subtotalXof,
    required this.deliveryFeeXof,
    required this.totalXof,
    required this.placedAt,
    required this.customer,
    required this.items,
    required this.statusHistory,
    this.notes,
    this.pickupInstructions,
    this.delivery,
  });

  factory StaffOrder.fromJson(Map<String, Object?> json) {
    final itemsValue = json['items'];
    final historyValue = json['statusHistory'];
    if (itemsValue is! List || historyValue is! List) {
      throw const FormatException('Les détails de la commande sont invalides.');
    }

    final deliveryValue = json['delivery'];
    return StaffOrder(
      id: _string(json, 'id'),
      referenceCode: _string(json, 'referenceCode'),
      orderStatus: _string(json, 'orderStatus'),
      paymentStatus: _string(json, 'paymentStatus'),
      fulfillmentMode: _string(json, 'fulfillmentMode'),
      subtotalXof: _money(json, 'subtotalXof'),
      deliveryFeeXof: _money(json, 'deliveryFeeXof'),
      totalXof: _money(json, 'totalXof'),
      placedAt: DateTime.parse(_string(json, 'placedAt')),
      customer: StaffOrderCustomer.fromJson(_object(json['customer'])),
      items: itemsValue
          .map((item) => StaffOrderItem.fromJson(_object(item)))
          .toList(growable: false),
      statusHistory: historyValue
          .map((entry) => OrderStatusHistory.fromJson(_object(entry)))
          .toList(growable: false),
      notes: _optionalString(json['notes']),
      pickupInstructions: _optionalString(json['pickupInstructions']),
      delivery: deliveryValue == null
          ? null
          : StaffOrderDelivery.fromJson(_object(deliveryValue)),
    );
  }

  final String id;
  final String referenceCode;
  final String orderStatus;
  final String paymentStatus;
  final String fulfillmentMode;
  final String subtotalXof;
  final String deliveryFeeXof;
  final String totalXof;
  final DateTime placedAt;
  final StaffOrderCustomer customer;
  final List<StaffOrderItem> items;
  final List<OrderStatusHistory> statusHistory;
  final String? notes;
  final String? pickupInstructions;
  final StaffOrderDelivery? delivery;

  String get fulfillmentLabel =>
      fulfillmentMode == 'DELIVERY' ? 'Livraison' : 'À emporter';

  static const _transitions = <String, List<String>>{
    'PENDING': ['CONFIRMED', 'CANCELLED'],
    'CONFIRMED': ['PREPARING', 'CANCELLED'],
    'PREPARING': ['READY'],
    'READY': ['COMPLETED'],
    'COMPLETED': [],
    'CANCELLED': [],
  };

  List<String> availableTransitions(StaffProfile profile) {
    return (_transitions[orderStatus] ?? const <String>[])
        .where(
          (status) => status == 'CANCELLED'
              ? profile.canCancelOrders
              : profile.canUpdateOrderStatus,
        )
        .toList(growable: false);
  }
}

class StaffOrderCustomer {
  const StaffOrderCustomer({
    required this.name,
    required this.phone,
    this.email,
  });

  factory StaffOrderCustomer.fromJson(Map<String, Object?> json) {
    return StaffOrderCustomer(
      name: _string(json, 'name'),
      phone: _string(json, 'phone'),
      email: _optionalString(json['email']),
    );
  }

  final String name;
  final String phone;
  final String? email;
}

class StaffOrderItem {
  const StaffOrderItem({
    required this.productName,
    required this.quantity,
    required this.unitPriceXof,
    required this.lineTotalXof,
    required this.options,
    this.imageUrl,
    this.notes,
  });

  factory StaffOrderItem.fromJson(Map<String, Object?> json) {
    final optionsValue = json['options'];
    final quantity = json['quantity'];
    if (optionsValue is! List || quantity is! int) {
      throw const FormatException('Un article de la commande est invalide.');
    }
    return StaffOrderItem(
      productName: _string(json, 'productNameSnapshot'),
      quantity: quantity,
      unitPriceXof: _money(json, 'unitPriceXof'),
      lineTotalXof: _money(json, 'lineTotalXof'),
      options: optionsValue
          .map((option) => StaffOrderOption.fromJson(_object(option)))
          .toList(growable: false),
      imageUrl: _optionalString(json['productImageUrl']),
      notes: _optionalString(json['notes']),
    );
  }

  final String productName;
  final int quantity;
  final String unitPriceXof;
  final String lineTotalXof;
  final List<StaffOrderOption> options;
  final String? imageUrl;
  final String? notes;
}

class StaffOrderOption {
  const StaffOrderOption({
    required this.groupName,
    required this.name,
    required this.priceDeltaXof,
  });

  factory StaffOrderOption.fromJson(Map<String, Object?> json) {
    return StaffOrderOption(
      groupName: _string(json, 'optionGroupNameSnapshot'),
      name: _string(json, 'optionNameSnapshot'),
      priceDeltaXof: _money(json, 'priceDeltaXof'),
    );
  }

  final String groupName;
  final String name;
  final String priceDeltaXof;
}

class StaffOrderDelivery {
  const StaffOrderDelivery({
    required this.id,
    required this.status,
    required this.addressLine,
    this.zone,
    this.instructions,
    this.assignedToStaffUserId,
    this.dispatchedAt,
    this.deliveredAt,
  });

  factory StaffOrderDelivery.fromJson(Map<String, Object?> json) {
    return StaffOrderDelivery(
      id: _string(json, 'id'),
      status: _string(json, 'status'),
      addressLine: _string(json, 'addressLine'),
      zone: _optionalString(json['zone']),
      instructions: _optionalString(json['instructions']),
      assignedToStaffUserId: _optionalString(json['assignedToStaffUserId']),
      dispatchedAt: _optionalDate(json['dispatchedAt']),
      deliveredAt: _optionalDate(json['deliveredAt']),
    );
  }

  final String id;
  final String status;
  final String addressLine;
  final String? zone;
  final String? instructions;
  final String? assignedToStaffUserId;
  final DateTime? dispatchedAt;
  final DateTime? deliveredAt;
}

class OrderStatusHistory {
  const OrderStatusHistory({
    required this.toStatus,
    required this.createdAt,
    this.reason,
    this.fromStatus,
  });

  factory OrderStatusHistory.fromJson(Map<String, Object?> json) {
    return OrderStatusHistory(
      toStatus: _string(json, 'toStatus'),
      createdAt: DateTime.parse(_string(json, 'createdAt')),
      fromStatus: _optionalString(json['fromStatus']),
      reason: _optionalString(json['reason']),
    );
  }

  final String toStatus;
  final DateTime createdAt;
  final String? fromStatus;
  final String? reason;
}

String formatXof(String value) {
  if (!RegExp(r'^\d+$').hasMatch(value)) {
    throw const FormatException('Le montant XOF doit être un entier positif.');
  }
  final digits = BigInt.parse(value).toString();
  final grouped = StringBuffer();
  for (var index = 0; index < digits.length; index++) {
    grouped.write(digits[index]);
    final remaining = digits.length - index - 1;
    if (remaining > 0 && remaining % 3 == 0) grouped.write(' ');
  }
  return '${grouped.toString()} XOF';
}

String orderStatusLabel(String status) {
  return switch (status) {
    'PENDING' => 'En attente',
    'CONFIRMED' => 'Confirmée',
    'PREPARING' => 'En préparation',
    'READY' => 'Prête',
    'COMPLETED' => 'Terminée',
    'CANCELLED' => 'Annulée',
    _ => status,
  };
}

String paymentStatusLabel(String status) {
  return switch (status) {
    'PAID' => 'Payée',
    'PARTIALLY_PAID' => 'Partiellement payée',
    'UNPAID' || 'PENDING' => 'À régler',
    'REFUNDED' => 'Remboursée',
    'PARTIALLY_REFUNDED' => 'Partiellement remboursée',
    'VOID' => 'Annulée',
    _ => status,
  };
}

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
    throw FormatException('Champ de commande invalide : $key.');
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
