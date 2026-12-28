import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/staff_profile.dart';
import '../../theme/app_theme.dart';
import '../operations/operations_providers.dart';
import '../operations/operations_repository.dart';
import '../operations/payments_section.dart';
import 'orders_providers.dart';
import 'staff_order.dart';

class OrderDetailScreen extends ConsumerStatefulWidget {
  const OrderDetailScreen({
    super.key,
    required this.orderId,
    required this.profile,
  });

  final String orderId;
  final StaffProfile profile;

  @override
  ConsumerState<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends ConsumerState<OrderDetailScreen> {
  bool _updatingStatus = false;

  @override
  Widget build(BuildContext context) {
    final order = ref.watch(orderDetailProvider(widget.orderId));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Détail de commande'),
        actions: [
          if (order.valueOrNull case final value?)
            if (value.availableTransitions(widget.profile).isNotEmpty)
              IconButton(
                tooltip: 'Mettre à jour le statut',
                onPressed: _updatingStatus ? null : () => _chooseStatus(value),
                icon: _updatingStatus
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(Icons.edit_note),
              ),
        ],
      ),
      body: order.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.wine),
        ),
        error: (error, _) => _DetailError(
          error: error,
          onRetry: () => ref.invalidate(orderDetailProvider(widget.orderId)),
        ),
        data: (value) => RefreshIndicator(
          color: AppColors.wine,
          onRefresh: () async =>
              ref.invalidate(orderDetailProvider(widget.orderId)),
          child: ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 36),
            children: [
              _OrderHeader(order: value),
              const SizedBox(height: 14),
              _CustomerSection(customer: value.customer),
              if (widget.profile.canReadPayments ||
                  widget.profile.canRecordPayments) ...[
                const SizedBox(height: 14),
                PaymentsSection(
                  orderId: value.id,
                  orderTotalXof: value.totalXof,
                  profile: widget.profile,
                ),
              ],
              const SizedBox(height: 14),
              _ItemsSection(items: value.items),
              if (value.notes != null && value.notes!.isNotEmpty) ...[
                const SizedBox(height: 14),
                _InformationCard(
                  title: 'Note pour le restaurant',
                  icon: Icons.notes_outlined,
                  child: Text(value.notes!),
                ),
              ],
              if (value.fulfillmentMode == 'PICKUP' &&
                  value.pickupInstructions != null &&
                  value.pickupInstructions!.isNotEmpty) ...[
                const SizedBox(height: 14),
                _InformationCard(
                  title: 'Instructions de retrait',
                  icon: Icons.storefront_outlined,
                  child: Text(value.pickupInstructions!),
                ),
              ],
              if (value.delivery != null &&
                  (widget.profile.canReadDeliveries ||
                      widget.profile.canUpdateDeliveries)) ...[
                const SizedBox(height: 14),
                _DeliverySection(
                  orderId: value.id,
                  delivery: value.delivery!,
                  profile: widget.profile,
                ),
              ],
              const SizedBox(height: 14),
              _StatusHistorySection(history: value.statusHistory),
              if (value.availableTransitions(widget.profile).isNotEmpty) ...[
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: _updatingStatus
                      ? null
                      : () => _chooseStatus(value),
                  icon: const Icon(Icons.sync_alt),
                  label: Text(
                    _updatingStatus
                        ? 'Mise à jour…'
                        : 'Mettre à jour la commande',
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _chooseStatus(StaffOrder order) async {
    final nextStatus = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 4, 8, 10),
                child: Text(
                  'Nouvel état · ${order.referenceCode}',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ),
              for (final status in order.availableTransitions(widget.profile))
                ListTile(
                  leading: Icon(
                    status == 'CANCELLED'
                        ? Icons.cancel_outlined
                        : Icons.arrow_circle_right_outlined,
                    color: status == 'CANCELLED'
                        ? AppColors.danger
                        : AppColors.wine,
                  ),
                  title: Text(orderStatusLabel(status)),
                  onTap: () => Navigator.of(context).pop(status),
                ),
            ],
          ),
        ),
      ),
    );
    if (nextStatus == null || !mounted) return;

    final reason = nextStatus == 'CANCELLED'
        ? await _askCancellationReason()
        : null;
    if (nextStatus == 'CANCELLED' && reason == null) return;
    await _updateStatus(nextStatus, reason: reason);
  }

  Future<String?> _askCancellationReason() async {
    final controller = TextEditingController();
    String? validationMessage;
    final reason = await showDialog<String>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Annuler la commande ?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Indiquez le motif. Cette action est historisée.'),
              const SizedBox(height: 14),
              TextField(
                controller: controller,
                autofocus: true,
                maxLength: 500,
                decoration: InputDecoration(
                  labelText: 'Motif obligatoire',
                  errorText: validationMessage,
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Retour'),
            ),
            FilledButton(
              onPressed: () {
                final value = controller.text.trim();
                if (value.length < 2) {
                  setDialogState(
                    () => validationMessage = 'Saisissez un motif.',
                  );
                  return;
                }
                Navigator.of(context).pop(value);
              },
              child: const Text('Confirmer l’annulation'),
            ),
          ],
        ),
      ),
    );
    controller.dispose();
    return reason;
  }

  Future<void> _updateStatus(String status, {String? reason}) async {
    setState(() => _updatingStatus = true);
    try {
      await ref
          .read(ordersRepositoryProvider)
          .changeStatus(
            orderId: widget.orderId,
            status: status,
            reason: reason,
          );
      ref.invalidate(ordersProvider);
      ref.invalidate(orderDetailProvider(widget.orderId));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Commande ${orderStatusLabel(status).toLowerCase()}.',
            ),
          ),
        );
      }
    } on ApiException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(error.message),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    } on FormatException catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(error.message),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _updatingStatus = false);
    }
  }
}

