import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/staff_profile.dart';
import '../../theme/app_theme.dart';
import '../orders/order_detail_screen.dart';
import '../orders/orders_providers.dart';
import '../orders/staff_order.dart';
import 'operations_providers.dart';
import 'operations_repository.dart';

class DeliveriesScreen extends ConsumerWidget {
  const DeliveriesScreen({super.key, required this.profile});

  final StaffProfile profile;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final deliveries = ref.watch(deliveriesProvider);
    final orders = ref.watch(ordersProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Livraisons'),
        actions: [
          IconButton(
            tooltip: 'Actualiser',
            onPressed: () {
              ref.invalidate(deliveriesProvider);
              ref.invalidate(ordersProvider);
            },
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: deliveries.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.wine),
        ),
        error: (error, _) => _ErrorView(
          message: _errorMessage(error),
          onRetry: () => ref.invalidate(deliveriesProvider),
        ),
        data: (items) {
          final orderList = orders.valueOrNull ?? const <StaffOrder>[];
          final ordersById = {for (final order in orderList) order.id: order};
          final sorted = [...items]
            ..sort((left, right) {
              final leftActive = _isActive(left.status);
              final rightActive = _isActive(right.status);
              if (leftActive != rightActive) return leftActive ? -1 : 1;
              return right.createdAt.compareTo(left.createdAt);
            });
          return RefreshIndicator(
            color: AppColors.wine,
            onRefresh: () async {
              ref.invalidate(deliveriesProvider);
              ref.invalidate(ordersProvider);
            },
            child: sorted.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: const [
                      SizedBox(height: 140),
                      Icon(
                        Icons.delivery_dining_outlined,
                        color: AppColors.muted,
                        size: 44,
                      ),
                      SizedBox(height: 12),
                      Center(
                        child: Text(
                          'Aucune livraison enregistrée.',
                          style: TextStyle(color: AppColors.muted),
                        ),
                      ),
                    ],
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(16),
                    itemCount: sorted.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      final delivery = sorted[index];
                      final order = ordersById[delivery.orderId];
                      return _DeliveryCard(
                        delivery: delivery,
                        order: order,
                        onTap: order == null
                            ? null
                            : () => Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => OrderDetailScreen(
                                    orderId: order.id,
                                    profile: profile,
                                  ),
                                ),
                              ),
                      );
                    },
                  ),
          );
        },
      ),
    );
  }
}

class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({
    required this.delivery,
    required this.order,
    required this.onTap,
  });

  final StaffDelivery delivery;
  final StaffOrder? order;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = switch (delivery.status) {
      'DELIVERED' => AppColors.success,
      'FAILED' || 'CANCELLED' => AppColors.danger,
      'IN_TRANSIT' => AppColors.copper,
      _ => AppColors.wine,
    };
    return Card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      order?.referenceCode ?? 'Commande liée',
                      style: const TextStyle(
                        color: AppColors.cocoa,
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: color.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: Text(
                      deliveryStatusLabel(delivery.status),
                      style: TextStyle(
                        color: color,
                        fontWeight: FontWeight.w800,
                        fontSize: 11,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              if (order != null)
                Text(
                  '${order!.customer.name} · ${order!.customer.phone}',
                  style: const TextStyle(
                    color: AppColors.cocoa,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              const SizedBox(height: 6),
              Text(
                delivery.addressLine,
                style: const TextStyle(color: AppColors.muted),
              ),
              if (delivery.zone != null) ...[
                const SizedBox(height: 4),
                Text(
                  delivery.zone!,
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ],
              if (delivery.assignedToStaffUserId != null) ...[
                const SizedBox(height: 7),
                Text(
                  'Affectée · ${delivery.assignedToStaffUserId}',
                  style: const TextStyle(color: AppColors.muted, fontSize: 11),
                ),
              ],
              if (onTap != null)
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton.icon(
                    onPressed: onTap,
                    icon: const Icon(Icons.open_in_new, size: 16),
                    label: const Text('Ouvrir la commande'),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  const _ErrorView({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.cloud_off_outlined,
              color: AppColors.danger,
              size: 40,
            ),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            OutlinedButton.icon(
              onPressed: onRetry,
              icon: const Icon(Icons.refresh),
              label: const Text('Réessayer'),
            ),
          ],
        ),
      ),
    );
  }
}

bool _isActive(String status) =>
    status != 'DELIVERED' && status != 'FAILED' && status != 'CANCELLED';

String _errorMessage(Object error) => switch (error) {
  ApiException value => value.message,
  FormatException value => value.message,
  _ => 'Impossible de charger les livraisons.',
};
