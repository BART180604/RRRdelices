import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_theme.dart';
import 'catalog_models.dart';

class _DishPalette {
  const _DishPalette({
    required this.bgTop,
    required this.bgBottom,
    required this.accent,
  });

  final Color bgTop;
  final Color bgBottom;
  final Color accent;
}

const _palettes = <_DishPalette>[
  _DishPalette(
    bgTop: Color(0xFF2B1018),
    bgBottom: Color(0xFF12070B),
    accent: Color(0xFFE07A5F),
  ),
  _DishPalette(
    bgTop: Color(0xFF2E1A0E),
    bgBottom: Color(0xFF140B06),
    accent: Color(0xFFF2CC8F),
  ),
  _DishPalette(
    bgTop: Color(0xFF132620),
    bgBottom: Color(0xFF07120E),
    accent: Color(0xFF81B29A),
  ),
  _DishPalette(
    bgTop: Color(0xFF261229),
    bgBottom: Color(0xFF100712),
    accent: Color(0xFFD98CB3),
  ),
  _DishPalette(
    bgTop: Color(0xFF162033),
    bgBottom: Color(0xFF090D16),
    accent: Color(0xFF7FA6E8),
  ),
];

class SemiCircularMenuCarousel extends StatefulWidget {
  const SemiCircularMenuCarousel({
    super.key,
    required this.categories,
    required this.selectedCategory,
    required this.onCategoryChanged,
    required this.products,
    required this.onSelectProduct,
    required this.isLoading,
    this.errorMessage,
    this.onRetry,
  });

  final List<CatalogCategory> categories;
  final String? selectedCategory;
  final ValueChanged<String?> onCategoryChanged;
  final List<CatalogProduct> products;
  final ValueChanged<CatalogProduct> onSelectProduct;
  final bool isLoading;
  final String? errorMessage;
  final VoidCallback? onRetry;

  @override
  State<SemiCircularMenuCarousel> createState() =>
      _SemiCircularMenuCarouselState();
}

class _SemiCircularMenuCarouselState extends State<SemiCircularMenuCarousel> {
  late final PageController _pageController;
  int _activeIndex = 0;
  double _pageOffset = 0;
  bool _autoPlay = true;
  Timer? _autoPlayTimer;

  @override
  void initState() {
    super.initState();
    _pageController = PageController(viewportFraction: 0.72)
      ..addListener(_handlePageScroll);
    _startAutoPlay();
  }

