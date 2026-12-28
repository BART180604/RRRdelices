import 'package:flutter_test/flutter_test.dart';
import 'package:triple_r_staff/core/auth/staff_profile.dart';
import 'package:triple_r_staff/features/orders/staff_order.dart';

void main() {
  const allPermissions = StaffProfile(
    id: 'staff-id',
    email: 'staff@example.test',
    fullName: 'Staff',
    permissions: {'orders:read', 'orders:status:update', 'orders:cancel'},
  );
  const statusOnly = StaffProfile(
    id: 'staff-id',
    email: 'staff@example.test',
    fullName: 'Staff',
    permissions: {'orders:read', 'orders:status:update'},
  );
  const cancelOnly = StaffProfile(
    id: 'staff-id',
    email: 'staff@example.test',
    fullName: 'Staff',
    permissions: {'orders:read', 'orders:cancel'},
  );

  StaffOrder orderWithStatus(String status) => StaffOrder(
    id: 'order-id',
    referenceCode: 'RR-123',
    orderStatus: status,
    paymentStatus: 'UNPAID',
    fulfillmentMode: 'PICKUP',
    subtotalXof: '2500',
    deliveryFeeXof: '0',
    totalXof: '2500',
    placedAt: DateTime.utc(2026),
    customer: const StaffOrderCustomer(name: 'Client', phone: '97000000'),
    items: const [],
    statusHistory: const [],
  );

  test('offers only backend-supported state transitions', () {
    expect(orderWithStatus('PENDING').availableTransitions(allPermissions), [
      'CONFIRMED',
      'CANCELLED',
    ]);
    expect(orderWithStatus('PREPARING').availableTransitions(allPermissions), [
      'READY',
    ]);
    expect(orderWithStatus('READY').availableTransitions(allPermissions), [
      'COMPLETED',
    ]);
    expect(
      orderWithStatus('COMPLETED').availableTransitions(allPermissions),
      isEmpty,
    );
  });

  test('filters transitions by staff permission', () {
    expect(orderWithStatus('PENDING').availableTransitions(statusOnly), [
      'CONFIRMED',
    ]);
    expect(orderWithStatus('PENDING').availableTransitions(cancelOnly), [
      'CANCELLED',
    ]);
  });
}
