import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_controller.dart';
import 'orders_repository.dart';
import 'staff_order.dart';

final ordersRepositoryProvider = Provider<OrdersRepository>((ref) {
  return OrdersRepository(ref.watch(apiClientProvider));
});

final ordersProvider = FutureProvider.autoDispose<List<StaffOrder>>((ref) {
  return ref.watch(ordersRepositoryProvider).fetchOrders();
});

final orderDetailProvider = FutureProvider.autoDispose
    .family<StaffOrder, String>((ref, id) {
      return ref.watch(ordersRepositoryProvider).fetchOrder(id);
    });