class _OrderHeader extends StatelessWidget {
  const _OrderHeader({required this.order});

  final StaffOrder order;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.wineDark,
        borderRadius: BorderRadius.circular(22),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  order.referenceCode,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              _StatusLabel(status: order.orderStatus),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              const Icon(
                Icons.payments_outlined,
                color: AppColors.peach,
                size: 18,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Total · ${paymentStatusLabel(order.paymentStatus)}',
                  style: const TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ),
              Text(
                formatXof(order.totalXof),
                style: const TextStyle(
                  color: AppColors.peach,
                  fontSize: 18,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
          const SizedBox(height: 9),
          Text(
            '${order.fulfillmentLabel} · ${_formatDate(order.placedAt)}',
            style: const TextStyle(color: Colors.white70, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _CustomerSection extends StatelessWidget {
  const _CustomerSection({required this.customer});

  final StaffOrderCustomer customer;

  @override
  Widget build(BuildContext context) {
    return _InformationCard(
      title: 'Client',
      icon: Icons.person_outline,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            customer.name,
            style: const TextStyle(
              color: AppColors.cocoa,
              fontSize: 16,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 7),
          SelectableText(customer.phone),
          if (customer.email != null) ...[
            const SizedBox(height: 4),
            SelectableText(customer.email!),
          ],
        ],
      ),
    );
  }
}

class _ItemsSection extends StatelessWidget {
  const _ItemsSection({required this.items});

  final List<StaffOrderItem> items;

  @override
  Widget build(BuildContext context) {
    return _InformationCard(
      title: 'Articles · ${items.length}',
      icon: Icons.restaurant_menu,
      child: Column(
        children: [
          for (var index = 0; index < items.length; index++) ...[
            if (index > 0) const Divider(height: 24),
            _OrderItemTile(item: items[index]),
          ],
        ],
      ),
    );
  }
}

class _OrderItemTile extends StatelessWidget {
  const _OrderItemTile({required this.item});

  final StaffOrderItem item;

  @override
  Widget build(BuildContext context) {
    final imageUri = _safeProductImage(item.imageUrl);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(13),
          child: SizedBox(
            width: 66,
            height: 66,
            child: imageUri == null
                ? const _ImagePlaceholder()
                : Image.network(
                    imageUri.toString(),
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => const _ImagePlaceholder(),
                  ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                '${item.quantity} × ${item.productName}',
                style: const TextStyle(
                  color: AppColors.cocoa,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 5),
              for (final option in item.options)
                Padding(
                  padding: const EdgeInsets.only(bottom: 3),
                  child: Text(
                    '${option.groupName} · ${option.name}'
                    '${option.priceDeltaXof == '0' ? '' : ' (+${formatXof(option.priceDeltaXof)})'}',
                    style: const TextStyle(
                      color: AppColors.muted,
                      fontSize: 12,
                    ),
                  ),
                ),
              if (item.notes != null && item.notes!.isNotEmpty)
                Text(
                  'Note : ${item.notes}',
                  style: const TextStyle(
                    color: AppColors.muted,
                    fontSize: 12,
                    fontStyle: FontStyle.italic,
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(width: 8),
        Text(
          formatXof(item.lineTotalXof),
          style: const TextStyle(
            color: AppColors.wine,
            fontSize: 12,
            fontWeight: FontWeight.w900,
          ),
        ),
      ],
    );
  }
}

class _DeliverySection extends ConsumerWidget {
  const _DeliverySection({
    required this.orderId,
    required this.delivery,
    required this.profile,
  });

  final String orderId;
  final StaffOrderDelivery delivery;
  final StaffProfile profile;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final nextStatuses = _deliveryTransitions[delivery.status] ?? const [];
    final canAssignSelf =
        profile.canUpdateDeliveries &&
        delivery.status == 'PENDING' &&
        delivery.assignedToStaffUserId == null;
    return Column(
      children: [
        _InformationCard(
          title: 'Livraison · ${deliveryStatusLabel(delivery.status)}',
          icon: Icons.delivery_dining_outlined,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(delivery.addressLine),
              if (delivery.zone != null) ...[
                const SizedBox(height: 5),
                Text(
                  delivery.zone!,
                  style: const TextStyle(color: AppColors.muted),
                ),
              ],
              if (delivery.instructions != null &&
                  delivery.instructions!.isNotEmpty) ...[
                const SizedBox(height: 8),
                Text('Instructions : ${delivery.instructions}'),
              ],
              if (delivery.assignedToStaffUserId != null) ...[
                const SizedBox(height: 8),
                Text(
                  'Affectée au membre : ${delivery.assignedToStaffUserId}',
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ],
              if (delivery.status == 'PENDING' &&
                  delivery.assignedToStaffUserId == null)
                const Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: Text(
                    'Une affectation est nécessaire avant de démarrer la livraison.',
                    style: TextStyle(color: AppColors.muted, fontSize: 12),
                  ),
                ),
            ],
          ),
        ),
        if (profile.canUpdateDeliveries &&
            (canAssignSelf || nextStatuses.isNotEmpty)) ...[
          const SizedBox(height: 10),
          if (canAssignSelf)
            OutlinedButton.icon(
              onPressed: () => _updateDelivery(
                context,
                ref,
                deliveryId: delivery.id,
                changes: {
                  'assignedToStaffUserId': profile.id,
                  'status': 'ASSIGNED',
                },
              ),
              icon: const Icon(Icons.person_add_alt_1),
              label: const Text('M’affecter cette livraison'),
            ),
          if (nextStatuses.isNotEmpty)
            Wrap(
              spacing: 8,
              runSpacing: 4,
              children: [
                for (final status in nextStatuses)
                  OutlinedButton(
                    onPressed:
                        status == 'ASSIGNED' &&
                            delivery.assignedToStaffUserId == null
                        ? null
                        : () => _updateDelivery(
                            context,
                            ref,
                            deliveryId: delivery.id,
                            changes: {'status': status},
                          ),
                    child: Text('→ ${deliveryStatusLabel(status)}'),
                  ),
              ],
            ),
        ],
      ],
    );
  }

  Future<void> _updateDelivery(
    BuildContext context,
    WidgetRef ref, {
    required String deliveryId,
    required Map<String, Object?> changes,
  }) async {
    try {
      await ref
          .read(operationsRepositoryProvider)
          .updateDelivery(deliveryId: deliveryId, changes: changes);
      ref.invalidate(orderDetailProvider(orderId));
      ref.invalidate(ordersProvider);
      ref.invalidate(deliveriesProvider);
      if (context.mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Livraison mise à jour.')));
      }
    } on ApiException catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(error.message),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    } on FormatException catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(error.message),
            backgroundColor: AppColors.danger,
          ),
        );
      }
    }
  }
}

