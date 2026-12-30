import '../../core/api/api_client.dart';
import '../../core/api/idempotency_key.dart';
import 'catalog_models.dart';

class CustomerRepository {
  const CustomerRepository(this._api);

  final ApiClient _api;

  Future<List<CatalogCategory>> fetchCategories() async {
    final list = await _api.getList(
      '/catalog/categories',
      authenticated: false,
    );
    return list
        .whereType<Map>()
        .map((e) => CatalogCategory.fromJson(_map(e)))
        .toList();
  }

  Future<List<CatalogProduct>> fetchProducts({String? category}) async {
    final path = category == null
        ? '/catalog/products'
        : '/catalog/products?category=${Uri.encodeQueryComponent(category)}';
    final list = await _api.getList(path, authenticated: false);
    return list
        .whereType<Map>()
        .map((e) => CatalogProduct.fromJson(_map(e)))
        .toList();
  }

  Future<CatalogProductDetail> fetchProductDetail(String slug) async {
    final map = await _api.getMap(
      '/catalog/products/${Uri.encodeComponent(slug)}',
      authenticated: false,
    );
    return CatalogProductDetail.fromJson(map);
  }

  Future<List<DeliveryZone>> fetchDeliveryZones() async {
    final list = await _api.getList('/delivery-zones', authenticated: false);
    return list
        .whereType<Map>()
        .map((e) => DeliveryZone.fromJson(_map(e)))
        .toList();
  }

  Future<List<CustomerOrderSummary>> fetchMyOrders() async {
    final list = await _api.getList('/me/orders');
    return list
        .whereType<Map>()
        .map((e) => CustomerOrderSummary.fromJson(_map(e)))
        .toList();
  }

  Future<Map<String, Object?>> fetchMyOrder(String id) async {
    return _api.getMap('/me/orders/${Uri.encodeComponent(id)}');
  }

  Future<Map<String, Object?>> createOrder({
    required String fulfillmentMode,
    required String name,
    required String phone,
    String? email,
    required List<Map<String, Object?>> items,
    String? notes,
    String? addressLine,
    String? zone,
    String? instructions,
  }) async {
    final body = <String, Object?>{
      'fulfillmentMode': fulfillmentMode,
      'customer': {
        'name': name,
        'phone': phone,
        if (email != null && email.isNotEmpty) 'email': email,
      },
      'items': items,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
      if (fulfillmentMode == 'DELIVERY')
        'delivery': {
          'addressLine': addressLine ?? '',
          'zone': zone ?? '',
          if (instructions != null && instructions.isNotEmpty)
            'instructions': instructions,
        },
    };
    return _api.postMap(
      '/orders',
      body: body,
      headers: {
        'X-Idempotency-Key': newIdempotencyKey(),
        'X-Client-Type': 'mobile',
      },
      authenticated: true,
    );
  }
}

Map<String, Object?> _map(Object? value) {
  if (value is Map<String, Object?>) return value;
  if (value is Map) return value.map((k, v) => MapEntry(k.toString(), v));
  throw const FormatException('Réponse invalide.');
}
