import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import 'catalog_models.dart';

class TrackOrderScreen extends StatefulWidget {
  const TrackOrderScreen({super.key, required this.orders});

  final List<CustomerOrderSummary> orders;

  @override
  State<TrackOrderScreen> createState() => _TrackOrderScreenState();
}

class _TrackOrderScreenState extends State<TrackOrderScreen> {
  final _refController = TextEditingController();
  CustomerOrderSummary? _found;
  String? _error;

  @override
  void dispose() {
    _refController.dispose();
    super.dispose();
  }

  void _search() {
    final code = _refController.text.trim().toUpperCase();
    if (code.isEmpty) {
      setState(() {
        _found = null;
        _error = 'Saisissez une référence de commande.';
      });
      return;
    }
    final match = widget.orders.where(
      (o) => o.referenceCode.toUpperCase() == code,
    );
    setState(() {
      if (match.isEmpty) {
        _found = null;
        _error = 'Aucune commande trouvée pour « $code ».';
      } else {
        _found = match.first;
        _error = null;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Suivi de commande')),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          Text(
            'Retrouver une commande',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 6),
          const Text(
            'Entrez la référence reçue (ex. TR-2026-0001) pour consulter son statut.',
            style: TextStyle(color: AppColors.muted),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _refController,
            textCapitalization: TextCapitalization.characters,
            onSubmitted: (_) => _search(),
            decoration: const InputDecoration(
              labelText: 'Référence de commande',
              prefixIcon: Icon(Icons.qr_code_2),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: _search,
            icon: const Icon(Icons.search),
            label: const Text('Rechercher'),
          ),
          if (_error != null) ...[
            const SizedBox(height: 16),
            Card(
              color: AppColors.danger.withValues(alpha: 0.08),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Text(
                  _error!,
                  style: const TextStyle(color: AppColors.danger),
                ),
              ),
            ),
          ],
          if (_found != null) ...[
            const SizedBox(height: 18),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _found!.referenceCode,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 8),
                    _row('Statut', _found!.orderStatus),
                    _row('Paiement', _found!.paymentStatus),
                    _row('Mode', _found!.fulfillmentMode),
                    _row('Total', '${_found!.totalXof} F'),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _row(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(label, style: const TextStyle(color: AppColors.muted)),
          const Spacer(),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }
}
