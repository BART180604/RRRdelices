import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/api/idempotency_key.dart';
import '../../core/auth/staff_profile.dart';
import '../../theme/app_theme.dart';
import '../orders/staff_order.dart';
import '../orders/orders_providers.dart';
import 'operations_providers.dart';
import 'operations_repository.dart';

class PaymentsSection extends ConsumerStatefulWidget {
  const PaymentsSection({
    super.key,
    required this.orderId,
    required this.orderTotalXof,
    required this.profile,
  });

  final String orderId;
  final String orderTotalXof;
  final StaffProfile profile;

  @override
  ConsumerState<PaymentsSection> createState() => _PaymentsSectionState();
}

class _PaymentsSectionState extends ConsumerState<PaymentsSection> {
  @override
  Widget build(BuildContext context) {
    if (!widget.profile.canReadPayments) {
      return _CardSection(
        title: 'Paiements',
        icon: Icons.payments_outlined,
        child: widget.profile.canRecordPayments
            ? FilledButton.tonalIcon(
                onPressed: _recordAttempt,
                icon: const Icon(Icons.add_card),
                label: const Text('Enregistrer une tentative'),
              )
            : const Text(
                'Lecture des paiements non autorisée.',
                style: TextStyle(color: AppColors.muted),
              ),
      );
    }

    final payments = ref.watch(orderPaymentsProvider(widget.orderId));
    return payments.when(
      loading: () => const _CardSection(
        title: 'Paiements',
        icon: Icons.payments_outlined,
        child: Center(
          child: Padding(
            padding: EdgeInsets.all(8),
            child: CircularProgressIndicator(color: AppColors.wine),
          ),
        ),
      ),
      error: (error, _) => _CardSection(
        title: 'Paiements',
        icon: Icons.payments_outlined,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_errorMessage(error)),
            TextButton.icon(
              onPressed: () =>
                  ref.invalidate(orderPaymentsProvider(widget.orderId)),
              icon: const Icon(Icons.refresh),
              label: const Text('Réessayer'),
            ),
          ],
        ),
      ),
      data: (value) => _paymentsCard(value),
    );
  }

  Widget _paymentsCard(OrderPayments ledger) {
    final total = BigInt.parse(widget.orderTotalXof);
    final confirmed = BigInt.parse(ledger.confirmedXof);
    final availableToCollect = total > confirmed
        ? total - confirmed
        : BigInt.zero;
    return _CardSection(
      title: 'Paiements · ${paymentStatusLabel(ledger.paymentStatus)}',
      icon: Icons.payments_outlined,
      trailing: IconButton(
        tooltip: 'Actualiser les paiements',
        onPressed: () => ref.invalidate(orderPaymentsProvider(widget.orderId)),
        icon: const Icon(Icons.refresh, size: 20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _PaymentTotals(ledger: ledger),
          if (widget.profile.canRecordPayments &&
              availableToCollect > BigInt.zero) ...[
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _recordAttempt,
              icon: const Icon(Icons.add_card),
              label: const Text('Nouvelle tentative d’encaissement'),
            ),
          ],
          if (ledger.payments.isNotEmpty) ...[
            const Divider(height: 24),
            for (final entry in ledger.payments)
              _PaymentEntryRow(
                entry: entry,
                canRecord: widget.profile.canRecordPayments,
                canRefund: widget.profile.canRefundPayments,
                refundRemainingXof: _refundRemaining(ledger, entry),
                hasTerminalOutcome: _hasTerminalOutcome(ledger, entry),
                onRecordOutcome: (kind) => _recordOutcome(entry, kind),
                onRefund: () => _refund(entry, _refundRemaining(ledger, entry)),
              ),
          ] else
            const Padding(
              padding: EdgeInsets.only(top: 14),
              child: Text(
                'Aucun mouvement enregistré.',
                style: TextStyle(color: AppColors.muted),
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _recordAttempt() async {
    final success = await showDialog<bool>(
      context: context,
      builder: (context) => _NewAttemptDialog(
        maxAmountXof: _availableToCollect,
        onSubmit: (amountXof, method, notes, key) async {
          await ref
              .read(operationsRepositoryProvider)
              .recordAttempt(
                orderId: widget.orderId,
                amountXof: amountXof,
                method: method,
                notes: notes,
                idempotencyKey: key,
              );
          _invalidatePayments();
        },
      ),
    );
    if (success == true && mounted) {
      _showMessage('Tentative ajoutée au ledger. Choisissez son résultat.');
    }
  }

  String get _availableToCollect {
    final ledger = ref.read(orderPaymentsProvider(widget.orderId)).valueOrNull;
    if (ledger == null) return widget.orderTotalXof;
    final remaining =
        BigInt.parse(widget.orderTotalXof) - BigInt.parse(ledger.confirmedXof);
    return (remaining > BigInt.zero ? remaining : BigInt.zero).toString();
  }

  Future<void> _recordOutcome(PaymentEntry attempt, String kind) async {
    final success = await showDialog<bool>(
      context: context,
      builder: (context) => _OutcomeDialog(
        kind: kind,
        onSubmit: (detail, key) async {
          await ref
              .read(operationsRepositoryProvider)
              .recordOutcome(
                orderId: widget.orderId,
                attemptId: attempt.id,
                amountXof: attempt.amountXof,
                method: attempt.method,
                kind: kind,
                evidence: kind == 'CONFIRMED' ? detail : null,
                reason: kind == 'CONFIRMED' ? null : detail,
                idempotencyKey: key,
              );
          _invalidatePayments();
        },
      ),
    );
    if (success == true && mounted) {
      _showMessage('Résultat du paiement enregistré.');
    }
  }

  Future<void> _refund(PaymentEntry payment, BigInt remaining) async {
    final success = await showDialog<bool>(
      context: context,
      builder: (context) => _RefundDialog(
        remainingXof: remaining.toString(),
        onSubmit: (amountXof, reason, key) async {
          await ref
              .read(operationsRepositoryProvider)
              .refund(
                confirmedPaymentId: payment.id,
                amountXof: amountXof,
                reason: reason,
                idempotencyKey: key,
              );
          _invalidatePayments();
        },
      ),
    );
    if (success == true && mounted) _showMessage('Remboursement enregistré.');
  }

  BigInt _refundRemaining(OrderPayments ledger, PaymentEntry payment) {
    if (payment.kind != 'CONFIRMED') return BigInt.zero;
    final refunded = ledger.payments
        .where(
          (entry) =>
              entry.kind == 'REFUND' && entry.originPaymentId == payment.id,
        )
        .fold<BigInt>(
          BigInt.zero,
          (sum, entry) => sum + BigInt.parse(entry.amountXof),
        );
    final remaining = BigInt.parse(payment.amountXof) - refunded;
    return remaining > BigInt.zero ? remaining : BigInt.zero;
  }

  bool _hasTerminalOutcome(OrderPayments ledger, PaymentEntry attempt) {
    return ledger.payments.any(
      (entry) =>
          entry.originPaymentId == attempt.id &&
          const {'CONFIRMED', 'FAILED', 'VOID'}.contains(entry.kind),
    );
  }

  void _invalidatePayments() {
    ref.invalidate(orderPaymentsProvider(widget.orderId));
    ref.invalidate(ordersProvider);
    ref.invalidate(orderDetailProvider(widget.orderId));
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(message)));
  }
}

class _PaymentTotals extends StatelessWidget {
  const _PaymentTotals({required this.ledger});

  final OrderPayments ledger;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: 18,
      runSpacing: 10,
      children: [
        _AmountLabel(label: 'Encaissé', amount: ledger.confirmedXof),
        _AmountLabel(label: 'Remboursé', amount: ledger.refundedXof),
        _AmountLabel(
          label: 'Net',
          amount: ledger.netCollectedXof,
          emphasized: true,
        ),
      ],
    );
  }
}

