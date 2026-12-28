class StaffProfile {
  const StaffProfile({
    required this.id,
    required this.email,
    required this.fullName,
    required this.permissions,
  });

  factory StaffProfile.fromJson(Map<String, Object?> json) {
    final permissionsValue = json['permissions'];
    if (permissionsValue is! List ||
        permissionsValue.any((permission) => permission is! String)) {
      throw const FormatException('Le serveur a renvoyé un profil invalide.');
    }

    return StaffProfile(
      id: _requiredString(json, 'id'),
      email: _requiredString(json, 'email'),
      fullName: _requiredString(json, 'fullName'),
      permissions: permissionsValue.cast<String>().toSet(),
    );
  }

  final String id;
  final String email;
  final String fullName;
  final Set<String> permissions;

  bool get canReadOrders => permissions.contains('orders:read');
  bool get canUpdateOrderStatus => permissions.contains('orders:status:update');
  bool get canCancelOrders => permissions.contains('orders:cancel');
  bool get canReadPayments => permissions.contains('payments:read');
  bool get canRecordPayments => permissions.contains('payments:create');
  bool get canRefundPayments => permissions.contains('payments:refund');
  bool get canReadDeliveries => permissions.contains('deliveries:read');
  bool get canUpdateDeliveries => permissions.contains('deliveries:update');
  bool get canReadWaste => permissions.contains('waste:read');
  bool get canRecordWaste => permissions.contains('waste:write');
}

String _requiredString(Map<String, Object?> json, String key) {
  final value = json[key];
  if (value is! String || value.trim().isEmpty) {
    throw FormatException('Champ de profil invalide : $key.');
  }
  return value;
}
