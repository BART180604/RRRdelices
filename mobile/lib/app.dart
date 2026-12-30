import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/auth/auth_controller.dart';
import 'core/auth/staff_profile.dart';
import 'features/auth/login_screen.dart';
import 'features/customer/customer_home_screen.dart';
import 'features/orders/orders_screen.dart';
import 'theme/app_theme.dart';

class TripleRStaffApp extends StatelessWidget {
  const TripleRStaffApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Triple R',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      home: const _AuthGate(),
    );
  }
}

class _AuthGate extends ConsumerWidget {
  const _AuthGate();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authControllerProvider);
    return auth.when(
      loading: () => const _StartupScreen(),
      error: (error, _) => LoginScreen(error: error),
      data: (session) {
        if (session == null) return const LoginScreen();
        if (session.isCustomer) {
          return CustomerHomeScreen(profile: session.customerProfile!);
        }
        final profile = session.staffProfile as StaffProfile;
        if (!profile.canReadOrders) {
          return _PermissionScreen(profile: profile);
        }
        return OrdersScreen(profile: profile);
      },
    );
  }
}

class _StartupScreen extends StatelessWidget {
  const _StartupScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(child: CircularProgressIndicator(color: AppColors.wine)),
    );
  }
}

class _PermissionScreen extends ConsumerWidget {
  const _PermissionScreen({required this.profile});

  final StaffProfile profile;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(title: const Text('Triple R · Opérations')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.lock_person_outlined,
                  size: 44,
                  color: AppColors.wine,
                ),
                const SizedBox(height: 16),
                Text(
                  'Accès opérations non autorisé',
                  style: Theme.of(context).textTheme.titleLarge,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  '${profile.fullName}, votre compte ne dispose pas de la permission de lecture des commandes.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: AppColors.muted),
                ),
                const SizedBox(height: 20),
                FilledButton.tonal(
                  onPressed: () =>
                      ref.read(authControllerProvider.notifier).signOut(),
                  child: const Text('Se déconnecter'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
