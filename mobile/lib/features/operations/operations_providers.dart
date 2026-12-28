import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth/auth_controller.dart';
import 'operations_repository.dart';

final operationsRepositoryProvider = Provider<OperationsRepository>((ref) {
  return OperationsRepository(ref.watch(apiClientProvider));
});

final orderPaymentsProvider = FutureProvider.autoDispose
    .family<OrderPayments, String>((ref, orderId) {
      return ref.watch(operationsRepositoryProvider).fetchPayments(orderId);
    });

final deliveriesProvider = FutureProvider.autoDispose<List<StaffDelivery>>((
  ref,
) {
  return ref.watch(operationsRepositoryProvider).fetchDeliveries();
});

final wasteRecordsProvider = FutureProvider.autoDispose<List<WasteRecord>>((
  ref,
) {
  return ref.watch(operationsRepositoryProvider).fetchWasteRecords();
});
