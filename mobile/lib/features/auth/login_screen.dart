import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/auth_controller.dart';
import '../../theme/app_theme.dart';

enum _Mode { customer, staff }

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key, this.error});

  final Object? error;

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _fullNameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _otpController = TextEditingController();

  _Mode _mode = _Mode.customer;
  bool _isRegister = false;
  bool _otpSent = false;
  bool _isSubmitting = false;
  bool _obscurePassword = true;
  String? _localError;
  String? _info;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _fullNameController.dispose();
    _phoneController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _switchMode(_Mode mode) {
    setState(() {
      _mode = mode;
      _localError = null;
      _info = null;
      _otpSent = false;
      _otpController.clear();
    });
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _isSubmitting = true;
      _localError = null;
      _info = null;
    });
    try {
      final notifier = ref.read(authControllerProvider.notifier);
      if (_mode == _Mode.staff) {
        await notifier.signInStaff(
          email: _emailController.text,
          password: _passwordController.text,
        );
      } else if (!_otpSent) {
        if (_isRegister) {
          await notifier.registerCustomer(
            email: _emailController.text,
            fullName: _fullNameController.text,
            password: _passwordController.text,
            phone: _phoneController.text,
          );
        } else {
          await notifier.requestCustomerLogin(
            email: _emailController.text,
            password: _passwordController.text,
          );
        }
        if (mounted) {
          setState(() {
            _otpSent = true;
            _info =
                'Code envoyé à ${_emailController.text.trim()}. Saisissez le code à 6 chiffres.';
          });
        }
      } else {
        await notifier.verifyCustomerOtp(
          email: _emailController.text,
          code: _otpController.text,
          purpose: _isRegister ? 'register' : 'login',
        );
      }
    } on ApiException catch (e) {
      if (mounted) {
        setState(() => _localError = e.message);
      }
    } on FormatException catch (e) {
      if (mounted) {
        setState(() => _localError = e.message);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _localError = 'Une erreur est survenue. Réessayez.');
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final errorText =
        _localError ??
        switch (widget.error) {
          ApiException error => error.message,
          FormatException error => error.message,
          null => null,
          _ => 'Connexion impossible. Réessayez.',
        };

    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppColors.wine, AppColors.wineDark, AppColors.cocoa],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 430),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const _BrandMark(),
                    const SizedBox(height: 30),
                    const Text(
                      'Triple R Délices',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 30,
                        fontWeight: FontWeight.w800,
                        height: 1.1,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      _mode == _Mode.customer
                          ? 'Commandez vos douceurs, suivez votre commande.'
                          : 'Espace équipe : commandes et service.',
                      style: const TextStyle(
                        color: Colors.white70,
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 22),
                    _ModeSwitch(mode: _mode, onChanged: _switchMode),
                    const SizedBox(height: 14),
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(22),
                        child: Form(
                          key: _formKey,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                _mode == _Mode.staff
                                    ? 'Connexion équipe'
                                    : (_isRegister
                                          ? 'Créer un compte client'
                                          : 'Connexion client'),
                                style: Theme.of(context).textTheme.titleLarge,
                              ),
                              const SizedBox(height: 18),
                              if (_mode == _Mode.customer &&
                                  _isRegister &&
                                  !_otpSent) ...[
                                TextFormField(
                                  controller: _fullNameController,
                                  textInputAction: TextInputAction.next,
                                  decoration: const InputDecoration(
                                    labelText: 'Nom complet',
                                    prefixIcon: Icon(Icons.person_outline),
                                  ),
                                  validator: (v) =>
                                      (v == null || v.trim().length < 2)
                                      ? 'Saisissez votre nom.'
                                      : null,
                                ),
                                const SizedBox(height: 14),
                              ],
                              TextFormField(
                                controller: _emailController,
                                keyboardType: TextInputType.emailAddress,
                                autofillHints: const [AutofillHints.username],
                                textInputAction: TextInputAction.next,
                                enabled: !_otpSent,
                                decoration: const InputDecoration(
                                  labelText: 'Adresse e-mail',
                                  prefixIcon: Icon(Icons.alternate_email),
                                ),
                                validator: (value) {
                                  final email = value?.trim() ?? '';
                                  if (!email.contains('@') ||
                                      email.startsWith('@') ||
                                      email.endsWith('@')) {
                                    return 'Saisissez une adresse e-mail valide.';
                                  }
                                  return null;
                                },
                              ),
                              const SizedBox(height: 14),
                              if (_mode == _Mode.customer &&
                                  _isRegister &&
                                  !_otpSent) ...[
                                TextFormField(
                                  controller: _phoneController,
                                  keyboardType: TextInputType.phone,
                                  textInputAction: TextInputAction.next,
                                  decoration: const InputDecoration(
                                    labelText: 'Téléphone (optionnel)',
                                    prefixIcon: Icon(Icons.phone_outlined),
                                  ),
                                ),
                                const SizedBox(height: 14),
                              ],
                              TextFormField(
                                controller: _passwordController,
                                obscureText: _obscurePassword,
                                autofillHints: const [AutofillHints.password],
                                textInputAction: _mode == _Mode.staff
                                    ? TextInputAction.done
                                    : TextInputAction.next,
                                enabled: !_otpSent,
                                onFieldSubmitted: (_) =>
                                    _mode == _Mode.staff ? _submit() : null,
                                decoration: InputDecoration(
                                  labelText: 'Mot de passe',
                                  prefixIcon: const Icon(Icons.lock_outline),
                                  suffixIcon: IconButton(
                                    tooltip: _obscurePassword
                                        ? 'Afficher le mot de passe'
                                        : 'Masquer le mot de passe',
                                    onPressed: () => setState(
                                      () =>
                                          _obscurePassword = !_obscurePassword,
                                    ),
                                    icon: Icon(
                                      _obscurePassword
                                          ? Icons.visibility_outlined
                                          : Icons.visibility_off_outlined,
                                    ),
                                  ),
                                ),
                                validator: (value) {
                                  if ((value ?? '').isEmpty)
                                    return 'Saisissez votre mot de passe.';
                                  if (_mode == _Mode.customer &&
                                      _isRegister &&
                                      (value?.length ?? 0) < 8) {
                                    return '8 caractères minimum.';
                                  }
                                  return null;
                                },
                              ),
                              if (_mode == _Mode.customer && _otpSent) ...[
                                const SizedBox(height: 14),
                                TextFormField(
                                  controller: _otpController,
                                  keyboardType: TextInputType.number,
                                  textInputAction: TextInputAction.done,
                                  maxLength: 6,
                                  onFieldSubmitted: (_) => _submit(),
                                  decoration: const InputDecoration(
                                    labelText:
                                        'Code de vérification (6 chiffres)',
                                    prefixIcon: Icon(
                                      Icons.mark_email_read_outlined,
                                    ),
                                    counterText: '',
                                  ),
                                  validator: (v) {
                                    final code = (v ?? '').trim();
                                    if (!RegExp(r'^\d{6}$').hasMatch(code))
                                      return 'Entrez le code à 6 chiffres.';
                                    return null;
                                  },
                                ),
                              ],
                              if (_info != null) ...[
                                const SizedBox(height: 14),
                                _InfoBanner(message: _info!),
                              ],
                              if (errorText != null) ...[
                                const SizedBox(height: 14),
                                _ErrorBanner(message: errorText),
                              ],
                              const SizedBox(height: 18),
                              FilledButton(
                                onPressed: _isSubmitting ? null : _submit,
                                child: _isSubmitting
                                    ? const SizedBox.square(
                                        dimension: 21,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : Text(_buttonLabel()),
                              ),
                              if (_mode == _Mode.customer) ...[
                                const SizedBox(height: 8),
                                TextButton(
                                  onPressed: _isSubmitting
                                      ? null
                                      : () => setState(() {
                                          _isRegister = !_isRegister;
                                          _otpSent = false;
                                          _otpController.clear();
                                          _localError = null;
                                          _info = null;
                                        }),
                                  child: Text(
                                    _isRegister
                                        ? 'Déjà un compte ? Se connecter'
                                        : 'Pas de compte ? Créer un compte',
                                  ),
                                ),
                                if (_otpSent)
                                  TextButton(
                                    onPressed: _isSubmitting
                                        ? null
                                        : () => setState(() {
                                            _otpSent = false;
                                            _otpController.clear();
                                            _info = null;
                                          }),
                                    child: const Text(
                                      'Modifier mes informations',
                                    ),
                                  ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      _mode == _Mode.staff
                          ? 'Accès réservé au personnel autorisé.'
                          : 'Vos données restent protégées.',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white60,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  String _buttonLabel() {
    if (_mode == _Mode.staff) return 'Se connecter';
    if (_otpSent) return 'Valider le code';
    if (_isRegister) return 'Recevoir mon code';
    return 'Recevoir mon code';
  }
}

class _ModeSwitch extends StatelessWidget {
  const _ModeSwitch({required this.mode, required this.onChanged});
  final _Mode mode;
  final ValueChanged<_Mode> onChanged;

  @override
  Widget build(BuildContext context) {
    return SegmentedButton<_Mode>(
      segments: const [
        ButtonSegment(
          value: _Mode.customer,
          label: Text('Client'),
          icon: Icon(Icons.person_outline),
        ),
        ButtonSegment(
          value: _Mode.staff,
          label: Text('Équipe'),
          icon: Icon(Icons.badge_outlined),
        ),
      ],
      selected: {mode},
      onSelectionChanged: (s) => onChanged(s.first),
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? AppColors.peach
              : Colors.white.withValues(alpha: 0.15),
        ),
        foregroundColor: WidgetStateProperty.resolveWith(
          (states) => states.contains(WidgetState.selected)
              ? AppColors.cocoa
              : Colors.white,
        ),
        side: WidgetStatePropertyAll(
          BorderSide(color: Colors.white.withValues(alpha: 0.35)),
        ),
      ),
    );
  }
}

class _BrandMark extends StatelessWidget {
  const _BrandMark();

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.centerLeft,
      child: Container(
        width: 62,
        height: 62,
        decoration: BoxDecoration(
          color: AppColors.peach,
          borderRadius: BorderRadius.circular(20),
        ),
        alignment: Alignment.center,
        child: const Text(
          '3R',
          style: TextStyle(
            color: AppColors.cocoa,
            fontSize: 22,
            fontWeight: FontWeight.w900,
          ),
        ),
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.danger.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.danger.withValues(alpha: 0.25)),
      ),
      child: Text(
        message,
        style: const TextStyle(color: AppColors.danger, fontSize: 13),
      ),
    );
  }
}

class _InfoBanner extends StatelessWidget {
  const _InfoBanner({required this.message});
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.success.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.success.withValues(alpha: 0.25)),
      ),
      child: Text(
        message,
        style: const TextStyle(color: AppColors.success, fontSize: 13),
      ),
    );
  }
}