class _AmountLabel extends StatelessWidget {
  const _AmountLabel({
    required this.label,
    required this.amount,
    this.emphasized = false,
  });

  final String label;
  final String amount;
  final bool emphasized;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(color: AppColors.muted, fontSize: 11),
        ),
        const SizedBox(height: 3),
        Text(
          formatXof(amount),
          style: TextStyle(
            color: emphasized ? AppColors.wine : AppColors.cocoa,
            fontSize: 12,
            fontWeight: FontWeight.w900,
          ),
        ),
      ],
    );
  }
}

class _PaymentEntryRow extends StatelessWidget {
  const _PaymentEntryRow({
    required this.entry,
    required this.canRecord,
    required this.canRefund,
    required this.refundRemainingXof,
    required this.hasTerminalOutcome,
    required this.onRecordOutcome,
    required this.onRefund,
  });

  final PaymentEntry entry;
  final bool canRecord;
  final bool canRefund;
  final BigInt refundRemainingXof;
  final bool hasTerminalOutcome;
  final ValueChanged<String> onRecordOutcome;
  final VoidCallback onRefund;

  @override
  Widget build(BuildContext context) {
    final canSetOutcome =
        canRecord && entry.kind == 'ATTEMPT' && !hasTerminalOutcome;
    final canRefundPayment =
        canRefund &&
        entry.kind == 'CONFIRMED' &&
        refundRemainingXof > BigInt.zero;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${paymentKindLabel(entry.kind)} · ${paymentMethodLabel(entry.method)}',
                      style: const TextStyle(
                        color: AppColors.cocoa,
                        fontWeight: FontWeight.w800,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      _formatOperationDate(entry.createdAt),
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 11,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                formatXof(entry.amountXof),
                style: const TextStyle(
                  color: AppColors.wine,
                  fontSize: 12,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
          if (entry.evidence != null && entry.evidence!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              'Preuve : ${entry.evidence}',
              style: const TextStyle(color: AppColors.muted, fontSize: 11),
            ),
          ],
          if (entry.reason != null && entry.reason!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              'Motif : ${entry.reason}',
              style: const TextStyle(color: AppColors.muted, fontSize: 11),
            ),
          ],
          if (entry.notes != null && entry.notes!.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              'Note : ${entry.notes}',
              style: const TextStyle(color: AppColors.muted, fontSize: 11),
            ),
          ],
          if (canSetOutcome || canRefundPayment)
            Wrap(
              spacing: 8,
              children: [
                if (canSetOutcome) ...[
                  TextButton(
                    onPressed: () => onRecordOutcome('CONFIRMED'),
                    child: const Text('Confirmer'),
                  ),
                  TextButton(
                    onPressed: () => onRecordOutcome('FAILED'),
                    child: const Text('Échec'),
                  ),
                  TextButton(
                    onPressed: () => onRecordOutcome('VOID'),
                    child: const Text('Annuler tentative'),
                  ),
                ],
                if (canRefundPayment)
                  TextButton.icon(
                    onPressed: onRefund,
                    icon: const Icon(Icons.keyboard_return, size: 17),
                    label: Text(
                      'Rembourser · ${formatXof(refundRemainingXof.toString())} max',
                    ),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

class _CardSection extends StatelessWidget {
  const _CardSection({
    required this.title,
    required this.icon,
    required this.child,
    this.trailing,
  });

  final String title;
  final IconData icon;
  final Widget child;
  final Widget? trailing;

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
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      color: AppColors.cocoa,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
                ?trailing,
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

class _NewAttemptDialog extends StatefulWidget {
  const _NewAttemptDialog({required this.maxAmountXof, required this.onSubmit});

  final String maxAmountXof;
  final Future<void> Function(
    String amount,
    String method,
    String? notes,
    String key,
  )
  onSubmit;

  @override
  State<_NewAttemptDialog> createState() => _NewAttemptDialogState();
}

class _NewAttemptDialogState extends State<_NewAttemptDialog> {
  final _formKey = GlobalKey<FormState>();
  final _amount = TextEditingController();
  final _notes = TextEditingController();
  final _key = newIdempotencyKey();
  String _method = 'CASH';
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _amount.dispose();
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
        _amount.text.trim(),
        _method,
        _notes.text.trim().isEmpty ? null : _notes.text.trim(),
        _key,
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
      title: const Text('Nouvelle tentative'),
      content: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: _amount,
                autofocus: true,
                keyboardType: TextInputType.number,
                maxLength: 20,
                decoration: const InputDecoration(labelText: 'Montant en XOF'),
                validator: (value) {
                  final amount = value?.trim() ?? '';
                  if (!RegExp(r'^[1-9]\d{0,19}$').hasMatch(amount)) {
                    return 'Saisissez un montant entier positif.';
                  }
                  if (BigInt.parse(amount) >
                      BigInt.parse(widget.maxAmountXof)) {
                    return 'Le montant dépasse le reste à encaisser.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: _method,
                decoration: const InputDecoration(labelText: 'Mode'),
                items: const [
                  DropdownMenuItem(value: 'CASH', child: Text('Espèces')),
                  DropdownMenuItem(
                    value: 'MOBILE_MONEY_MANUAL',
                    child: Text('Mobile Money · confirmation manuelle'),
                  ),
                  DropdownMenuItem(
                    value: 'OTHER_MANUAL',
                    child: Text('Autre · confirmation manuelle'),
                  ),
                ],
                onChanged: _saving
                    ? null
                    : (value) {
                        if (value != null) setState(() => _method = value);
                      },
              ),
              const SizedBox(height: 8),
              TextFormField(
                controller: _notes,
                maxLength: 500,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Note (facultative)',
                ),
              ),
              const SizedBox(height: 5),
              const Text(
                'Cette action crée une tentative, pas une confirmation. Aucun agrégateur de paiement n’est appelé.',
                style: TextStyle(color: AppColors.muted, fontSize: 12),
              ),
              if (_error != null) _InlineError(_error!),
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
              : const Text('Créer la tentative'),
        ),
      ],
    );
  }
}

class _OutcomeDialog extends StatefulWidget {
  const _OutcomeDialog({required this.kind, required this.onSubmit});

