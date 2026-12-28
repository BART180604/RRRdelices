import '../../core/api/api_client.dart';
import 'staff_order.dart';

class OrdersRepository {
  const OrdersRepository(this._apiClient);

  final ApiClient _apiClient;

  Future<List<StaffOrder>> fetchOrders() async {
    final values = await _apiClient.getList('/admin/orders');
    return values
        .map((value) => StaffOrder.fromJson(_object(value)))
        .toList(growable: false);
  }

  Future<StaffOrder> fetchOrder(String id) async {
    final value = await _apiClient.getMap('/admin/orders/$id');
    return StaffOrder.fromJson(value);
  }

  Future<void> changeStatus({
    required String orderId,
    required String status,
    String? reason,
  }) async {
    if (status == 'CANCELLED') {
      await _apiClient.postMap(
        '/admin/orders/$orderId/cancel',
        body: {'reason': reason ?? ''},
      );
      return;
    }
    await _apiClient.postMap(
      '/admin/orders/$orderId/status',
      body: {'toStatus': status},
    );
  }
}

Map<String, Object?> _object(Object? value) {
  if (value is Map<String, Object?>) return value;
  if (value is Map) {
    return value.map((key, item) => MapEntry(key.toString(), item));
  }
  throw const FormatException('Le serveur a renvoyé une commande invalide.');
}
