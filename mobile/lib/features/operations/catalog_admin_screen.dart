import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api_client.dart';
import '../../core/auth/auth_controller.dart';
import '../../theme/app_theme.dart';
import '../customer/catalog_models.dart';
import '../customer/customer_repository.dart';

final _adminCatalogProvider = FutureProvider.autoDispose<List<CatalogProduct>>(
  (ref) => CustomerRepository(ref.watch(apiClientProvider)).fetchProducts(),
);

class CatalogAdminScreen extends ConsumerWidget {
  const CatalogAdminScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final products = ref.watch(_adminCatalogProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Catalogue (Staff)'),
        actions: [
          IconButton(
            tooltip: 'Actualiser',
            onPressed: () => ref.invalidate(_adminCatalogProvider),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: products.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.wine),
        ),
        error: (e, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              e is ApiException ? e.message : 'Erreur de chargement.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppColors.danger),
            ),
          ),
        ),
        data: (items) {
          if (items.isEmpty) {
            return const Center(
              child: Text(
                'Aucun produit dans le catalogue.',
                style: TextStyle(color: AppColors.muted),
              ),
            );
          }
          return RefreshIndicator(
            color: AppColors.wine,
            onRefresh: () async => ref.invalidate(_adminCatalogProvider),
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final p = items[i];
                return Card(
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: p.isAvailable
                          ? AppColors.success.withValues(alpha: 0.14)
                          : AppColors.danger.withValues(alpha: 0.14),
                      child: Icon(
                        p.isAvailable ? Icons.check : Icons.block,
                        color: p.isAvailable
                            ? AppColors.success
                            : AppColors.danger,
                      ),
                    ),
                    title: Text(
                      p.name,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      '${p.basePriceXof} F · ${p.isAvailable ? 'Disponible' : 'Indisponible'}',
                    ),
                    trailing: Text(
                      p.slug,
                      style: const TextStyle(
                        color: AppColors.muted,
                        fontSize: 11,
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
