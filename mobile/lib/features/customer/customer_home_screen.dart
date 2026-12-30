import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/app_session.dart';
import '../../core/auth/auth_controller.dart';
import '../../theme/app_theme.dart';
import 'cart_state.dart';
import 'catalog_models.dart';
import 'customer_repository.dart';

final _customerRepoProvider = Provider<CustomerRepository>((ref) {
  return CustomerRepository(ref.watch(apiClientProvider));
});

final _categoriesProvider = FutureProvider.autoDispose<List<CatalogCategory>>((
  ref,
) {
  return ref.watch(_customerRepoProvider).fetchCategories();
});

final _productsProvider = FutureProvider.autoDispose
    .family<List<CatalogProduct>, String?>((ref, category) {
      return ref.watch(_customerRepoProvider).fetchProducts(category: category);
    });

final _myOrdersProvider =
    FutureProvider.autoDispose<List<CustomerOrderSummary>>((ref) {
      return ref.watch(_customerRepoProvider).fetchMyOrders();
    });

final _zonesProvider = FutureProvider.autoDispose<List<DeliveryZone>>((ref) {
  return ref.watch(_customerRepoProvider).fetchDeliveryZones();
});

class CustomerHomeScreen extends ConsumerStatefulWidget {
  const CustomerHomeScreen({super.key, required this.profile});
  final CustomerProfile profile;

  @override
  ConsumerState<CustomerHomeScreen> createState() => _CustomerHomeScreenState();
}

class _CustomerHomeScreenState extends ConsumerState<CustomerHomeScreen> {
  int _tab = 0;
  String? _selectedCategory;
  CartState _cart = const CartState();

  void _addToCart(CartLine line) {
    setState(() => _cart = _cart.add(line));
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('${line.name} ajouté au panier.')));
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      _CatalogTab(
        selectedCategory: _selectedCategory,
        onCategoryChanged: (c) => setState(() => _selectedCategory = c),
        onAdd: _openProduct,
      ),
      _CartTab(
        cart: _cart,
        profile: widget.profile,
        onRemove: (i) => setState(() => _cart = _cart.removeAt(i)),
        onClear: () => setState(() => _cart = _cart.clear()),
        onOrderPlaced: () {
          setState(() => _cart = _cart.clear());
          ref.invalidate(_myOrdersProvider);
          setState(() => _tab = 2);
        },
      ),
      _MyOrdersTab(onRefresh: () => ref.invalidate(_myOrdersProvider)),
    ];

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Triple R Délices', style: TextStyle(fontSize: 16)),
            Text(
              'Bonjour ${widget.profile.fullName.split(' ').first}',
              style: const TextStyle(fontSize: 11, color: Colors.white70),
            ),
          ],
        ),
        actions: [
          if (_cart.itemCount > 0)
            Padding(
              padding: const EdgeInsets.only(right: 4),
              child: Center(
                child: Badge(
                  label: Text('${_cart.itemCount}'),
                  child: IconButton(
                    icon: const Icon(Icons.shopping_bag_outlined),
                    onPressed: () => setState(() => _tab = 1),
                  ),
                ),
              ),
            ),
          IconButton(
            tooltip: 'Se déconnecter',
            onPressed: () =>
                ref.read(authControllerProvider.notifier).signOut(),
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: pages[_tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.restaurant_menu),
            label: 'Menu',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: _cart.itemCount > 0,
              label: Text('${_cart.itemCount}'),
              child: const Icon(Icons.shopping_bag_outlined),
            ),
            label: 'Panier',
          ),
          const NavigationDestination(
            icon: Icon(Icons.receipt_long_outlined),
            label: 'Mes commandes',
          ),
        ],
      ),
    );
  }

  Future<void> _openProduct(CatalogProduct product) async {
    final repo = ref.read(_customerRepoProvider);
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) =>
          const Center(child: CircularProgressIndicator(color: AppColors.wine)),
    );
    try {
      final detail = await repo.fetchProductDetail(product.slug);
      if (!mounted) return;
      Navigator.of(context).pop();
      final line = await showModalBottomSheet<CartLine>(
        context: context,
        isScrollControlled: true,
        showDragHandle: true,
        builder: (_) => _ProductSheet(detail: detail),
      );
      if (line != null) _addToCart(line);
    } catch (e) {
      if (!mounted) return;
      Navigator.of(context).pop();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_err(e)), backgroundColor: AppColors.danger),
      );
    }
  }
}

