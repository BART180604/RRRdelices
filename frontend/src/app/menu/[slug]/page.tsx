'use client';

import { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Heart,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { formatXof } from '@/data/menu';
import { useCartStore } from '@/store/cart';
import { useFavoritesStore } from '@/store/favorites';
import { useToastStore } from '@/store/toast';
import { AmbientMoodEffect } from '@/components/AmbientMoodEffect';
import { DishReviewsDrawer } from '@/components/DishReviewsDrawer';
import { CatalogOptionsSelector, areCatalogOptionsValid } from '@/components/CatalogOptionsSelector';
import { DiscoveryReveal, ExpandingSearchBar, triggerFlyToCart } from '@/components/ProInteractions';
import { toMenuItem, useCatalogProduct } from '@/lib/catalog';
import { ApiError } from '@/lib/api';

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const productQuery = useCatalogProduct(slug);
  const item = productQuery.data ? toMenuItem(productQuery.data) : undefined;
  const addLine = useCartStore((state) => state.addLine);
  const cartCount = useCartStore((state) => state.lines.reduce((sum, line) => sum + line.quantity, 0));
  const favoriteIds = useFavoritesStore((state) => state.ids);
  const toggleFavorite = useFavoritesStore((state) => state.toggleFavorite);
  const pushToast = useToastStore((state) => state.push);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [buttonState, setButtonState] = useState<'idle' | 'adding' | 'done'>('idle');
  const addButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setSelectedOptionIds([]);
    setQuantity(1);
  }, [item?.id]);

  const optionGroups = item?.optionGroups ?? [];
  const selectedOptions = optionGroups.flatMap((group) =>
    group.options.filter((option) => selectedOptionIds.includes(option.id)),
  );
  const unitPriceXof = useMemo(
    () =>
      (item?.basePriceXof ?? 0n) +
      selectedOptions.reduce((sum, option) => sum + option.priceDeltaXof, 0n),
    [item, selectedOptions],
  );
  const isFavorite = item ? favoriteIds.includes(item.id) : false;

  if (productQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#120A0C] p-6 text-white">
        <div className="w-full max-w-2xl animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.05] p-12">
          <div className="h-7 w-48 rounded-full bg-white/10" />
          <div className="mt-5 h-4 w-full rounded-full bg-white/10" />
          <div className="mt-2 h-4 w-2/3 rounded-full bg-white/10" />
        </div>
      </div>
    );
  }

  if (productQuery.isError || !item) {
    const notFound = productQuery.error instanceof ApiError && productQuery.error.status === 404;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#120A0C] p-6 text-center text-white">
        <h1 className="font-serif text-3xl font-bold">
          {notFound ? 'Article introuvable' : 'Fiche indisponible'}
        </h1>
        <p className="max-w-md text-sm text-white/65">
          {notFound
            ? 'Cet article n’est pas publié ou n’est plus disponible dans le catalogue.'
            : 'Le catalogue n’a pas pu être chargé. Réessaie dans un instant.'}
        </p>
        {!notFound && (
          <button
            type="button"
            onClick={() => void productQuery.refetch()}
            className="rounded-full border border-white/20 px-6 py-3 text-xs font-bold transition hover:bg-white/10"
          >
            Réessayer
          </button>
        )}
        <Link href="/menu" className="text-xs font-semibold text-[#FFE0B8] underline underline-offset-4">
          Retour à la carte
        </Link>
      </div>
    );
  }

  function handleFavorite() {
    if (!item) return;
    const adding = !favoriteIds.includes(item.id);
    toggleFavorite(item.id);
    pushToast({
      tone: 'info',
      title: adding ? 'Ajouté aux favoris sur cet appareil' : 'Retiré des favoris',
      description: item.name,
    });
  }

  function handleAddToCart() {
    if (!item || !item.available || buttonState !== 'idle') return;
    if (!areCatalogOptionsValid(optionGroups, selectedOptionIds)) {
      pushToast({
        tone: 'warning',
        title: 'Options à vérifier',
        description: 'Choisissez les options requises avant de continuer.',
      });
      return;
    }

    setButtonState('adding');
    triggerFlyToCart(addButtonRef.current);
    window.setTimeout(() => {
      addLine({
        itemId: item.id,
        slug: item.slug,
        name: item.name,
        symbol: item.symbol,
        themeBg: item.theme.bg,
        optionIds: [...selectedOptionIds],
        selectedOptions: selectedOptions.map((option) => ({
          id: option.id,
          name: option.name,
          priceDeltaXof: option.priceDeltaXof,
        })),
        unitPriceXof,
        quantity,
      });
      setButtonState('done');
      pushToast({
        tone: 'success',
        title: 'Ajouté au panier',
        description: `${quantity} × ${item.name} (${formatXof(unitPriceXof * BigInt(quantity))})`,
      });
      window.setTimeout(() => setButtonState('idle'), 1400);
    }, 320);
  }

  return (
    <div
      className="relative min-h-screen overflow-hidden text-white"
      style={{
        background: `radial-gradient(circle at 48% 40%, ${item.theme.bgLight} 0%, ${item.theme.bg} 55%, ${item.theme.bgDark} 100%)`,
      }}
    >
      <AmbientMoodEffect kind={item.kind} />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden select-none text-center font-black uppercase leading-none tracking-[0.14em] text-[22vw] md:text-[16vw]"
        style={{ color: item.theme.watermark }}
      >
        {item.watermarkWord}
      </div>

      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-10">
          <div className="flex items-center gap-3">
            <Link
              href="/menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 transition hover:bg-white/20"
              aria-label="Retour à la carte"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/" className="text-xs font-bold tracking-widest uppercase">
              Triple R Délices
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <ExpandingSearchBar dark />
            <Link
              href="/cart"
              data-cart-target="true"
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-neutral-950 shadow-md transition hover:scale-[1.03] active:scale-95"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panier</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C2185B] px-1 text-[10px] text-white">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="relative z-10 mx-auto flex min-h-[calc(100vh-72px)] max-w-7xl items-center px-5 py-10 md:px-10 lg:py-14">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <DiscoveryReveal variant="left" className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-4 lg:items-start lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase">
                {item.category}
              </span>
              <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${item.available ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100' : 'border-amber-300/45 bg-amber-500/25 text-amber-100'}`}>
                {item.available ? 'Disponible' : 'Indisponible'}
              </span>
              {item.name.includes('[DÉMO]') && (
                <span className="rounded-full border border-[#FFE0B8]/35 bg-[#FFE0B8]/10 px-3 py-1 text-[10px] font-bold tracking-wider text-[#FFE0B8] uppercase">
                  Donnée démo
                </span>
              )}
              <button
                type="button"
                onClick={handleFavorite}
                aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-pressed={isFavorite}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/10 transition hover:scale-110"
              >
                <Heart className={`h-4 w-4 ${isFavorite ? 'fill-[#E91E63] text-[#E91E63]' : 'text-white'}`} />
              </button>
              <DishReviewsDrawer itemId={item.id} itemName={item.name} theme={item.theme} />
            </div>
            <h1 className="mt-5 font-serif text-4xl font-bold leading-tight sm:text-5xl">{item.name}</h1>
            {item.description && <p className="mt-4 max-w-md text-base leading-relaxed text-white/80">{item.description}</p>}
            <div className="mt-7 flex flex-col items-center gap-1 lg:items-start">
              <span className="text-xs font-semibold text-white/65">Prix de base · recalculé à la commande</span>
              <span className="text-3xl font-black tracking-tight">{formatXof(item.basePriceXof)}</span>
            </div>
          </DiscoveryReveal>

          <DiscoveryReveal variant="image" className="order-1 flex flex-col items-center lg:order-2 lg:col-span-4">
            <div className="group relative flex h-[310px] w-[310px] items-center justify-center sm:h-[400px] sm:w-[400px] lg:h-[430px] lg:w-[430px]">
              <div aria-hidden="true" className="absolute inset-2 rounded-full blur-3xl" style={{ backgroundColor: item.theme.glow }} />
              <div
                className="relative flex h-72 w-72 items-center justify-center overflow-hidden rounded-full border-2 shadow-2xl sm:h-96 sm:w-96 lg:h-[400px] lg:w-[400px]"
                style={{ backgroundColor: item.theme.bgDark, borderColor: item.theme.glassBorder, boxShadow: `0 32px 90px rgba(0,0,0,0.52), 0 0 70px ${item.theme.glow}` }}
              >
                {item.image ? (
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    priority
                    quality={95}
                    sizes="(max-width: 640px) 288px, (max-width: 1024px) 384px, 400px"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                  />
                ) : (
                  <span className="font-serif text-8xl text-white/75">{item.symbol}</span>
                )}
              </div>
            </div>
          </DiscoveryReveal>

          <DiscoveryReveal as="aside" variant="right" className="order-3 rounded-3xl border p-6 shadow-2xl backdrop-blur-xl lg:col-span-4" style={{ backgroundColor: item.theme.glassBg, borderColor: item.theme.glassBorder }}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-black tracking-[0.18em] uppercase">Personnaliser</h2>
              <span className="text-[11px] font-medium text-white/70">Sélection serveur</span>
            </div>
            <CatalogOptionsSelector
              groups={optionGroups}
              selectedOptionIds={selectedOptionIds}
              onChange={setSelectedOptionIds}
              theme={item.theme}
              disabled={!item.available}
            />
            <div className="mt-6 flex items-center gap-2.5">
              {item.available ? (
                <>
                  <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2 py-1.5">
                    <button
                      type="button"
                      aria-label="Diminuer la quantité"
                      onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-4 text-center text-xs font-bold">{quantity}</span>
                    <button
                      type="button"
                      aria-label="Augmenter la quantité"
                      onClick={() => setQuantity((value) => Math.min(99, value + 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <motion.button
                    ref={addButtonRef}
                    type="button"
                    onClick={handleAddToCart}
                    disabled={buttonState === 'adding' || !areCatalogOptionsValid(optionGroups, selectedOptionIds)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-extrabold tracking-wide uppercase shadow-lg transition-colors disabled:cursor-not-allowed disabled:opacity-55"
                    style={{ backgroundColor: buttonState === 'done' ? '#15803d' : item.theme.accent, color: buttonState === 'done' ? '#fff' : item.theme.accentText }}
                  >
                    {buttonState === 'adding' ? <Loader2 className="h-4 w-4 animate-spin" /> : buttonState === 'done' ? <><Check className="h-4 w-4" /><span>Ajouté</span></> : <><ShoppingBag className="h-3.5 w-3.5" /><span>Ajouter · {formatXof(unitPriceXof * BigInt(quantity))}</span></>}
                  </motion.button>
                </>
              ) : (
                <span className="flex flex-1 justify-center rounded-full border border-amber-200/40 bg-amber-500/15 px-4 py-3 text-xs font-bold text-amber-50">
                  Indisponible à la commande
                </span>
              )}
            </div>
          </DiscoveryReveal>
        </div>
      </main>
    </div>
  );
}
