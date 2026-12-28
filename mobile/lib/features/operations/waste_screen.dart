import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/api/idempotency_key.dart';
import '../../core/auth/staff_profile.dart';
import '../../theme/app_theme.dart';
import 'operations_providers.dart';
import 'operations_repository.dart';

class WasteScreen extends ConsumerWidget {
  const WasteScreen({super.key, required this.profile});

  final StaffProfile profile;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final records = profile.canReadWaste
        ? ref.watch(wasteRecordsProvider)
        : const AsyncValue.data(<WasteRecord>[]);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Invendus & pertes'),
        actions: [
          if (profile.canReadWaste)
            IconButton(
              tooltip: 'Actualiser',
              onPressed: () => ref.invalidate(wasteRecordsProvider),
              icon: const Icon(Icons.refresh),
            ),
        ],
      ),
      floatingActionButton: profile.canRecordWaste
          ? FloatingActionButton.extended(
              onPressed: () => _createRecord(context, ref),
              backgroundColor: AppColors.wine,
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add),
              label: const Text('Nouvelle perte'),
            )
          : null,
      body: records.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.wine),
        ),
        error: (error, _) => _WasteError(
          message: _errorMessage(error),
          onRetry: () => ref.invalidate(wasteRecordsProvider),
        ),
        data: (items) => RefreshIndicator(
          color: AppColors.wine,
          onRefresh: () async => ref.invalidate(wasteRecordsProvider),
          child: items.isEmpty
              ? ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(24, 90, 24, 120),
                  children: [
                    const Icon(
                      Icons.inventory_2_outlined,
                      color: AppColors.muted,
                      size: 46,
                    ),
                    const SizedBox(height: 14),
                    Text(
                      profile.canReadWaste
                          ? 'Aucune perte enregistrée.'
                          : 'Vous pouvez enregistrer une perte.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: AppColors.cocoa,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 7),
                    const Text(
                      'Saisie en nombre entier d’articles ou de portions.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: AppColors.muted, fontSize: 12),
                    ),
                  ],
                )
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
                  itemCount: items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 9),
                  itemBuilder: (context, index) =>
                      _WasteCard(record: items[index]),
                ),
        ),
      ),
    );
  }

  Future<void> _createRecord(BuildContext context, WidgetRef ref) async {
    final created = await showDialog<bool>(
      context: context,
      builder: (context) => _WasteFormDialog(
        onSubmit: (productName, quantity, reason, notes, key) async {
          await ref
              .read(operationsRepositoryProvider)
              .createWasteRecord(
                productNameSnapshot: productName,
                quantity: quantity,
                reason: reason,
                notes: notes,
                idempotencyKey: key,
              );
          ref.invalidate(wasteRecordsProvider);
        },
      ),
    );
    if (created == true && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Perte enregistrée et auditée.')),
      );
    }
  }
}

class _WasteCard extends StatelessWidget {
  const _WasteCard({required this.record});

  final WasteRecord record;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text(
                    record.productNameSnapshot,
                    style: const TextStyle(
                      color: AppColors.cocoa,
                      fontSize: 15,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
                Text(
                  '× ${record.quantity}',
                  style: const TextStyle(
                    color: AppColors.wine,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 7),
            Text(
              wasteReasonLabel(record.reason),
              style: const TextStyle(
                color: AppColors.copper,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
            if (record.notes != null && record.notes!.isNotEmpty) ...[
              const SizedBox(height: 5),
              Text(
                record.notes!,
                style: const TextStyle(color: AppColors.muted, fontSize: 12),
              ),
            ],
            const SizedBox(height: 8),
            Text(
              _formatDate(record.occurredAt),
              style: const TextStyle(color: AppColors.muted, fontSize: 11),
            ),
          ],
        ),
      ),
    );
  }
}

class _WasteFormDialog extends StatefulWidget {
  const _WasteFormDialog({required this.onSubmit});

  final Future<void> Function(
    String productName,
    int quantity,
    String reason,
    String? notes,
    String idempotencyKey,
  )
  onSubmit;

  @override
  State<_WasteFormDialog> createState() => _WasteFormDialogState();
}

class _WasteFormDialogState extends State<_WasteFormDialog> {
  static const _reasons = <String, String>{
    'SPOILAGE': 'Altération / péremption',
    'UNSOLD': 'Invendu',
    'PREPARATION_ERROR': 'Erreur de préparation',
    'DAMAGED': 'Détérioration / casse',
    'QUALITY_ISSUE': 'Problème de qualité',
    'OTHER': 'Autre',
  };

  final _formKey = GlobalKey<FormState>();
  final _productName = TextEditingController();
  final _quantity = TextEditingController(text: '1');
  final _notes = TextEditingController();
  final _idempotencyKey = newIdempotencyKey();
  String _reason = 'UNSOLD';
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _productName.dispose();
    _quantity.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.onSubmit(
        _productName.text.trim(),
        int.parse(_quantity.text.trim()),
        _reason,
        _notes.text.trim().isEmpty ? null : _notes.text.trim(),
        _idempotencyKey,
      );
      if (mounted) Navigator.of(context).pop(true);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } on FormatException catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Enregistrer une perte'),
      content: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _productName,
                autofocus: true,
                maxLength: 200,
                decoration: const InputDecoration(
                  labelText: 'Produit / portion',
                ),
                validator: (value) => (value?.trim().isEmpty ?? true)
                    ? 'Saisissez le nom du produit.'
                    : null,
              ),
              TextFormField(
                controller: _quantity,
                keyboardType: TextInputType.number,
                maxLength: 10,
                decoration: const InputDecoration(
                  labelText: 'Nombre d’articles / portions',
                ),
                validator: (value) {
                  final raw = value?.trim() ?? '';
                  if (!RegExp(r'^[1-9]\d{0,9}$').hasMatch(raw) ||
                      int.tryParse(raw) == null ||
                      int.parse(raw) > 2_147_483_647) {
                    return 'Saisissez un nombre entier positif.';
                  }
                  return null;
                },
              ),
              DropdownButtonFormField<String>(
                initialValue: _reason,
                decoration: const InputDecoration(labelText: 'Motif'),
                items: [
                  for (final entry in _reasons.entries)
                    DropdownMenuItem(
                      value: entry.key,
                      child: Text(entry.value),
                    ),
                ],
                onChanged: _saving
                    ? null
                    : (value) {
                        if (value != null) setState(() => _reason = value);
                      },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _notes,
                maxLength: 500,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Précision (facultative)',
                ),
              ),
              const Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  'La date et l’heure sont enregistrées par le serveur. Ceci ne modifie pas les stocks.',
                  style: TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        color: AppColors.danger,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: _saving ? null : () => Navigator.of(context).pop(false),
          child: const Text('Retour'),
        ),
        FilledButton(
          onPressed: _saving ? null : _submit,
          child: _saving
              ? const SizedBox.square(
                  dimension: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Text('Enregistrer'),
        ),
      ],
    );
  }
}

class _WasteError extends StatelessWidget {
  const _WasteError({required this.message, required this.onRetry});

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

String _errorMessage(Object error) => switch (error) {
  ApiException value => value.message,
  FormatException value => value.message,
  _ => 'Impossible de charger les pertes enregistrées.',
};

String _formatDate(DateTime value) {
  String pad(int part) => part.toString().padLeft(2, '0');
  final date = value.toLocal();
  return '${pad(date.day)}/${pad(date.month)}/${date.year} · '
      '${pad(date.hour)}:${pad(date.minute)}';
}
