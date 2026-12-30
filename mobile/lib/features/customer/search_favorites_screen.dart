import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import 'catalog_models.dart';

class SearchFavoritesScreen extends StatefulWidget {
  const SearchFavoritesScreen({
    super.key,
    required this.products,
    required this.favoriteIds,
    required this.onToggleFavorite,
    required this.onSelectProduct,
    this.initialShowFavoritesOnly = false,
  });

  final List<CatalogProduct> products;
  final Set<String> favoriteIds;
  final ValueChanged<String> onToggleFavorite;
  final ValueChanged<CatalogProduct> onSelectProduct;
  final bool initialShowFavoritesOnly;

  @override
  State<SearchFavoritesScreen> createState() => _SearchFavoritesScreenState();
}

class _SearchFavoritesScreenState extends State<SearchFavoritesScreen> {
  final _queryController = TextEditingController();
  late bool _favoritesOnly;
  late Set<String> _favorites;

  @override
  void initState() {
    super.initState();
    _favoritesOnly = widget.initialShowFavoritesOnly;
    _favorites = Set<String>.from(widget.favoriteIds);
  }

  @override
  void dispose() {
    _queryController.dispose();
    super.dispose();
  }

  void _toggle(String id) {
    setState(() {
      if (_favorites.contains(id)) {
        _favorites.remove(id);
      } else {
        _favorites.add(id);
      }
    });
    widget.onToggleFavorite(id);
  }

  @override
  Widget build(BuildContext context) {
    final q = _queryController.text.trim().toLowerCase();
    final filtered = widget.products.where((p) {
      if (_favoritesOnly && !_favorites.contains(p.id)) return false;
      if (q.isEmpty) return true;
      final nameMatch = p.name.toLowerCase().contains(q);
      final descMatch = (p.description ?? '').toLowerCase().contains(q);
      return nameMatch || descMatch;
    }).toList();

    return Scaffold(
      appBar: AppBar(
        title: Text(_favoritesOnly ? 'Mes favoris' : 'Rechercher'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            child: TextField(
              controller: _queryController,
              onChanged: (_) => setState(() {}),
              decoration: InputDecoration(
                hintText: 'Rechercher un plat, un dessert...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: q.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _queryController.clear();
                          setState(() {});
                        },
                      )
                    : null,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                FilterChip(
                  label: Text('Favoris (${_favorites.length})'),
                  selected: _favoritesOnly,
                  onSelected: (v) => setState(() => _favoritesOnly = v),
                ),
                const SizedBox(width: 8),
                Text(
                  '${filtered.length} résultat(s)',
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Expanded(
            child: filtered.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        _favoritesOnly
                            ? 'Aucun favori pour le moment.'
                            : 'Aucun plat ne correspond à votre recherche.',
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: AppColors.muted),
                      ),
                    ),
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: filtered.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final p = filtered[i];
                      final isFav = _favorites.contains(p.id);
                      return Card(
                        child: ListTile(
                          onTap: p.isAvailable
                              ? () => widget.onSelectProduct(p)
                              : null,
                          leading: ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child: SizedBox(
                              width: 52,
                              height: 52,
                              child:
                                  p.imageUrl != null && p.imageUrl!.isNotEmpty
                                  ? Image.network(
                                      p.imageUrl!,
                                      fit: BoxFit.cover,
                                      errorBuilder: (_, _, _) => const Icon(
                                        Icons.restaurant_menu,
                                        color: AppColors.muted,
                                      ),
                                    )
                                  : Container(
                                      color: AppColors.peach.withValues(
                                        alpha: 0.5,
                                      ),
                                      child: const Icon(
                                        Icons.restaurant_menu,
                                        color: AppColors.wine,
                                      ),
                                    ),
                            ),
                          ),
                          title: Text(
                            p.name,
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                          subtitle: Text(
                            '${p.basePriceXof} F${p.isAvailable ? '' : ' · Indisponible'}',
                            style: const TextStyle(
                              color: AppColors.wine,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          trailing: IconButton(
                            icon: Icon(
                              isFav ? Icons.favorite : Icons.favorite_border,
                              color: isFav ? Colors.pink : AppColors.muted,
                            ),
                            onPressed: () => _toggle(p.id),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
