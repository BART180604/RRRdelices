class CatalogCategory {
  const CatalogCategory({
    required this.id,
    required this.name,
    required this.slug,
  });
  factory CatalogCategory.fromJson(Map<String, Object?> json) =>
      CatalogCategory(
        id: _s(json, 'id'),
        name: _s(json, 'name'),
        slug: _s(json, 'slug'),
      );
  final String id;
  final String name;
  final String slug;
}

class CatalogProduct {
  const CatalogProduct({
    required this.id,
    required this.name,
    required this.slug,
    required this.basePriceXof,
    required this.isAvailable,
    this.description,
    this.imageUrl,
  });

  factory CatalogProduct.fromJson(Map<String, Object?> json) {
    final images = json['images'];
    String? imageUrl;
    if (images is List && images.isNotEmpty) {
      final first = images.first;
      if (first is Map) imageUrl = first['url'] as String?;
    }
    imageUrl ??= json['imageUrl'] as String?;
    return CatalogProduct(
      id: _s(json, 'id'),
      name: _s(json, 'name'),
      slug: _s(json, 'slug'),
      basePriceXof: _s(json, 'basePriceXof'),
      isAvailable: json['isAvailable'] == true,
      description: json['description'] as String?,
      imageUrl: imageUrl,
    );
  }

  final String id;
  final String name;
  final String slug;
  final String basePriceXof;
  final bool isAvailable;
  final String? description;
  final String? imageUrl;
}

class CatalogProductDetail {
  const CatalogProductDetail({
    required this.id,
    required this.name,
    required this.slug,
    required this.basePriceXof,
    required this.isAvailable,
    required this.optionGroups,
    this.description,
    this.imageUrl,
  });

  factory CatalogProductDetail.fromJson(Map<String, Object?> json) {
    final groups = (json['optionGroups'] as List? ?? const [])
        .whereType<Map>()
        .map(
          (g) => CatalogOptionGroup.fromJson(
            g.map((k, v) => MapEntry(k.toString(), v)),
          ),
        )
        .toList();
    final images = json['images'];
    String? imageUrl;
    if (images is List && images.isNotEmpty) {
      final first = images.first;
      if (first is Map) imageUrl = first['url'] as String?;
    }
    imageUrl ??= json['imageUrl'] as String?;
    return CatalogProductDetail(
      id: _s(json, 'id'),
      name: _s(json, 'name'),
      slug: _s(json, 'slug'),
      basePriceXof: _s(json, 'basePriceXof'),
      isAvailable: json['isAvailable'] == true,
      description: json['description'] as String?,
      imageUrl: imageUrl,
      optionGroups: groups,
    );
  }

  final String id;
  final String name;
  final String slug;
  final String basePriceXof;
  final bool isAvailable;
  final String? description;
  final String? imageUrl;
  final List<CatalogOptionGroup> optionGroups;
}

class CatalogOptionGroup {
  const CatalogOptionGroup({
    required this.id,
    required this.name,
    required this.minSelect,
    required this.maxSelect,
    required this.isRequired,
    required this.options,
  });

  factory CatalogOptionGroup.fromJson(Map<String, Object?> json) =>
      CatalogOptionGroup(
        id: _s(json, 'id'),
        name: _s(json, 'name'),
        minSelect: (json['minSelect'] as num?)?.toInt() ?? 0,
        maxSelect: (json['maxSelect'] as num?)?.toInt() ?? 1,
        isRequired: json['isRequired'] == true,
        options: (json['options'] as List? ?? const [])
            .whereType<Map>()
            .map(
              (o) => CatalogOption.fromJson(
                o.map((k, v) => MapEntry(k.toString(), v)),
              ),
            )
            .toList(),
      );

  final String id;
  final String name;
  final int minSelect;
  final int maxSelect;
  final bool isRequired;
  final List<CatalogOption> options;
}

class CatalogOption {
  const CatalogOption({
    required this.id,
    required this.name,
    required this.priceDeltaXof,
    required this.isAvailable,
  });

  factory CatalogOption.fromJson(Map<String, Object?> json) => CatalogOption(
    id: _s(json, 'id'),
    name: _s(json, 'name'),
    priceDeltaXof: _s(json, 'priceDeltaXof'),
    isAvailable: json['isAvailable'] == true,
  );

  final String id;
  final String name;
  final String priceDeltaXof;
  final bool isAvailable;
}

class DeliveryZone {
  const DeliveryZone({
    required this.code,
    required this.label,
    required this.deliveryFeeXof,
  });

  factory DeliveryZone.fromJson(Map<String, Object?> json) => DeliveryZone(
    code: _s(json, 'code'),
    label: _s(json, 'label'),
    deliveryFeeXof: _s(json, 'deliveryFeeXof'),
  );

  final String code;
  final String label;
  final String deliveryFeeXof;
}

class CustomerOrderSummary {
  const CustomerOrderSummary({
    required this.id,
    required this.referenceCode,
    required this.orderStatus,
    required this.paymentStatus,
    required this.totalXof,
    required this.placedAt,
    required this.fulfillmentMode,
  });

  factory CustomerOrderSummary.fromJson(Map<String, Object?> json) =>
      CustomerOrderSummary(
        id: _s(json, 'id'),
        referenceCode: _s(json, 'referenceCode'),
        orderStatus: _s(json, 'orderStatus'),
        paymentStatus: _s(json, 'paymentStatus'),
        totalXof: _s(json, 'totalXof'),
        placedAt: DateTime.parse(_s(json, 'placedAt')),
        fulfillmentMode: _s(json, 'fulfillmentMode'),
      );

  final String id;
  final String referenceCode;
  final String orderStatus;
  final String paymentStatus;
  final String totalXof;
  final DateTime placedAt;
  final String fulfillmentMode;
}

String _s(Map<String, Object?> json, String key) {
  final v = json[key];
  if (v is String) return v;
  if (v is num) return v.toString();
  throw FormatException('Champ invalide: $key');
}