String _err(Object e) =>
    e is ApiException ? e.message : 'Une erreur est survenue.';

class _CatalogTab extends ConsumerWidget {
  const _CatalogTab({
    required this.selectedCategory,
    required this.onCategoryChanged,
    required this.onAdd,
  });
  final String? selectedCategory;
  final ValueChanged<String?> onCategoryChanged;
  final void Function(CatalogProduct) onAdd;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(_categoriesProvider);
    final products = ref.watch(_productsProvider(selectedCategory));
    return RefreshIndicator(
      color: AppColors.wine,
      onRefresh: () async {
        ref.invalidate(_categoriesProvider);
        ref.invalidate(_productsProvider(selectedCategory));
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
        children: [
          Text('Notre menu', style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: 4),
          const Text(
            'Frais, gourmand, fait avec soin.',
            style: TextStyle(color: AppColors.muted),
          ),
          const SizedBox(height: 14),
          categories.when(
            loading: () => const SizedBox(height: 40),
            error: (e, _) =>
                Text(_err(e), style: const TextStyle(color: AppColors.danger)),
            data: (cats) => SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: const Text('Tout'),
                      selected: selectedCategory == null,
                      onSelected: (_) => onCategoryChanged(null),
                    ),
                  ),
                  for (final c in cats)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(c.name),
                        selected: selectedCategory == c.slug,
                        onSelected: (_) => onCategoryChanged(c.slug),
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          products.when(
            loading: () => const Padding(
              padding: EdgeInsets.all(32),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.wine),
              ),
            ),
            error: (e, _) => _ErrorBox(
              message: _err(e),
              onRetry: () =>
                  ref.invalidate(_productsProvider(selectedCategory)),
            ),
            data: (items) {
              if (items.isEmpty)
                return const _EmptyBox(
                  message: 'Aucun produit disponible pour le moment.',
                );
              return Column(
                children: [
                  for (final p in items)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: _ProductCard(product: p, onTap: () => onAdd(p)),
                    ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _ProductCard extends StatelessWidget {
  const _ProductCard({required this.product, required this.onTap});
  final CatalogProduct product;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: product.isAvailable ? onTap : null,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              _ProductImage(url: product.imageUrl, size: 72),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      product.name,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: AppColors.cocoa,
                      ),
                    ),
                    if (product.description != null &&
                        product.description!.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text(
                        product.description!,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: AppColors.muted,
                          fontSize: 12,
                        ),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Text(
                          formatXofAmount(product.basePriceXof),
                          style: const TextStyle(
                            color: AppColors.wine,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const Spacer(),
                        if (!product.isAvailable)
                          const Text(
                            'Indisponible',
                            style: TextStyle(
                              color: AppColors.muted,
                              fontSize: 12,
                            ),
                          )
                        else
                          const Icon(Icons.add_circle, color: AppColors.wine),
                      ],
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

class _ProductImage extends StatelessWidget {
  const _ProductImage({this.url, this.size = 72});
  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) {
    final box = Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.peach.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(16),
      ),
      alignment: Alignment.center,
      child: const Icon(Icons.bakery_dining, color: AppColors.wine, size: 30),
    );
    if (url == null || url!.isEmpty) return box;
    return ClipRRect(
      borderRadius: BorderRadius.circular(16),
      child: Image.network(
        url!,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (context, error, stackTrace) => box,
      ),
    );
  }
}

class _ProductSheet extends StatefulWidget {
  const _ProductSheet({required this.detail});
  final CatalogProductDetail detail;
  @override
  State<_ProductSheet> createState() => _ProductSheetState();
}

class _ProductSheetState extends State<_ProductSheet> {
  int _qty = 1;
  final Map<String, Set<String>> _selected = {};
  final _notesController = TextEditingController();

  @override
  void dispose() {
    _notesController.dispose();
    super.dispose();
  }

  int get _unitPrice {
    var total = int.tryParse(widget.detail.basePriceXof) ?? 0;
    for (final g in widget.detail.optionGroups) {
      final sel = _selected[g.id] ?? const <String>{};
      for (final o in g.options) {
        if (sel.contains(o.id)) total += int.tryParse(o.priceDeltaXof) ?? 0;
      }
    }
    return total;
  }

  String? _validate() {
    for (final g in widget.detail.optionGroups) {
      final count = (_selected[g.id] ?? const {}).length;
      final min = g.isRequired
          ? (g.minSelect < 1 ? 1 : g.minSelect)
          : g.minSelect;
      if (count < min) return 'Choisissez une option pour « ${g.name} ».';
      if (count > g.maxSelect) return 'Trop d’options pour « ${g.name} ».';
    }
    return null;
  }

  void _toggle(CatalogOptionGroup g, CatalogOption o) {
    setState(() {
      final set = _selected.putIfAbsent(g.id, () => <String>{});
      if (set.contains(o.id)) {
        set.remove(o.id);
      } else {
        if (g.maxSelect == 1) set.clear();
        if (set.length < g.maxSelect) set.add(o.id);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final d = widget.detail;
    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (d.imageUrl != null && d.imageUrl!.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 14),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(18),
                  child: Image.network(
                    d.imageUrl!,
                    height: 180,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, stackTrace) =>
                        const SizedBox.shrink(),
                  ),
                ),
              ),
            Text(d.name, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(
              formatXofAmount(d.basePriceXof),
              style: const TextStyle(
                color: AppColors.wine,
                fontWeight: FontWeight.w800,
                fontSize: 16,
              ),
            ),
            if (d.description != null && d.description!.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                d.description!,
                style: const TextStyle(color: AppColors.muted, height: 1.4),
              ),
            ],
            for (final g in d.optionGroups) ...[
              const SizedBox(height: 16),
              Text(
                g.name,
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  color: AppColors.cocoa,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                g.maxSelect == 1
                    ? 'Choisissez 1 option'
                    : 'Jusqu’à ${g.maxSelect} options',
                style: const TextStyle(color: AppColors.muted, fontSize: 12),
              ),
              const SizedBox(height: 6),
              for (final o in g.options)
                CheckboxListTile(
                  value: (_selected[g.id] ?? const {}).contains(o.id),
                  onChanged: o.isAvailable ? (_) => _toggle(g, o) : null,
                  title: Text(o.name),
                  secondary: Text(
                    o.priceDeltaXof == '0'
                        ? ''
                        : '+${formatXofAmount(o.priceDeltaXof)}',
                    style: const TextStyle(
                      color: AppColors.muted,
                      fontSize: 12,
                    ),
                  ),
                  controlAffinity: ListTileControlAffinity.leading,
                  dense: true,
                  contentPadding: EdgeInsets.zero,
                ),
            ],
            const SizedBox(height: 10),
            TextField(
              controller: _notesController,
              decoration: const InputDecoration(
                labelText: 'Note (optionnel)',
                prefixIcon: Icon(Icons.edit_note),
              ),
              maxLength: 300,
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                const Text(
                  'Quantité',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                const Spacer(),
                IconButton(
                  onPressed: _qty > 1 ? () => setState(() => _qty--) : null,
                  icon: const Icon(Icons.remove_circle_outline),
                ),
                Text(
                  '$_qty',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                IconButton(
                  onPressed: _qty < 99 ? () => setState(() => _qty++) : null,
                  icon: const Icon(Icons.add_circle_outline),
                ),
              ],
            ),
            const SizedBox(height: 14),
            FilledButton(
              onPressed: () {
                final err = _validate();
                if (err != null) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(err),
                      backgroundColor: AppColors.danger,
                    ),
                  );
                  return;
                }
                final optionIds = <String>[];
                final labels = <String>[];
                for (final g in d.optionGroups) {
                  for (final o in g.options) {
                    if ((_selected[g.id] ?? const {}).contains(o.id)) {
                      optionIds.add(o.id);
                      labels.add('${g.name}: ${o.name}');
                    }
                  }
                }
                Navigator.of(context).pop(
                  CartLine(
                    productId: d.id,
                    slug: d.slug,
                    name: d.name,
                    unitPriceXof: _unitPrice,
                    quantity: _qty,
                    optionIds: optionIds,
                    optionLabels: labels,
                    imageUrl: d.imageUrl,
                    notes: _notesController.text.trim().isEmpty
                        ? null
                        : _notesController.text.trim(),
                  ),
                );
              },
              child: Text('Ajouter · ${formatXofInt(_unitPrice * _qty)}'),
            ),
          ],
        ),
      ),
    );
  }
}