  @override
  void didUpdateWidget(covariant SemiCircularMenuCarousel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selectedCategory != widget.selectedCategory ||
        oldWidget.products.length != widget.products.length) {
      _activeIndex = 0;
      _pageOffset = 0;
      if (_pageController.hasClients) {
        _pageController.jumpToPage(0);
      }
      _startAutoPlay();
    }
  }

  @override
  void dispose() {
    _autoPlayTimer?.cancel();
    _pageController
      ..removeListener(_handlePageScroll)
      ..dispose();
    super.dispose();
  }

  void _handlePageScroll() {
    if (!_pageController.hasClients) return;
    setState(() {
      _pageOffset = _pageController.page ?? _activeIndex.toDouble();
    });
  }

  void _startAutoPlay() {
    _autoPlayTimer?.cancel();
    if (!_autoPlay || widget.products.length <= 1) return;
    _autoPlayTimer = Timer.periodic(const Duration(seconds: 7), (_) {
      if (!mounted || !_pageController.hasClients || widget.products.isEmpty) {
        return;
      }
      final next = (_activeIndex + 1) % widget.products.length;
      _goToPage(next);
    });
  }

  void _toggleAutoPlay() {
    setState(() => _autoPlay = !_autoPlay);
    _startAutoPlay();
  }

  void _goToPage(int index) {
    if (!_pageController.hasClients || widget.products.isEmpty) return;
    final safe = index.clamp(0, widget.products.length - 1);
    _pageController.animateToPage(
      safe,
      duration: const Duration(milliseconds: 420),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.products;
    final safeIndex = items.isEmpty ? 0 : _activeIndex % items.length;
    final palette = _palettes[safeIndex % _palettes.length];
    final activeItem = items.isNotEmpty ? items[safeIndex] : null;

    return AnimatedContainer(
      duration: const Duration(milliseconds: 600),
      curve: Curves.easeInOut,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [palette.bgTop, palette.bgBottom],
        ),
      ),
      child: SafeArea(
        top: false,
        bottom: false,
        child: Column(
          children: [
            const SizedBox(height: 12),
            _buildHeader(palette, items.length, safeIndex),
            const SizedBox(height: 12),
            _buildCategoryBar(palette),
            const SizedBox(height: 14),
            Expanded(
              child: widget.isLoading
                  ? const Center(
                      child: CircularProgressIndicator(color: Colors.white),
                    )
                  : widget.errorMessage != null
                  ? _buildErrorState()
                  : items.isEmpty
                  ? _buildEmptyState()
                  : _buildCarouselContent(items, activeItem!, palette),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader(_DishPalette palette, int total, int safeIndex) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18),
      child: Row(
        children: [
          const Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'NOTRE MENU',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 18,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.6,
                  ),
                ),
                SizedBox(height: 2),
                Text(
                  'Frais, gourmand, fait avec soin.',
                  style: TextStyle(color: Colors.white70, fontSize: 12),
                ),
              ],
            ),
          ),
          if (total > 1) ...[
            Text(
              '${safeIndex + 1} / $total',
              style: const TextStyle(
                color: Colors.white70,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(width: 8),
            IconButton(
              tooltip: _autoPlay ? 'Mettre en pause' : 'Lecture auto',
              onPressed: _toggleAutoPlay,
              style: IconButton.styleFrom(
                backgroundColor: Colors.white.withValues(alpha: 0.12),
                foregroundColor: Colors.white,
              ),
              icon: Icon(
                _autoPlay ? Icons.pause_rounded : Icons.play_arrow_rounded,
                size: 20,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildCategoryBar(_DishPalette palette) {
    return SizedBox(
      height: 38,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 18),
        children: [
          _CategoryPill(
            label: 'Tout',
            selected: widget.selectedCategory == null,
            accent: palette.accent,
            onTap: () => widget.onCategoryChanged(null),
          ),
          for (final c in widget.categories)
            Padding(
              padding: const EdgeInsets.only(left: 8),
              child: _CategoryPill(
                label: c.name,
                selected: widget.selectedCategory == c.slug,
                accent: palette.accent,
                onTap: () => widget.onCategoryChanged(c.slug),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildCarouselContent(
    List<CatalogProduct> items,
    CatalogProduct activeItem,
    _DishPalette palette,
  ) {
    return Column(
      children: [
        Expanded(
          child: Stack(
            alignment: Alignment.center,
            children: [
              // Subtle decorative semi-circular arc ring behind the dishes
              Positioned(
                bottom: -110,
                child: Container(
                  width: 340,
                  height: 340,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: palette.accent.withValues(alpha: 0.22),
                      width: 1.5,
                    ),
                  ),
                ),
              ),
              PageView.builder(
                controller: _pageController,
                itemCount: items.length,
                onPageChanged: (index) {
                  setState(() => _activeIndex = index);
                  _startAutoPlay();
                },
                itemBuilder: (context, index) {
                  final product = items[index];
                  final delta = index - _pageOffset;
                  final absDelta = delta.abs().clamp(0.0, 2.0);
                  // Semi-circular arc positioning
                  final arcY = math.pow(absDelta, 1.5) * 42.0;
                  final scale = (1.0 - absDelta * 0.22).clamp(0.68, 1.0);
                  final opacity = (1.0 - absDelta * 0.42).clamp(0.35, 1.0);
                  final rotation = (delta * 0.08).clamp(-0.22, 0.22);

                  return Center(
                    child: Opacity(
                      opacity: opacity,
                      child: Transform.translate(
                        offset: Offset(0, arcY.toDouble()),
                        child: Transform.rotate(
                          angle: rotation,
                          child: Transform.scale(
                            scale: scale,
                            child: _CarouselDishImage(
                              product: product,
                              accent: palette.accent,
                              isActive: index == _activeIndex,
                              onTap: () {
                                if (index == _activeIndex) {
                                  widget.onSelectProduct(product);
                                } else {
                                  _goToPage(index);
                                }
                              },
                            ),
                          ),
                        ),
                      ),
                    ),
                  );
                },
              ),
              if (items.length > 1) ...[
                Positioned(
                  left: 10,
                  child: _ArrowButton(
                    icon: Icons.chevron_left_rounded,
                    onTap: () {
                      final prev =
                          (_activeIndex - 1 + items.length) % items.length;
                      _goToPage(prev);
                    },
                  ),
                ),
                Positioned(
                  right: 10,
                  child: _ArrowButton(
                    icon: Icons.chevron_right_rounded,
                    onTap: () {
                      final next = (_activeIndex + 1) % items.length;
                      _goToPage(next);
                    },
                  ),
                ),
              ],
            ],
          ),
        ),
        _ActiveDishPanel(
          product: activeItem,
          palette: palette,
          itemCount: items.length,
          activeIndex: _activeIndex,
          onDotTap: _goToPage,
          onOrder: () => widget.onSelectProduct(activeItem),
        ),
      ],
    );
  }

  Widget _buildErrorState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.error_outline, color: Colors.white70, size: 36),
            const SizedBox(height: 10),
            Text(
              widget.errorMessage ?? 'Erreur de chargement du menu.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Colors.white70),
            ),
            if (widget.onRetry != null) ...[
              const SizedBox(height: 14),
              FilledButton.tonal(
                onPressed: widget.onRetry,
                child: const Text('Réessayer'),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return const Center(
      child: Padding(
        padding: EdgeInsets.all(24),
        child: Text(
          'Aucun produit disponible pour le moment.',
          textAlign: TextAlign.center,
          style: TextStyle(color: Colors.white70),
        ),
      ),
    );
  }
}

class _CategoryPill extends StatelessWidget {
  const _CategoryPill({
    required this.label,
    required this.selected,
    required this.accent,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final Color accent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? Colors.white : Colors.white.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? accent : Colors.white.withValues(alpha: 0.2),
          ),
        ),
        child: Center(
          child: Text(
            label,
            style: TextStyle(
              color: selected ? AppColors.wineDark : Colors.white,
              fontSize: 12,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ),
    );
  }
}

class _CarouselDishImage extends StatelessWidget {
  const _CarouselDishImage({
    required this.product,
    required this.accent,
    required this.isActive,
    required this.onTap,
  });

  final CatalogProduct product;
  final Color accent;
  final bool isActive;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 240,
        height: 240,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          boxShadow: isActive
              ? [
                  BoxShadow(
                    color: accent.withValues(alpha: 0.35),
                    blurRadius: 36,
                    spreadRadius: 4,
                  ),
                ]
              : [],
          border: Border.all(
            color: isActive
                ? accent.withValues(alpha: 0.85)
                : Colors.white.withValues(alpha: 0.2),
            width: isActive ? 3 : 1.5,
          ),
        ),
        child: ClipOval(
          child: product.imageUrl != null && product.imageUrl!.isNotEmpty
              ? Image.network(
                  product.imageUrl!,
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) => _fallbackImage(),
                )
              : _fallbackImage(),
        ),
      ),
    );
  }

  Widget _fallbackImage() {
    return Container(
      color: Colors.white.withValues(alpha: 0.08),
      child: const Center(
        child: Icon(Icons.restaurant_menu, color: Colors.white54, size: 54),
      ),
    );
  }
}

class _ArrowButton extends StatelessWidget {
  const _ArrowButton({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.black.withValues(alpha: 0.35),
      shape: const CircleBorder(),
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Padding(
          padding: const EdgeInsets.all(8),
          child: Icon(icon, color: Colors.white, size: 24),
        ),
      ),
    );
  }
}

class _ActiveDishPanel extends StatelessWidget {
  const _ActiveDishPanel({
    required this.product,
    required this.palette,
    required this.itemCount,
    required this.activeIndex,
    required this.onDotTap,
    required this.onOrder,
  });

  final CatalogProduct product;
  final _DishPalette palette;
  final int itemCount;
  final int activeIndex;
  final ValueChanged<int> onDotTap;
  final VoidCallback onOrder;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.32),
        border: Border(
          top: BorderSide(color: Colors.white.withValues(alpha: 0.12)),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (itemCount > 1) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: List.generate(
                itemCount > 10 ? 10 : itemCount,
                (i) => GestureDetector(
                  onTap: () => onDotTap(i),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: i == activeIndex ? 22 : 6,
                    height: 6,
                    decoration: BoxDecoration(
                      color: i == activeIndex
                          ? palette.accent
                          : Colors.white.withValues(alpha: 0.3),
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 260),
            child: Column(
              key: ValueKey(product.id),
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            product.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          if (product.description != null &&
                              product.description!.trim().isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Text(
                              product.description!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white70,
                                fontSize: 12.5,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: palette.accent.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: palette.accent.withValues(alpha: 0.6),
                        ),
                      ),
                      child: Text(
                        '${product.basePriceXof} F',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                          fontSize: 13,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: product.isAvailable ? onOrder : null,
                    style: FilledButton.styleFrom(
                      backgroundColor: Colors.white,
                      foregroundColor: AppColors.wineDark,
                      disabledBackgroundColor: Colors.white24,
                      disabledForegroundColor: Colors.white60,
                    ),
                    icon: Icon(
                      product.isAvailable
                          ? Icons.shopping_bag_outlined
                          : Icons.block,
                      size: 18,
                    ),
                    label: Text(
                      product.isAvailable
                          ? 'Personnaliser & ajouter'
                          : 'Indisponible',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
