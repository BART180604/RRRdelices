'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Heart,
  Loader2,
  Pause,
  Play,
} from 'lucide-react';
import {
  formatXof,
} from '@/data/menu';
import { CatalogOptionsSelector, areCatalogOptionsValid } from '@/components/CatalogOptionsSelector';
import {
  toMenuItem,
  useCatalogCategories,
  useCatalogProduct,
  useCatalogProducts,
} from '@/lib/catalog';
import { useCartStore } from '@/store/cart';
import { useFavoritesStore } from '@/store/favorites';
import { useToastStore } from '@/store/toast';
import { useShowcaseStore } from '@/store/showcase';
import { AmbientMoodEffect } from '@/components/AmbientMoodEffect';
import { DishReviewsDrawer } from '@/components/DishReviewsDrawer';
import { DiscoveryReveal, triggerFlyToCart } from '@/components/ProInteractions';

interface SemiCircularMenuCarouselProps {
  mode?: 'landing' | 'menu-page';
}

export function SemiCircularMenuCarousel({ mode = 'landing' }: SemiCircularMenuCarouselProps) {
  const isMenuPage = mode === 'menu-page';
  const [selectedCategory, setSelectedCategory] = useState<string>('Tout');
  const [activeIndex, setActiveIndex] = useState(0);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [btnState, setBtnState] = useState<'idle' | 'adding' | 'done'>('idle');
  const [autoPlay, setAutoPlay] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const pauseUntilRef = useRef<number>(0);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  const addLine = useCartStore((s) => s.addLine);
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const pushToast = useToastStore((s) => s.push);
  const setActiveTheme = useShowcaseStore((s) => s.setActiveTheme);
  const fallbackTheme = useShowcaseStore((s) => s.activeTheme);
  const categoriesQuery = useCatalogCategories();
  const productsQuery = useCatalogProducts(
    isMenuPage && selectedCategory !== 'Tout' ? selectedCategory : undefined,
  );
  const items = useMemo(
    () => (productsQuery.data ?? []).map(toMenuItem),
    [productsQuery.data],
  );
  const categories = [
    { id: 'Tout', label: 'Tout' },
    ...(categoriesQuery.data ?? []).map((category) => ({
      id: category.slug,
      label: category.name,
    })),
  ];

  const safeIndex = items.length > 0 ? activeIndex % items.length : 0;
  const item = items[safeIndex];
  const productDetailQuery = useCatalogProduct(item?.slug ?? '');
  const detailedItem = useMemo(
    () => (productDetailQuery.data ? toMenuItem(productDetailQuery.data) : undefined),
    [productDetailQuery.data],
  );
  const theme = item?.theme ?? fallbackTheme;
  const galleryImages = useMemo(() => {
    if (!item) return [];
    if (item.images && item.images.length > 0) return item.images;
    return item.image ? [item.image] : [];
  }, [item]);
  const safePhotoIndex = galleryImages.length > 0 ? activePhotoIndex % galleryImages.length : 0;
  const currentImage = galleryImages[safePhotoIndex] ?? null;
  const hasMultiplePhotos = galleryImages.length > 1;
  const isFav = item ? favoriteIds.includes(item.id) : false;
  const optionGroups = detailedItem?.optionGroups ?? [];
  const selectedOptions = optionGroups.flatMap((group) =>
    group.options.filter((option) => selectedOptionIds.includes(option.id)),
  );
  const unitPriceXof =
    (item?.basePriceXof ?? 0n) +
    selectedOptions.reduce((sum, option) => sum + option.priceDeltaXof, 0n);

  // Synchronize the active dish theme with the entire landing page
  useEffect(() => {
    if (item) setActiveTheme(theme);
  }, [item, theme, setActiveTheme]);

  useEffect(() => {
    setActiveIndex(0);
    setSelectedOptionIds([]);
    setQty(1);
  }, [selectedCategory]);

  useEffect(() => {
    setSelectedOptionIds([]);
    setActivePhotoIndex(0);
    setQty(1);
  }, [item?.id]);

  // Automatic fluid cycling every 7 seconds unless user interacts, hovers or pauses
  useEffect(() => {
    if (!autoPlay || isHovered || items.length <= 1) return;
    const timer = window.setInterval(() => {
      if (Date.now() < pauseUntilRef.current) return;
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [autoPlay, isHovered, items.length]);

  function markInteraction() {
    pauseUntilRef.current = Date.now() + 9000;
  }

  function handleCategoryChange(cat: string) {
    markInteraction();
    setSelectedCategory(cat);
    setActiveIndex(0);
  }

  function handlePrev() {
    markInteraction();
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  }

  function handleNext() {
    markInteraction();
    setActiveIndex((prev) => (prev + 1) % items.length);
  }

  function handleToggleFavorite() {
    if (!item) return;
    const adding = !favoriteIds.includes(item.id);
    toggleFavorite(item.id);
    pushToast({
      tone: 'info',
      title: adding ? 'Ajouté aux favoris' : 'Retiré des favoris',
      description: item.name,
    });
  }

  function handleAddToCart() {
    if (
      !item ||
      !detailedItem?.available ||
      productDetailQuery.isPending ||
      productDetailQuery.isError ||
      btnState !== 'idle'
    ) {
      return;
    }
    if (!areCatalogOptionsValid(optionGroups, selectedOptionIds)) {
      pushToast({
        tone: 'warning',
        title: 'Options à vérifier',
        description: 'Choisissez les options requises avant de continuer.',
      });
      return;
    }
    setBtnState('adding');
    triggerFlyToCart(addBtnRef.current);

    window.setTimeout(() => {
      addLine({
        itemId: item.id,
        slug: item.slug,
        name: item.name,
        symbol: item.symbol,
        themeBg: theme.bg,
        optionIds: [...selectedOptionIds],
        selectedOptions: selectedOptions.map((option) => ({
          id: option.id,
          name: option.name,
          priceDeltaXof: option.priceDeltaXof,
        })),
        unitPriceXof,
        quantity: qty,
      });
      setBtnState('done');
      pushToast({
        tone: 'success',
        title: 'Ajouté au panier',
        description: `${qty} × ${item.name} (${formatXof(unitPriceXof * BigInt(qty))})`,
      });
      window.setTimeout(() => setBtnState('idle'), 1400);
    }, 320);
  }

  if (productsQuery.isPending) {
    return (
      <section
        id="notre-carte"
        className="flex min-h-[50vh] items-center justify-center px-6 py-24 text-center text-white"
        role="status"
      >
        <div className="w-full max-w-xl animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.05] p-12 backdrop-blur-xl">
          <div className="mx-auto h-8 w-40 rounded-full bg-white/10" />
          <div className="mx-auto mt-4 h-4 w-64 max-w-full rounded-full bg-white/10" />
          <p className="mt-6 text-xs text-white/60">Chargement de la carte…</p>
        </div>
      </section>
    );
  }

  if (productsQuery.isError) {
    return (
      <section
        id="notre-carte"
        className="flex min-h-[50vh] items-center justify-center px-6 py-24 text-center text-white"
      >
        <div className="max-w-md rounded-[2rem] border border-red-200/15 bg-red-950/25 p-10 backdrop-blur-xl">
          <h2 className="font-serif text-3xl font-semibold">La carte est momentanément indisponible</h2>
          <p className="mt-3 text-sm text-white/65">Réessaie dans un instant.</p>
          <button
            type="button"
            onClick={() => void productsQuery.refetch()}
            className="mt-6 rounded-full border border-white/20 px-5 py-2.5 text-xs font-bold transition hover:bg-white/10"
          >
            Réessayer
          </button>
        </div>
      </section>
    );
  }

  if (!item) {
    return (
      <section
        id="notre-carte"
        className="flex min-h-[50vh] items-center justify-center px-6 py-24 text-center text-white"
      >
        <div className="max-w-md rounded-[2rem] border border-white/10 bg-white/[0.04] p-10 backdrop-blur-xl">
          <h2 className="font-serif text-3xl font-semibold">
            {isMenuPage ? 'Cette catégorie est vide' : 'La carte se prépare'}
          </h2>
          <p className="mt-3 text-sm text-white/65">
            Les articles du catalogue apparaîtront ici dès qu’ils seront publiés.
          </p>
          {isMenuPage && selectedCategory !== 'Tout' && (
            <button
              type="button"
              onClick={() => handleCategoryChange('Tout')}
              className="mt-6 rounded-full border border-white/20 px-5 py-2.5 text-xs font-bold transition hover:bg-white/10"
            >
              Voir toutes les catégories
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      id="notre-carte"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden text-white transition-colors duration-700 ease-out ${isMenuPage ? 'min-h-screen pb-28 pt-24 md:pb-16 md:pt-28' : 'py-20 md:py-28'}`}
      style={
        isMenuPage
          ? {
              background: `radial-gradient(circle at 50% 35%, ${theme.bgLight} 0%, ${theme.bg} 55%, ${theme.bgDark} 100%)`,
            }
          : undefined
      }
    >
      {/* Ambient effect: ice bubbles for drinks, warm smoke & spice embers for dishes */}
      <AmbientMoodEffect kind={item.kind} />

      {/* Large editorial watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none text-center font-black uppercase leading-none tracking-[0.14em] transition-colors duration-700 text-[22vw] md:text-[16vw]"
        style={{ color: theme.watermark }}
      >
        {item.watermarkWord}
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-5 md:px-10">
        {/* Top header row */}
        {!isMenuPage ? (
          <div className="flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
            <DiscoveryReveal>
              <h2 className="font-serif text-3xl font-bold sm:text-4xl lg:text-5xl">Notre carte</h2>
              <p className="mt-2 max-w-md text-base text-white/80">
                Choisissez un plat ou une boisson, puis personnalisez-le selon vos envies.
              </p>
            </DiscoveryReveal>

          </div>
        ) : (
          <div className="mb-8 flex flex-col gap-5">
            <DiscoveryReveal>
              <h1 className="font-serif text-3xl font-bold sm:text-4xl lg:text-5xl">La carte Triple R Délices</h1>
              <p className="mt-2 max-w-xl text-base text-white/80">
                Parcourez nos catégories, ajoutez vos favoris et composez votre commande en un clic.
              </p>
            </DiscoveryReveal>

            {/* Glassmorphic Category Pills on Mobile/Tablet */}
            <DiscoveryReveal delay={0.1}>
              <div className="flex flex-wrap gap-2 lg:hidden">
                {categories.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange(cat.id)}
                      className="rounded-full border px-4 py-2 text-xs font-bold backdrop-blur-xl transition-all"
                      style={
                        active
                          ? {
                              backgroundColor: theme.accent,
                              color: theme.accentText,
                              borderColor: theme.accent,
                            }
                          : {
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: 'rgba(255,255,255,0.92)',
                              borderColor: 'rgba(255,255,255,0.25)',
                            }
                      }
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </DiscoveryReveal>
          </div>
        )}

        {/* Main grid layout */}
        <div className={`grid grid-cols-1 items-center gap-10 lg:grid-cols-12 ${isMenuPage ? 'mt-4' : 'mt-12'}`}>
          {/* Left Column: Glassmorphic categories (on /menu) + Product Story */}
          <DiscoveryReveal
            variant="left"
            className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-3 lg:items-start lg:text-left"
          >
            {isMenuPage && (
              <div aria-label="Catégories" className="mb-7 hidden flex-wrap gap-2 lg:flex">
                {categories.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryChange(cat.id)}
                      className="rounded-full border px-4 py-2 text-xs font-bold backdrop-blur-xl transition-all hover:scale-[1.03]"
                      style={
                        active
                          ? {
                              backgroundColor: theme.accent,
                              color: theme.accentText,
                              borderColor: theme.accent,
                            }
                          : {
                              backgroundColor: 'rgba(255, 255, 255, 0.1)',
                              color: 'rgba(255, 255, 255, 0.92)',
                              borderColor: 'rgba(255, 255, 255, 0.25)',
                            }
                      }
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Category badge + honest availability status + Favorite Heart */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase">
                {item.category}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                  item.available
                    ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                    : 'border-amber-300/45 bg-amber-500/25 text-amber-100'
                }`}
              >
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${item.available ? 'bg-emerald-300' : 'bg-amber-300'}`} />
                <span>{item.available ? 'Disponible' : 'Indisponible'}</span>
              </span>
              <button
                type="button"
                onClick={handleToggleFavorite}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-pressed={isFav}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/10 backdrop-blur-md transition hover:scale-110 active:scale-95"
              >
                <Heart className={`h-4 w-4 transition-colors ${isFav ? 'fill-[#E91E63] text-[#E91E63]' : 'text-white'}`} />
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 14, clipPath: 'inset(0 0 18% 0)' }}
                animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center lg:items-start"
              >
                <h3 className="mt-3 font-serif text-3xl font-bold leading-tight sm:text-4xl">{item.name}</h3>
                <p className="mt-4 max-w-sm text-base leading-relaxed text-white/85">{item.description}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
              {item.ingredients.map((ing) => (
                <span key={ing} className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium">
                  {ing}
                </span>
              ))}
            </div>

            <div className="mt-6 flex items-baseline gap-2">
              <span className="text-xs font-semibold text-white/70">À partir de</span>
              <span className="text-3xl font-black tracking-tight">{formatXof(item.basePriceXof)}</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link
                href={`/menu/${item.slug}`}
                className="rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-semibold backdrop-blur-md transition hover:bg-white/20"
              >
                Voir la fiche
              </Link>
              {!isMenuPage && (
                <Link href="/menu" className="text-xs font-semibold text-white/90 underline underline-offset-4 hover:text-white">
                  Voir toute la carte
                </Link>
              )}
            </div>
          </DiscoveryReveal>

          {/* Center: Featured photo + semi-circular arc carousel */}
          <div className="order-1 flex flex-col items-center lg:order-2 lg:col-span-5">
            <DiscoveryReveal
              as="div"
              variant="image"
              className="relative flex h-[310px] w-[310px] items-center justify-center sm:h-[400px] sm:w-[400px] lg:h-[450px] lg:w-[450px]"
            >
              <div
                aria-hidden="true"
                className="absolute inset-2 rounded-full blur-3xl transition-all duration-700"
                style={{ backgroundColor: theme.glow }}
              />
              <div
                className="group relative h-72 w-72 overflow-hidden rounded-full border-2 shadow-2xl transition-all duration-700 sm:h-96 sm:w-96 lg:h-[420px] lg:w-[420px]"
                style={{
                  borderColor: theme.glassBorder,
                  boxShadow: `0 32px 90px rgba(0,0,0,0.52), 0 0 70px ${theme.glow}`,
                }}
              >
                {currentImage ? (
                  <Image
                    key={`${item.id}-${safePhotoIndex}`}
                    src={currentImage}
                    alt={`${item.name}${hasMultiplePhotos ? ` — photo ${safePhotoIndex + 1}/${galleryImages.length}` : ''}`}
                    fill
                    priority
                    quality={95}
                    sizes="(max-width: 640px) 288px, (max-width: 1024px) 384px, 420px"
                    className="animate-subtle-reveal object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full items-center justify-center font-serif text-8xl text-white/75">
                    {item.symbol}
                  </span>
                )}
                {hasMultiplePhotos && (
                  <>
                    <button
                      type="button"
                      aria-label="Photo précédente du plat"
                      onClick={(event) => {
                        event.stopPropagation();
                        markInteraction();
                        setActivePhotoIndex(
                          (prev) => (prev - 1 + galleryImages.length) % galleryImages.length,
                        );
                      }}
                      className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white/90 opacity-80 backdrop-blur-md transition hover:scale-105 hover:bg-black/65 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Photo suivante du plat"
                      onClick={(event) => {
                        event.stopPropagation();
                        markInteraction();
                        setActivePhotoIndex((prev) => (prev + 1) % galleryImages.length);
                      }}
                      className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white/90 opacity-80 backdrop-blur-md transition hover:scale-105 hover:bg-black/65 hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    <div
                      className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/20 bg-black/45 px-2.5 py-1.5 backdrop-blur-md"
                      role="tablist"
                      aria-label={`Photos de ${item.name}`}
                    >
                      {galleryImages.map((imgUrl, photoIdx) => {
                        const isActivePhoto = photoIdx === safePhotoIndex;
                        return (
                          <button
                            key={`${imgUrl}-${photoIdx}`}
                            type="button"
                            role="tab"
                            aria-selected={isActivePhoto}
                            aria-label={`Afficher la photo ${photoIdx + 1} sur ${galleryImages.length}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              markInteraction();
                              setActivePhotoIndex(photoIdx);
                            }}
                            className={`h-2 rounded-full transition-all duration-300 ${
                              isActivePhoto
                                ? 'w-5 bg-[#FFE0B8]'
                                : 'w-2 bg-white/45 hover:bg-white/80'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
              {/* Floating favorite button on photo */}
              <button
                type="button"
                onClick={handleToggleFavorite}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                className="absolute right-6 top-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/45 backdrop-blur-md transition hover:scale-110 active:scale-95"
              >
                <Heart className={`h-5 w-5 transition-colors ${isFav ? 'fill-[#E91E63] text-[#E91E63]' : 'text-white'}`} />
              </button>
            </DiscoveryReveal>

            {/* Semi-circular arc selector */}
            <div className="relative -mt-4 flex w-full max-w-lg flex-col items-center">
              <div
                aria-hidden="true"
                className="pointer-events-none h-16 w-[94%] rounded-b-[100%] border-b border-dashed border-white/25"
              />
              <div className="relative -mt-12 flex items-start justify-center gap-2.5 sm:gap-3.5">
                {items.map((entry, idx) => {
                  const active = idx === safeIndex;
                  const mid = (items.length - 1) / 2;
                  const offset = idx - mid;
                  const arcY = Math.round(offset * offset * 5);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`Sélectionner ${entry.name}`}
                      className={`group relative overflow-hidden rounded-full border-2 transition-all duration-500 ${
                        active
                          ? 'h-16 w-16 border-white shadow-xl sm:h-[72px] sm:w-[72px]'
                          : 'h-12 w-12 border-white/35 opacity-75 hover:opacity-100 sm:h-14 sm:w-14'
                      }`}
                      style={{
                        transform: `translateY(${arcY}px)${active ? ' scale(1.1)' : ''}`,
                        backgroundColor: entry.theme.bgDark,
                      }}
                    >
                      {entry.image ? (
                        <Image src={entry.image} alt={entry.shortName} fill quality={90} sizes="72px" className="object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center font-serif text-lg text-white/80">
                          {entry.symbol}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {items.length > 1 && (
                <div className="mt-10 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Plat précédent"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-semibold text-white/85">{item.shortName}</span>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Plat suivant"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoPlay((v) => !v)}
                    aria-label={autoPlay ? 'Mettre en pause le défilement automatique' : 'Reprendre le défilement automatique'}
                    title={autoPlay ? 'Pause' : 'Lecture'}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                  >
                    {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Adaptive Glassmorphic Customization Panel (DISH vs DRINK) */}
          <DiscoveryReveal
            as="aside"
            variant="right"
            className="order-3 rounded-3xl border p-5 shadow-2xl backdrop-blur-xl transition-colors duration-700 lg:col-span-4"
            style={{
              backgroundColor: theme.glassBg,
              borderColor: theme.glassBorder,
            }}
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h4 className="text-xs font-black tracking-[0.18em] uppercase">
                Personnaliser votre sélection
              </h4>
              <DishReviewsDrawer itemId={item.id} itemName={item.name} theme={theme} />
            </div>
            {productDetailQuery.isPending ? (
              <p role="status" className="text-xs text-white/55">
                Chargement des options…
              </p>
            ) : productDetailQuery.isError ? (
              <div role="alert" className="space-y-2 text-xs text-amber-100/80">
                <p>Les options de cet article n’ont pas pu être chargées.</p>
                <button
                  type="button"
                  onClick={() => void productDetailQuery.refetch()}
                  className="underline underline-offset-2"
                >
                  Réessayer
                </button>
              </div>
            ) : (
              <CatalogOptionsSelector
                groups={optionGroups}
                selectedOptionIds={selectedOptionIds}
                onChange={setSelectedOptionIds}
                theme={theme}
                disabled={!item.available || !detailedItem?.available}
              />
            )}

            <div className="flex items-center gap-2.5">
              {item.available ? (
                <>
                  <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2 py-1.5">
                    <button
                      type="button"
                      aria-label="Diminuer la quantité"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-4 text-center text-xs font-bold">{qty}</span>
                    <button
                      type="button"
                      aria-label="Augmenter la quantité"
                      onClick={() => setQty((q) => q + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <motion.button
                    ref={addBtnRef}
                    type="button"
                    layout
                    onClick={handleAddToCart}
                    disabled={
                      btnState === 'adding' ||
                      productDetailQuery.isPending ||
                      productDetailQuery.isError ||
                      !detailedItem?.available
                    }
                    className="flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-extrabold tracking-wide uppercase shadow-lg transition-colors duration-300 active:scale-95"
                    style={{
                      backgroundColor: btnState === 'done' ? '#15803d' : theme.accent,
                      color: btnState === 'done' ? '#ffffff' : theme.accentText,
                    }}
                  >
                    {btnState === 'adding' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : btnState === 'done' ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Ajouté</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>Ajouter · {formatXof(unitPriceXof * BigInt(qty))}</span>
                      </>
                    )}
                  </motion.button>
                </>
              ) : (
                <span
                  className="flex flex-1 items-center justify-center gap-2 rounded-full border border-amber-200/40 bg-amber-500/15 px-4 py-3 text-xs font-bold text-amber-50"
                >
                  Indisponible à la commande
                </span>
              )}
            </div>
          </DiscoveryReveal>
        </div>
      </div>
    </section>
  );
}
