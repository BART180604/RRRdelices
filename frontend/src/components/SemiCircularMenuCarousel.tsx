'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Sparkles,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Heart,
  Bell,
  Loader2,
  Pause,
  Play,
} from 'lucide-react';
import {
  MENU_ITEMS,
  CATEGORIES,
  SIDES,
  SPICE_LEVELS,
  SAUCES,
  DISH_ADDONS,
  SIZES,
  SWEETNESS_LEVELS,
  ICE_LEVELS,
  ADDONS,
  formatXof,
  type MenuHighlightTag,
} from '@/data/menu';
import { useCartStore } from '@/store/cart';
import { useFavoritesStore } from '@/store/favorites';
import { useToastStore } from '@/store/toast';
import { useShowcaseStore } from '@/store/showcase';
import { AmbientMoodEffect } from '@/components/AmbientMoodEffect';
import { triggerFlyToCart } from '@/components/ProInteractions';
import { DishReviewsDrawer } from '@/components/DishReviewsDrawer';

const FILTER_TABS: { id: MenuHighlightTag; label: string; icon: typeof Sparkles }[] = [
  { id: 'daily', label: 'Sélection du jour', icon: Sparkles },
  { id: 'top_rated', label: 'À découvrir', icon: Flame },
  { id: 'most_ordered', label: 'Incontournables', icon: Heart },
];

interface SemiCircularMenuCarouselProps {
  mode?: 'landing' | 'menu-page';
}