class _CartTab extends ConsumerStatefulWidget {
  const _CartTab({
    required this.cart,
    required this.profile,
    required this.onRemove,
    required this.onClear,
    required this.onOrderPlaced,
  });
  final CartState cart;
  final CustomerProfile profile;
  final void Function(int) onRemove;
  final VoidCallback onClear;
  final VoidCallback onOrderPlaced;
  @override
  ConsumerState<_CartTab> createState() => _CartTabState();
}

class _CartTabState extends ConsumerState<_CartTab> {
  bool _submitting = false;
  String _fulfillment = 'PICKUP';
  DeliveryZone? _zone;
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _nameCtrl.text = widget.profile.fullName;
    _phoneCtrl.text = widget.profile.phone ?? '';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _phoneCtrl.dispose();
    _addressCtrl.dispose();
    _notesCtrl.dispose();
    super.dispose();
  }

  int get _deliveryFee => _fulfillment == 'DELIVERY'
      ? int.tryParse(_zone?.deliveryFeeXof ?? '0') ?? 0
      : 0;
  int get _total => widget.cart.totalXof + _deliveryFee;

  Future<void> _submit() async {
    if (widget.cart.lines.isEmpty) {
      return;
    }
    final name = _nameCtrl.text.trim();
    final phone = _phoneCtrl.text.trim();
    if (name.length < 2 || phone.length < 6) {
      _snack('Renseignez votre nom et votre téléphone.');
      return;
    }
    if (_fulfillment == 'DELIVERY') {
      if (_zone == null) {
        _snack('Choisissez une zone de livraison.');
        return;
      }
      if (_addressCtrl.text.trim().length < 4) {
        _snack('Renseignez l’adresse de livraison.');
        return;
      }
    }
    setState(() => _submitting = true);
    try {
      final repo = ref.read(_customerRepoProvider);
      final result = await repo.createOrder(
        fulfillmentMode: _fulfillment,
        name: name,
        phone: phone,
        email: widget.profile.email,
        items: [
          for (final l in widget.cart.lines)
            {
              'productId': l.productId,
              'quantity': l.quantity,
              if (l.optionIds.isNotEmpty) 'optionIds': l.optionIds,
              if (l.notes != null && l.notes!.isNotEmpty) 'notes': l.notes,
            },
        ],
        notes: _notesCtrl.text.trim().isEmpty ? null : _notesCtrl.text.trim(),
        addressLine: _addressCtrl.text.trim(),
        zone: _zone?.code,
      );
      if (!mounted) return;
      final refCode = (result['referenceCode'] as String?) ?? '';
      await showDialog<void>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Commande confirmée 🎉'),
          content: Text(
            'Votre commande $refCode a bien été enregistrée.\n\nTotal: ${formatXofInt(_total)}',
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Voir mes commandes'),
            ),
          ],
        ),
      );
      widget.onOrderPlaced();
    } catch (e) {
      _snack(_err(e), danger: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _snack(String msg, {bool danger = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: danger ? AppColors.danger : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final zones = ref.watch(_zonesProvider);
    if (widget.cart.lines.isEmpty) {
      return const _EmptyBox(
        message: 'Votre panier est vide. Découvrez notre menu !',
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Votre panier',
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ),
            TextButton(onPressed: widget.onClear, child: const Text('Vider')),
          ],
        ),
        const SizedBox(height: 8),
        for (var i = 0; i < widget.cart.lines.length; i++) ...[
          _CartLineTile(
            line: widget.cart.lines[i],
            onRemove: () => widget.onRemove(i),
          ),
          const SizedBox(height: 8),
        ],
        const Divider(height: 28),
        Text('Mode de retrait', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 8),
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(
              value: 'PICKUP',
              label: Text('À emporter'),
              icon: Icon(Icons.storefront_outlined),
            ),
            ButtonSegment(
              value: 'DELIVERY',
              label: Text('Livraison'),
              icon: Icon(Icons.delivery_dining_outlined),
            ),
          ],
          selected: {_fulfillment},
          onSelectionChanged: (s) => setState(() => _fulfillment = s.first),
        ),
        const SizedBox(height: 14),
        TextField(
          controller: _nameCtrl,
          decoration: const InputDecoration(
            labelText: 'Votre nom',
            prefixIcon: Icon(Icons.person_outline),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _phoneCtrl,
          keyboardType: TextInputType.phone,
          decoration: const InputDecoration(
            labelText: 'Téléphone',
            prefixIcon: Icon(Icons.phone_outlined),
          ),
        ),
        const SizedBox(height: 12),
        if (_fulfillment == 'DELIVERY') ...[
          zones.when(
            loading: () => const LinearProgressIndicator(),
            error: (e, _) =>
                Text(_err(e), style: const TextStyle(color: AppColors.danger)),
            data: (items) => DropdownButtonFormField<DeliveryZone>(
              initialValue: _zone,
              decoration: const InputDecoration(
                labelText: 'Zone de livraison',
                prefixIcon: Icon(Icons.map_outlined),
              ),
              items: [
                for (final z in items)
                  DropdownMenuItem(
                    value: z,
                    child: Text(
                      '${z.label} (+${formatXofAmount(z.deliveryFeeXof)})',
                    ),
                  ),
              ],
              onChanged: (z) => setState(() => _zone = z),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _addressCtrl,
            decoration: const InputDecoration(
              labelText: 'Adresse de livraison',
              prefixIcon: Icon(Icons.place_outlined),
            ),
          ),
          const SizedBox(height: 12),
        ],
        TextField(
          controller: _notesCtrl,
          decoration: const InputDecoration(
            labelText: 'Note pour le restaurant (optionnel)',
            prefixIcon: Icon(Icons.notes_outlined),
          ),
        ),
        const SizedBox(height: 18),
        _TotalRow(
          label: 'Sous-total',
          value: formatXofInt(widget.cart.totalXof),
        ),
        if (_fulfillment == 'DELIVERY')
          _TotalRow(label: 'Livraison', value: formatXofInt(_deliveryFee)),
        const SizedBox(height: 6),
        _TotalRow(label: 'Total', value: formatXofInt(_total), bold: true),
        const SizedBox(height: 16),
        FilledButton(
          onPressed: _submitting ? null : _submit,
          child: _submitting
              ? const SizedBox.square(
                  dimension: 21,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: Colors.white,
                  ),
                )
              : Text('Commander · ${formatXofInt(_total)}'),
        ),
      ],
    );
  }
}