const _deliveryTransitions = <String, List<String>>{
  'PENDING': ['ASSIGNED', 'CANCELLED'],
  'ASSIGNED': ['IN_TRANSIT', 'FAILED', 'CANCELLED'],
  'IN_TRANSIT': ['DELIVERED', 'FAILED'],
  'DELIVERED': [],
  'FAILED': [],
  'CANCELLED': [],
};

class _StatusHistorySection extends StatelessWidget {
  const _StatusHistorySection({required this.history});

  final List<OrderStatusHistory> history;

  @override
  Widget build(BuildContext context) {
    return _InformationCard(
      title: 'Historique des statuts',
      icon: Icons.history,
      child: history.isEmpty
          ? const Text(
              'Aucun changement enregistré.',
              style: TextStyle(color: AppColors.muted),
            )
          : Column(
              children: [
                for (final entry in history)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    dense: true,
                    leading: const Icon(
                      Icons.circle,
                      size: 10,
                      color: AppColors.copper,
                    ),
                    title: Text(orderStatusLabel(entry.toStatus)),
                    subtitle: Text(
                      [
                        _formatDate(entry.createdAt),
                        if (entry.reason != null && entry.reason!.isNotEmpty)
                          entry.reason!,
                      ].join(' · '),
                    ),
                  ),
              ],
            ),
    );
  }
}

