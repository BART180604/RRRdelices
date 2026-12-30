enum SessionKind { staff, customer }

class CustomerProfile {
  const CustomerProfile({
    required this.id,
    required this.email,
    required this.fullName,
    this.phone,
    required this.loyalty,
  });

  factory CustomerProfile.fromJson(Map<String, Object?> json) {
    final loyalty = json['loyalty'];
    final loyaltyMap = loyalty is Map
        ? loyalty.map((k, v) => MapEntry(k.toString(), v))
        : const <String, Object?>{};
    return CustomerProfile(
      id: _requiredString(json, 'id'),
      email: _requiredString(json, 'email'),
      fullName: _requiredString(json, 'fullName'),
      phone: _optionalString(json['phone']),
      loyalty: CustomerLoyalty.fromJson(loyaltyMap),
    );
  }

  final String id;
  final String email;
  final String fullName;
  final String? phone;
  final CustomerLoyalty loyalty;
}

class CustomerLoyalty {
  const CustomerLoyalty({
    required this.pointsBalance,
    required this.lifetimeEarned,
    required this.lifetimeRedeemed,
  });

  factory CustomerLoyalty.fromJson(Map<String, Object?> json) {
    int readInt(String key) {
      final v = json[key];
      if (v is int) return v;
      if (v is num) return v.toInt();
      return 0;
    }

    return CustomerLoyalty(
      pointsBalance: readInt('pointsBalance'),
      lifetimeEarned: readInt('lifetimeEarned'),
      lifetimeRedeemed: readInt('lifetimeRedeemed'),
    );
  }

  final int pointsBalance;
  final int lifetimeEarned;
  final int lifetimeRedeemed;
}

class AppSession {
  const AppSession.staff(this.staffProfile)
    : customerProfile = null,
      kind = SessionKind.staff;
  const AppSession.customer(this.customerProfile)
    : staffProfile = null,
      kind = SessionKind.customer;

  final SessionKind kind;
  final dynamic staffProfile;
  final CustomerProfile? customerProfile;

  bool get isStaff => kind == SessionKind.staff;
  bool get isCustomer => kind == SessionKind.customer;
}

String _requiredString(Map<String, Object?> json, String key) {
  final value = json[key];
  if (value is! String || value.trim().isEmpty) {
    throw FormatException('Champ de profil invalide : $key.');
  }
  return value;
}

String? _optionalString(Object? value) {
  if (value == null) return null;
  if (value is String) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }
  return null;
}
