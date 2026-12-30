import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/auth_controller.dart';
import '../../core/auth/staff_profile.dart';
import '../../theme/app_theme.dart';
import '../operations/catalog_admin_screen.dart';
import '../operations/deliveries_screen.dart';
import '../operations/waste_screen.dart';
import 'order_detail_screen.dart';
import 'orders_providers.dart';
import 'staff_order.dart';

class OrdersScreen extends ConsumerStatefulWidget {
  const OrdersScreen({super.key, required this.profile});

  final StaffProfile profile;

  @override
  ConsumerState<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends ConsumerState<OrdersScreen> {
  String? _statusFilter;

  @override
  Widget build(BuildContext context) {
    final orders = ref.watch(ordersProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Triple R · Opérations', style: TextStyle(fontSize: 16)),
            Text(
              'Service & commandes',
              style: TextStyle(fontSize: 11, color: Colors.white70),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Catalogue',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const CatalogAdminScreen(),
              ),
            ),
            icon: const Icon(Icons.restaurant_menu_outlined),
          ),
          if (widget.profile.canReadWaste || widget.profile.canRecordWaste)
            IconButton(
              tooltip: 'Invendus et pertes',
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => WasteScreen(profile: widget.profile),
                ),
              ),
              icon: const Icon(Icons.inventory_2_outlined),
            ),
          if (widget.profile.canReadDeliveries)
            IconButton(
              tooltip: 'Livraisons',
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => DeliveriesScreen(profile: widget.profile),
                ),
              ),
              icon: const Icon(Icons.delivery_dining_outlined),
            ),
          IconButton(
            tooltip: 'Actualiser les commandes',
            onPressed: () => ref.invalidate(ordersProvider),
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: 'Se déconnecter',
            onPressed: () =>
                ref.read(authControllerProvider.notifier).signOut(),
            icon: const Icon(Icons.logout),
          ),
          const SizedBox(width: 6),
        ],
      ),
      body: orders.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.wine),
        ),
        error: (error, _) => _OrdersError(
          error: error,
          onRetry: () => ref.invalidate(ordersProvider),
        ),
        data: (allOrders) {
          final visibleOrders = _statusFilter == null
              ? allOrders
              : allOrders
                    .where((order) => order.orderStatus == _statusFilter)
                    .toList(growable: false);
          return RefreshIndicator(
            color: AppColors.wine,
            onRefresh: () async => ref.invalidate(ordersProvider),
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(18, 20, 18, 32),
              children: [
                _WelcomeHeader(name: widget.profile.fullName),
                const SizedBox(height: 18),
                _OrderMetrics(orders: allOrders),
                const SizedBox(height: 24),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Commandes récentes',
                        style: Theme.of(context).textTheme.titleLarge,
                      ),
                    ),
                    Text(
                      '${visibleOrders.length}',
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                _StatusFilters(
                  selectedStatus: _statusFilter,
                  onSelected: (status) =>
                      setState(() => _statusFilter = status),
                ),
                const SizedBox(height: 12),
                if (visibleOrders.isEmpty)
                  _EmptyOrders(isFiltered: _statusFilter != null)
                else
                  ...visibleOrders.map(
                    (order) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: _OrderCard(
                        order: order,
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => OrderDetailScreen(
                              orderId: order.id,
                              profile: widget.profile,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _WelcomeHeader extends StatelessWidget {
  const _WelcomeHeader({required this.name});

  final String name;

  @override
  Widget build(BuildContext context) {
    final firstName = name.trim().split(RegExp(r'\s+')).first;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.wine, AppColors.wineDark],
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppColors.peach,
              borderRadius: BorderRadius.circular(16),
            ),
            alignment: Alignment.center,
            child: const Text(
              '3R',
              style: TextStyle(
                color: AppColors.cocoa,
                fontSize: 18,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Bonjour $firstName',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Le service, en un regard.',
                  style: TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _OrderMetrics extends StatelessWidget {
  const _OrderMetrics({required this.orders});

  final List<StaffOrder> orders;

  @override
  Widget build(BuildContext context) {
    final waiting = orders
        .where((order) => order.orderStatus == 'PENDING')
        .length;
    final preparing = orders
        .where((order) => order.orderStatus == 'PREPARING')
        .length;
    final ready = orders.where((order) => order.orderStatus == 'READY').length;

    return LayoutBuilder(
      builder: (context, constraints) {
        final width = (constraints.maxWidth - 10) / 2;
        return Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            _MetricTile(
              width: width,
              label: 'À confirmer',
              value: waiting,
              icon: Icons.notifications_active_outlined,
              tint: const Color(0xFFFFF0D8),
            ),
            _MetricTile(
              width: width,
              label: 'En préparation',
              value: preparing,
              icon: Icons.outdoor_grill_outlined,
              tint: const Color(0xFFF6E7E8),
            ),
            _MetricTile(
              width: width,
              label: 'Prêtes',
              value: ready,
              icon: Icons.check_circle_outline,
              tint: const Color(0xFFE5F2E9),
            ),
            _MetricTile(
              width: width,
              label: 'Total du jour',
              value: orders.length,
              icon: Icons.receipt_long_outlined,
              tint: const Color(0xFFEDEAF7),
            ),
          ],
        );
      },
    );
  }
}

class _MetricTile extends StatelessWidget {
  const _MetricTile({
    required this.width,
    required this.label,
    required this.value,
    required this.icon,
    required this.tint,
  });

  final double width;
  final String label;
  final int value;
  final IconData icon;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: tint,
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(icon, color: AppColors.wine, size: 20),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$value',
                      style: const TextStyle(
                        color: AppColors.cocoa,
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    Text(
                      label,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusFilters extends StatelessWidget {
  const _StatusFilters({
    required this.selectedStatus,
    required this.onSelected,
  });

  final String? selectedStatus;
  final ValueChanged<String?> onSelected;

  static const _statuses = <String, String>{
    'PENDING': 'En attente',
    'CONFIRMED': 'Confirmées',
    'PREPARING': 'En préparation',
    'READY': 'Prêtes',
    'COMPLETED': 'Terminées',
    'CANCELLED': 'Annulées',
  };

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          _filter(context, null, 'Toutes'),
          for (final entry in _statuses.entries)
            _filter(context, entry.key, entry.value),
        ],
      ),
    );
  }

  Widget _filter(BuildContext context, String? status, String label) {
    return Padding(
      padding: const EdgeInsets.only(right: 7),
      child: ChoiceChip(
        label: Text(label),
        selected: selectedStatus == status,
        onSelected: (_) => onSelected(status),
        selectedColor: AppColors.wine,
        labelStyle: TextStyle(
          color: selectedStatus == status ? Colors.white : AppColors.cocoa,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
        side: BorderSide(
          color: selectedStatus == status ? AppColors.wine : AppColors.border,
        ),
        backgroundColor: Colors.white,
        showCheckmark: false,
      ),
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onTap});

  final StaffOrder order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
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
                      order.referenceCode,
                      style: const TextStyle(
                        color: AppColors.cocoa,
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                      ),
                    ),
                  ),
                  _StatusPill(status: order.orderStatus),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                order.customer.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 5),
              Row(
                children: [
                  Icon(
                    order.fulfillmentMode == 'DELIVERY'
                        ? Icons.delivery_dining_outlined
                        : Icons.storefront_outlined,
                    size: 16,
                    color: AppColors.muted,
                  ),
                  const SizedBox(width: 5),
                  Expanded(
                    child: Text(
                      '${order.fulfillmentLabel} · ${order.items.length} article${order.items.length == 1 ? '' : 's'}',
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  Text(
                    formatXof(order.totalXof),
                    style: const TextStyle(
                      color: AppColors.wine,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 11),
              Row(
                children: [
                  Text(
                    _formatDate(order.placedAt),
                    style: const TextStyle(
                      color: AppColors.muted,
                      fontSize: 11,
                    ),
                  ),
                  const Spacer(),
                  const Text(
                    'Ouvrir',
                    style: TextStyle(
                      color: AppColors.wine,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(width: 3),
                  const Icon(
                    Icons.arrow_forward,
                    color: AppColors.wine,
                    size: 15,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = switch (status) {
      'PENDING' => (const Color(0xFFFFF0D8), const Color(0xFF875516)),
      'CONFIRMED' => (const Color(0xFFE6EEF9), const Color(0xFF355D8A)),
      'PREPARING' => (const Color(0xFFF6E7E8), AppColors.wine),
      'READY' => (const Color(0xFFE5F2E9), AppColors.success),
      'COMPLETED' => (const Color(0xFFE8ECE9), const Color(0xFF4D6558)),
      'CANCELLED' => (const Color(0xFFF9E5E3), AppColors.danger),
      _ => (const Color(0xFFEDEAF7), AppColors.cocoa),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(30),
      ),
      child: Text(
        orderStatusLabel(status),
        style: TextStyle(
          color: foreground,
          fontSize: 10,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _EmptyOrders extends StatelessWidget {
  const _EmptyOrders({required this.isFiltered});

  final bool isFiltered;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 24),
      child: Column(
        children: [
          const Icon(
            Icons.receipt_long_outlined,
            color: AppColors.muted,
            size: 42,
          ),
          const SizedBox(height: 12),
          Text(
            isFiltered
                ? 'Aucune commande dans ce statut.'
                : 'Aucune commande pour le moment.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.cocoa,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 5),
          const Text(
            'Les nouvelles commandes apparaîtront ici.',
            textAlign: TextAlign.center,
            style: TextStyle(color: AppColors.muted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _OrdersError extends StatelessWidget {
  const _OrdersError({required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final message = error is ApiException
        ? (error as ApiException).message
        : 'Impossible de charger les commandes. Réessayez.';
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

String _formatDate(DateTime value) {
  String pad(int part) => part.toString().padLeft(2, '0');
  final date = value.toLocal();
  return '${pad(date.day)}/${pad(date.month)} · ${pad(date.hour)}:${pad(date.minute)}';
}