class _InformationCard extends StatelessWidget {
  const _InformationCard({
    required this.title,
    required this.icon,
    required this.child,
  });

  final String title;
  final IconData icon;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(17),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, size: 18, color: AppColors.wine),
                const SizedBox(width: 8),
                Text(
                  title,
                  style: const TextStyle(
                    color: AppColors.cocoa,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 13),
            child,
          ],
        ),
      ),
    );
  }
}

class _StatusLabel extends StatelessWidget {
  const _StatusLabel({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.peach,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Text(
        orderStatusLabel(status),
        style: const TextStyle(
          color: AppColors.cocoa,
          fontSize: 11,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _ImagePlaceholder extends StatelessWidget {
  const _ImagePlaceholder();

  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppColors.cream,
      alignment: Alignment.center,
      child: const Icon(Icons.restaurant, color: AppColors.wine, size: 24),
    );
  }
}

class _DetailError extends StatelessWidget {
  const _DetailError({required this.error, required this.onRetry});

  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final message = error is ApiException
        ? (error as ApiException).message
        : 'Impossible de charger le détail de cette commande.';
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

Uri? _safeProductImage(String? value) {
  if (value == null) return null;
  final uri = Uri.tryParse(value);
  if (uri == null ||
      uri.scheme != 'https' ||
      uri.host != 'res.cloudinary.com') {
    return null;
  }
  return uri;
}

String _formatDate(DateTime value) {
  String pad(int part) => part.toString().padLeft(2, '0');
  final date = value.toLocal();
  return '${pad(date.day)}/${pad(date.month)}/${date.year} · '
      '${pad(date.hour)}:${pad(date.minute)}';
}