class _CartLineTile extends StatelessWidget {
  const _CartLineTile({required this.line, required this.onRemove});
  final CartLine line;
  final VoidCallback onRemove;
  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _ProductImage(url: line.imageUrl, size: 56),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    line.name,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  if (line.optionLabels.isNotEmpty)
                    Text(
                      line.optionLabels.join(' · '),
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 12,
                      ),
                    ),
                  const SizedBox(height: 4),
                  Text(
                    '${line.quantity} × ${formatXofInt(line.unitPriceXof)}',
                    style: const TextStyle(
                      color: AppColors.muted,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  formatXofInt(line.lineTotalXof),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.wine,
                  ),
                ),
                IconButton(
                  onPressed: onRemove,
                  icon: const Icon(Icons.close, size: 18),
                  visualDensity: VisualDensity.compact,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _TotalRow extends StatelessWidget {
  const _TotalRow({
    required this.label,
    required this.value,
    this.bold = false,
  });
  final String label;
  final String value;
  final bool bold;
  @override
  Widget build(BuildContext context) {
    final style = TextStyle(
      fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
      fontSize: bold ? 16 : 14,
      color: bold ? AppColors.cocoa : AppColors.muted,
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          Text(label, style: style),
          const Spacer(),
          Text(
            value,
            style: style.copyWith(
              color: bold ? AppColors.wine : AppColors.cocoa,
            ),
          ),
        ],
      ),
    );
  }
}