export function SemiCircularMenuCarousel({
  mode = 'landing',
}: SemiCircularMenuCarouselProps) {
  const isMenuPage = mode === 'menu-page';

  const [filter, setFilter] = useState<MenuHighlightTag>('daily');
  const [selectedCategory, setSelectedCategory] = useState<string>('Tout');
  const [activeIndex, setActiveIndex] = useState(0);

  // Dish customization state
  const [sideId, setSideId] = useState<string>('frites');
  const [spice, setSpice] = useState<string>('Moyen');
  const [sauce, setSauce] = useState<string>('Piquante');
  const [selectedDishAddons, setSelectedDishAddons] = useState<string[]>([]);

  // Drink customization state
  const [sizeId, setSizeId] = useState<'S' | 'M' | 'L'>('M');
  const [sweetness, setSweetness] = useState<string>('25%');
  const [ice, setIce] = useState<string>('Normal');
  const [selectedDrinkAddons, setSelectedDrinkAddons] = useState<string[]>([]);

  const [qty, setQty] = useState(1);
  const [btnState, setBtnState] = useState<'idle' | 'adding' | 'done'>('idle');
  const [stockAlerts, setStockAlerts] = useState<string[]>([]);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const pauseUntilRef = useRef<number>(0);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  const addLine = useCartStore((s) => s.addLine);
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const pushToast = useToastStore((s) => s.push);
  const setActiveTheme = useShowcaseStore((s) => s.setActiveTheme);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('trd-stock-alerts');
      if (saved) setStockAlerts(JSON.parse(saved));
    } catch {
      /* stockage indisponible */
    }
  }, []);

  const items = useMemo(() => {
    if (isMenuPage) {
      if (selectedCategory === 'Tout') return MENU_ITEMS;
      return MENU_ITEMS.filter((item) => item.category === selectedCategory);
    }
    return MENU_ITEMS.filter((item) => item.tags.includes(filter));
  }, [isMenuPage, selectedCategory, filter]);

  const safeIndex = items.length > 0 ? activeIndex % items.length : 0;
  const item = items[safeIndex] ?? MENU_ITEMS[0];
  const { theme } = item;
  const isDish = item.kind === 'dish';
  const isFav = favoriteIds.includes(item.id);

  // Synchronize the active dish theme with the entire landing page
  useEffect(() => {
    setActiveTheme(theme);
  }, [theme, setActiveTheme]);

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

  const unitPriceXof = useMemo(() => {
    if (isDish) {
      const sideDelta = SIDES.find((s) => s.id === sideId)?.deltaXof ?? 0n;
      const addonsDelta = selectedDishAddons.reduce((acc, id) => {
        const addon = DISH_ADDONS.find((a) => a.id === id);
        return acc + (addon?.priceXof ?? 0n);
      }, 0n);
      return item.basePriceXof + sideDelta + addonsDelta;
    }
    const sizeDelta = SIZES.find((s) => s.id === sizeId)?.deltaXof ?? 0n;
    const addonsDelta = selectedDrinkAddons.reduce((acc, id) => {
      const addon = ADDONS.find((a) => a.id === id);
      return acc + (addon?.priceXof ?? 0n);
    }, 0n);
    return item.basePriceXof + sizeDelta + addonsDelta;
  }, [isDish, item.basePriceXof, sideId, selectedDishAddons, sizeId, selectedDrinkAddons]);

  function handleFilterChange(next: MenuHighlightTag) {
    markInteraction();
    setFilter(next);
    setActiveIndex(0);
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

  function toggleDishAddon(id: string) {
    setSelectedDishAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleDrinkAddon(id: string) {
    setSelectedDrinkAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleToggleFavorite() {
    const adding = !favoriteIds.includes(item.id);
    toggleFavorite(item.id);
    pushToast({
      tone: 'info',
      title: adding ? 'Ajouté aux favoris' : 'Retiré des favoris',
      description: item.name,
    });
  }

  function handleToggleStockAlert() {
    const exists = stockAlerts.includes(item.id);
    const next = exists
      ? stockAlerts.filter((id) => id !== item.id)
      : [...stockAlerts, item.id];
    setStockAlerts(next);
    try {
      window.localStorage.setItem('trd-stock-alerts', JSON.stringify(next));
    } catch {
      /* stockage indisponible */
    }
    pushToast({
      tone: exists ? 'info' : 'success',
      title: exists ? 'Alerte désactivée' : 'Alerte disponibilité activée',
      description: exists
        ? `Vous ne serez plus notifié pour ${item.name}.`
        : `${item.name} est mémorisé sur cet appareil (notifications serveur à venir).`,
    });
  }

  function handleAddToCart() {
    if (!item.available || btnState !== 'idle') return;
    setBtnState('adding');
    triggerFlyToCart(addBtnRef.current);

    const sideLabel = SIDES.find((s) => s.id === sideId)?.label ?? sideId;
    window.setTimeout(() => {
      addLine({
        itemId: item.id,
        slug: item.slug,
        name: item.name,
        symbol: item.symbol,
        themeBg: theme.bg,
        size: isDish ? sideLabel : sizeId,
        sweetness: isDish ? `Épices : ${spice}` : sweetness,
        ice: isDish ? `Sauce : ${sauce}` : ice,
        addons: isDish ? selectedDishAddons : selectedDrinkAddons,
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

  return (
    <section
      id="notre-carte"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative overflow-hidden text-white transition-colors duration-700 ease-out ${
        isMenuPage ? 'min-h-screen pb-28 pt-24 md:pb-16 md:pt-28' : 'py-20 md:py-28'
      }`}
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
            <div>
              <h2 className="font-serif text-3xl font-bold sm:text-4xl lg:text-5xl">
                Notre carte
              </h2>
              <p className="mt-2 max-w-md text-base text-white/80">
                Choisissez un plat ou une boisson, puis personnalisez-le selon vos envies.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filtrer la sélection"
              className="inline-flex flex-wrap justify-center gap-2 rounded-full border border-white/20 bg-white/10 p-1.5 backdrop-blur-md"
            >
              {FILTER_TABS.map(({ id, label, icon: Icon }) => {
                const active = filter === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => handleFilterChange(id)}
                    className="relative inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors"
                    style={{
                      color: active ? theme.accentText : 'rgba(255,255,255,0.9)',
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="carouselFilterPill"
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        className="absolute inset-0 -z-10 rounded-full shadow-md"
                        style={{ backgroundColor: theme.accent }}
                      />
                    )}
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mb-8 flex flex-col gap-5">
            <div>
              <h1 className="font-serif text-3xl font-bold sm:text-4xl lg:text-5xl">
                La carte Triple R Délices
              </h1>
              <p className="mt-2 max-w-xl text-base text-white/80">
                Parcourez nos catégories, ajoutez vos favoris et composez votre commande en un clic.
              </p>
            </div>

            {/* Glassmorphic Category Pills on Mobile/Tablet */}
            <div className="flex flex-wrap gap-2 lg:hidden">
              {CATEGORIES.map((cat) => {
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
          </div>
        )}

        {/* Main grid layout */}
        <div
          className={`grid grid-cols-1 items-center gap-10 lg:grid-cols-12 ${
            isMenuPage ? 'mt-4' : 'mt-12'
          }`}
        >
          {/* Left Column: Glassmorphic categories (on /menu) + Product Story */}
          <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-3 lg:items-start lg:text-left">
            {isMenuPage && (
              <div
                aria-label="Catégories"
                className="mb-7 hidden flex-wrap gap-2 lg:flex"
              >
                {CATEGORIES.map((cat) => {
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
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    item.available ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
                <span>{item.available ? 'Disponible' : 'Indisponible'}</span>
              </span>
              <button
                type="button"
                onClick={handleToggleFavorite}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-pressed={isFav}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/10 backdrop-blur-md transition hover:scale-110 active:scale-95"
              >
                <Heart
                  className={`h-4 w-4 transition-colors ${
                    isFav ? 'fill-[#E91E63] text-[#E91E63]' : 'text-white'
                  }`}
                />
              </button>
              <DishReviewsDrawer itemId={item.id} itemName={item.name} theme={theme} />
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
                <h3 className="mt-3 font-serif text-3xl font-bold leading-tight sm:text-4xl">
                  {item.name}
                </h3>
                <p className="mt-4 max-w-sm text-base leading-relaxed text-white/85">
                  {item.description}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
              {item.ingredients.map((ing) => (
                <span
                  key={ing}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium"
                >
                  {ing}
                </span>
              ))}
            </div>

            <div className="mt-6 flex items-baseline gap-2">
              <span className="text-xs font-semibold text-white/70">
                À partir de
              </span>
              <span className="text-3xl font-black tracking-tight">
                {formatXof(item.basePriceXof)}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link
                href={`/menu/${item.slug}`}
                className="rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-semibold backdrop-blur-md transition hover:bg-white/20"
              >
                Voir la fiche
              </Link>
              {!isMenuPage && (
                <Link
                  href="/menu"
                  className="text-xs font-semibold text-white/90 underline underline-offset-4 hover:text-white"
                >
                  Voir toute la carte
                </Link>
              )}
            </div>
          </div>

          {/* Center: Featured photo + semi-circular arc carousel */}
          <div className="order-1 flex flex-col items-center lg:order-2 lg:col-span-5">
            <div className="relative flex h-[310px] w-[310px] items-center justify-center sm:h-[400px] sm:w-[400px] lg:h-[450px] lg:w-[450px]">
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
                <Image
                  key={item.id}
                  src={item.image}
                  alt={item.name}
                  fill
                  priority
                  quality={95}
                  sizes="(max-width: 640px) 288px, (max-width: 1024px) 384px, 420px"
                  className="animate-subtle-reveal object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </div>
              {/* Floating favorite button on photo */}
              <button
                type="button"
                onClick={handleToggleFavorite}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                className="absolute right-6 top-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/45 backdrop-blur-md transition hover:scale-110 active:scale-95"
              >
                <Heart
                  className={`h-5 w-5 transition-colors ${
                    isFav ? 'fill-[#E91E63] text-[#E91E63]' : 'text-white'
                  }`}
                />
              </button>
            </div>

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
                      <Image
                        src={entry.image}
                        alt={entry.shortName}
                        fill
                        quality={90}
                        sizes="72px"
                        className="object-cover"
                      />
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
                  <span className="text-xs font-semibold text-white/85">
                    {item.shortName}
                  </span>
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
                    aria-label={
                      autoPlay
                        ? 'Mettre en pause le défilement automatique'
                        : 'Reprendre le défilement automatique'
                    }
                    title={autoPlay ? 'Pause' : 'Lecture'}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                  >
                    {autoPlay ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right: Adaptive Glassmorphic Customization Panel (DISH vs DRINK) */}
          <aside
            className="order-3 rounded-3xl border p-5 shadow-2xl backdrop-blur-xl transition-colors duration-700 lg:col-span-4"
            style={{
              backgroundColor: theme.glassBg,
              borderColor: theme.glassBorder,
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h4 className="text-xs font-black tracking-[0.18em] uppercase">
                {isDish ? 'Composer votre assiette' : 'Personnaliser la boisson'}
              </h4>
              <span className="text-[11px] font-medium text-white/65">
                Prix démo
              </span>
            </div>

            {isDish ? (
              <>
                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/75">
                    Accompagnement
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {SIDES.map((s) => {
                      const active = sideId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSideId(s.id)}
                          className="rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.9)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          <div>{s.label}</div>
                          {s.deltaXof > 0n && (
                            <div className="text-[10px] opacity-80">
                              +{formatXof(s.deltaXof)}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/75">
                    Niveau d’épices
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SPICE_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpice(lvl)}
                        className="rounded-lg border py-1.5 text-xs font-bold transition-all"
                        style={
                          spice === lvl
                            ? {
                                backgroundColor: theme.accent,
                                color: theme.accentText,
                                borderColor: theme.accent,
                              }
                            : {
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                color: 'rgba(255,255,255,0.85)',
                                borderColor: 'rgba(255,255,255,0.16)',
                              }
                        }
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/75">
                    Sauce au choix
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SAUCES.map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setSauce(sc)}
                        className="rounded-lg border py-1.5 text-xs font-semibold transition-all"
                        style={
                          sauce === sc
                            ? {
                                backgroundColor: theme.accent,
                                color: theme.accentText,
                                borderColor: theme.accent,
                              }
                            : {
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                color: 'rgba(255,255,255,0.85)',
                                borderColor: 'rgba(255,255,255,0.16)',
                              }
                        }
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-4 space-y-1.5">
                  <p className="text-[11px] font-semibold text-white/75">
                    Suppléments
                  </p>
                  {DISH_ADDONS.map((addon) => {
                    const checked = selectedDishAddons.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => toggleDishAddon(addon.id)}
                        className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs transition hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded border"
                            style={
                              checked
                                ? {
                                    backgroundColor: theme.accent,
                                    color: theme.accentText,
                                    borderColor: theme.accent,
                                  }
                                : { borderColor: 'rgba(255,255,255,0.4)' }
                            }
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span className="font-medium">{addon.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-white/80">
                          +{formatXof(addon.priceXof)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/75">
                    Taille
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {SIZES.map((s) => {
                      const active = sizeId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSizeId(s.id)}
                          className="rounded-xl border px-2 py-2 text-center transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.85)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          <div className="text-xs font-extrabold">{s.label}</div>
                          <div className="text-[10px] opacity-80">{s.volume}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-3.5 grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-white/75">
                      Sucre
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SWEETNESS_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setSweetness(lvl)}
                          className="rounded-lg border py-1.5 text-[11px] font-bold transition-all"
                          style={
                            sweetness === lvl
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.85)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-white/75">
                      Glaçons
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {ICE_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setIce(lvl)}
                          className="rounded-lg border py-1 text-[11px] font-bold transition-all"
                          style={
                            ice === lvl
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.85)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mb-4 space-y-1.5">
                  <p className="text-[11px] font-semibold text-white/75">
                    Touches fraîches
                  </p>
                  {ADDONS.map((addon) => {
                    const checked = selectedDrinkAddons.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() => toggleDrinkAddon(addon.id)}
                        className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs transition hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded border"
                            style={
                              checked
                                ? {
                                    backgroundColor: theme.accent,
                                    color: theme.accentText,
                                    borderColor: theme.accent,
                                  }
                                : { borderColor: 'rgba(255,255,255,0.4)' }
                            }
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span className="font-medium">{addon.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-white/80">
                          +{formatXof(addon.priceXof)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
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
                    disabled={btnState === 'adding'}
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
                <button
                  type="button"
                  onClick={handleToggleStockAlert}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full border border-amber-200/60 bg-amber-500/25 px-4 py-3 text-xs font-bold text-amber-50 backdrop-blur-md transition hover:bg-amber-500/35"
                >
                  <Bell className="h-4 w-4" />
                  <span>
                    {stockAlerts.includes(item.id)
                      ? 'Alerte disponibilité activée'
                      : 'Me prévenir au retour en stock'}
                  </span>
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