  final String kind;
  final Future<void> Function(String detail, String key) onSubmit;

  @override
  State<_OutcomeDialog> createState() => _OutcomeDialogState();
}

class _OutcomeDialogState extends State<_OutcomeDialog> {
  final _formKey = GlobalKey<FormState>();
  final _detail = TextEditingController();
  final _key = newIdempotencyKey();
  bool _saving = false;
  String? _error;

  bool get _isConfirmation => widget.kind == 'CONFIRMED';

  @override
  void dispose() {
    _detail.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.onSubmit(_detail.text.trim(), _key);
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
    final title = _isConfirmation
        ? 'Confirmer l’encaissement'
        : widget.kind == 'FAILED'
        ? 'Signaler un échec'
        : 'Annuler la tentative';
    return AlertDialog(
      title: Text(title),
      content: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextFormField(
              controller: _detail,
              autofocus: true,
              minLines: 2,
              maxLines: 4,
              maxLength: _isConfirmation ? 1000 : 500,
              decoration: InputDecoration(
                labelText: _isConfirmation
                    ? 'Preuve / référence obligatoire'
                    : 'Motif obligatoire',
              ),
              validator: (value) {
                final text = value?.trim() ?? '';
                final minLength = _isConfirmation ? 1 : 1;
                final maxLength = _isConfirmation ? 1000 : 500;
                if (text.length < minLength || text.length > maxLength) {
                  return 'Saisissez un texte valide.';
                }
                return null;
              },
            ),
            if (_isConfirmation)
              const Text(
                'Confirmation manuelle uniquement. Saisissez une référence ou une description de la preuve vérifiée.',
                style: TextStyle(color: AppColors.muted, fontSize: 12),
              ),
            if (_error != null) _InlineError(_error!),
          ],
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

class _RefundDialog extends StatefulWidget {
  const _RefundDialog({required this.remainingXof, required this.onSubmit});

  final String remainingXof;
  final Future<void> Function(String amount, String reason, String key)
  onSubmit;

  @override
  State<_RefundDialog> createState() => _RefundDialogState();
}

class _RefundDialogState extends State<_RefundDialog> {
  final _formKey = GlobalKey<FormState>();
  final _amount = TextEditingController();
  final _reason = TextEditingController();
  final _key = newIdempotencyKey();
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _amount.dispose();
    _reason.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.onSubmit(_amount.text.trim(), _reason.text.trim(), _key);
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
      title: const Text('Rembourser'),
      content: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Reste remboursable : ${formatXof(widget.remainingXof)}',
                style: const TextStyle(color: AppColors.muted),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _amount,
                autofocus: true,
                keyboardType: TextInputType.number,
                maxLength: 20,
                decoration: const InputDecoration(labelText: 'Montant en XOF'),
                validator: (value) {
                  final amount = value?.trim() ?? '';
                  if (!RegExp(r'^[1-9]\d{0,19}$').hasMatch(amount)) {
                    return 'Saisissez un montant entier positif.';
                  }
                  if (BigInt.parse(amount) >
                      BigInt.parse(widget.remainingXof)) {
                    return 'Le montant dépasse le reste remboursable.';
                  }
                  return null;
                },
              ),
              TextFormField(
                controller: _reason,
                maxLength: 500,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Motif obligatoire',
                ),
                validator: (value) =>
                    (value?.trim().length ?? 0) < 2 ? 'Motif requis.' : null,
              ),
              if (_error != null) _InlineError(_error!),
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
              : const Text('Confirmer le remboursement'),
        ),
      ],
    );
  }
}

class _InlineError extends StatelessWidget {
  const _InlineError(this.message);

  final String message;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Align(
        alignment: Alignment.centerLeft,
        child: Text(
          message,
          style: const TextStyle(color: AppColors.danger, fontSize: 12),
        ),
      ),
    );
  }
}

String _errorMessage(Object error) => switch (error) {
  ApiException value => value.message,
  FormatException value => value.message,
  _ => 'Impossible de charger le ledger de paiement.',
};

String _formatOperationDate(DateTime value) {
  String pad(int part) => part.toString().padLeft(2, '0');
  final date = value.toLocal();
  return '${pad(date.day)}/${pad(date.month)}/${date.year} · '
      '${pad(date.hour)}:${pad(date.minute)}';
}