class _MyOrdersTab extends ConsumerWidget {
  const _MyOrdersTab({required this.onRefresh});
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final orders = ref.watch(_myOrdersProvider);
    return RefreshIndicator(
      color: AppColors.wine,
      onRefresh: () async => onRefresh(),
      child: orders.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.wine),
        ),
        error: (e, _) => ListView(
          children: [
            const SizedBox(height: 120),
            _ErrorBox(message: _err(e), onRetry: onRefresh),
          ],
        ),
        data: (items) {
          if (items.isEmpty) {
            return ListView(
              children: const [
                SizedBox(height: 120),
                _EmptyBox(message: 'Aucune commande pour le moment.'),
              ],
            );
          }
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
            children: [
              Text(
                'Mes commandes',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 12),
              for (final o in items) ...[
                _OrderTile(order: o),
                const SizedBox(height: 10),
              ],
            ],
          );
        },
      ),
    );
  }
}

class _OrderTile extends StatelessWidget {
  const _OrderTile({required this.order});
  final CustomerOrderSummary order;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    order.referenceCode,
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      color: AppColors.cocoa,
                    ),
                  ),
                ),
                _StatusChip(status: order.orderStatus),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              '${_fulfillmentLabel(order.fulfillmentMode)} · ${_formatDate(order.placedAt)}',
              style: const TextStyle(color: AppColors.muted, fontSize: 12),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Text(
                  _paymentLabel(order.paymentStatus),
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
                const Spacer(),
                Text(
                  formatXofAmount(order.totalXof),
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.wine,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.status});
  final String status;
  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (status) {
      'PENDING' => ('En attente', const Color(0xFFB07A2A)),
      'CONFIRMED' => ('Confirmée', AppColors.wine),
      'PREPARING' => ('En préparation', const Color(0xFF7A4A2E)),
      'READY' => ('Prête', AppColors.success),
      'COMPLETED' => ('Terminée', AppColors.success),
      'CANCELLED' => ('Annulée', AppColors.danger),
      _ => (status, AppColors.muted),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

String _fulfillmentLabel(String v) =>
    v == 'DELIVERY' ? 'Livraison' : 'À emporter';

String _paymentLabel(String v) => switch (v) {
  'PAID' => 'Payée',
  'PARTIALLY_PAID' => 'Partiellement payée',
  'PENDING' => 'Paiement en attente',
  'UNPAID' => 'Non payée',
  'REFUNDED' => 'Remboursée',
  'PARTIALLY_REFUNDED' => 'Partiellement remboursée',
  'VOID' => '—',
  _ => v,
};

String _formatDate(DateTime dt) {
  final local = dt.toLocal();
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(local.day)}/${two(local.month)}/${local.year} ${two(local.hour)}:${two(local.minute)}';
}

class _ErrorBox extends StatelessWidget {
  const _ErrorBox({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(color: AppColors.muted),
          ),
          const SizedBox(height: 12),
          FilledButton.tonal(
            onPressed: onRetry,
            child: const Text('Réessayer'),
          ),
        ],
      ),
    );
  }
}

class _EmptyBox extends StatelessWidget {
  const _EmptyBox({required this.message});
  final String message;
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(32),
      child: Center(
        child: Text(
          message,
          textAlign: TextAlign.center,
          style: const TextStyle(color: AppColors.muted),
        ),
      ),
    );
  }
}
