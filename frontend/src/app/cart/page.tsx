'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  RotateCcw,
  Loader2,
  Check,
} from 'lucide-react';
import { useCartStore } from '@/store/cart';
import { useToastStore } from '@/store/toast';
import { formatXof, getMenuItemBySlug, MENU_ITEMS } from '@/data/menu';
import { AmbientMoodEffect } from '@/components/AmbientMoodEffect';
import { BottomNav } from '@/components/BottomNav';
import { HoldToConfirmButton, triggerFlyToTrash } from '@/components/ProInteractions';

export default function CartPage() {
  const router = useRouter();
  const lines = useCartStore((s) => s.lines);
  const lastOrderLines = useCartStore((s) => s.lastOrderLines);
  const updateQty = useCartStore((s) => s.updateQty);
  const removeLine = useCartStore((s) => s.removeLine);
  const clear = useCartStore((s) => s.clear);
  const placeOrderDemo = useCartStore((s) => s.placeOrderDemo);
  const restoreLastOrder = useCartStore((s) => s.restoreLastOrder);
  const pushToast = useToastStore((s) => s.push);

  const [activeIndex, setActiveIndex] = useState(0);
  const [orderBtnState, setOrderBtnState] = useState<'idle' | 'loading' | 'done'>('idle');
  const photoRef = useRef<HTMLDivElement>(null);

  const count = lines.reduce((acc, l) => acc + l.quantity, 0);
  const totalXof = lines.reduce((acc, l) => acc + l.unitPriceXof * BigInt(l.quantity), 0n);

  const safeIndex = lines.length > 0 ? activeIndex % lines.length : 0;
  const activeLine = lines[safeIndex];
  const activeCatalogItem =
    (activeLine ? getMenuItemBySlug(activeLine.slug) : undefined) ?? MENU_ITEMS[0];
  const { theme } = activeCatalogItem;

  function handlePrev() {
    setActiveIndex((prev) => (prev - 1 + lines.length) % lines.length);
  }

  function handleNext() {
    setActiveIndex((prev) => (prev + 1) % lines.length);
  }

  function handleRemoveWithFly(key: string, name: string, sourceEl: HTMLElement | null) {
    triggerFlyToTrash(sourceEl ?? photoRef.current, () => {
      removeLine(key);
      setActiveIndex(0);
      pushToast({
        tone: 'info',
        title: 'Article retiré',
        description: `${name} a été supprimé du panier.`,
      });
    });
  }

  function handleClearCart() {
    clear();
    setActiveIndex(0);
    pushToast({
      tone: 'warning',
      title: 'Panier vidé',
      description: 'Tous les articles ont été retirés.',
    });
  }

  function handlePlaceOrder() {
    if (lines.length === 0 || orderBtnState !== 'idle') return;
    setOrderBtnState('loading');
    window.setTimeout(() => {
      setOrderBtnState('done');
      placeOrderDemo();
      pushToast({
        tone: 'success',
        title: 'Commande transmise (démo)',
        description:
          'Votre panier est remis à zéro pour éviter les doublons. Vous pourrez recommander depuis l’historique.',
      });
      window.setTimeout(() => {
        setOrderBtnState('idle');
        router.push('/track');
      }, 900);
    }, 650);
  }

  function handleRestoreLast() {
    restoreLastOrder();
    setActiveIndex(0);
    pushToast({
      tone: 'success',
      title: 'Dernière commande rechargée',
      description: 'Vous pouvez vérifier les quantités avant de valider.',
    });
  }

  return (
    <div
      className="relative min-h-screen overflow-hidden pb-28 text-white transition-colors duration-700 ease-out md:pb-12"
      style={{
        background:
          lines.length > 0
            ? `radial-gradient(circle at 48% 35%, ${theme.bgLight} 0%, ${theme.bg} 55%, ${theme.bgDark} 100%)`
            : 'linear-gradient(160deg, #1C1412 0%, #120D0C 100%)',
      }}
    >
      {lines.length > 0 && <AmbientMoodEffect kind={activeCatalogItem.kind} />}

      {/* Glass Header with persistent Trash Target for fly-to-trash */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/25 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-10">
          <div className="flex items-center gap-3">
            <Link
              href="/menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour au menu"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-sm font-bold tracking-wider uppercase">Mon panier</h1>
              <p className="text-[11px] text-white/75">
                {count} article{count > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-trash-target="true"
            disabled={lines.length === 0}
            aria-label="Corbeille du panier"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:border-red-300/60 hover:bg-red-500/25 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main id="contenu-principal" className="relative z-10 mx-auto max-w-7xl px-5 pt-8 md:px-10">
        {lines.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-4 rounded-[2.25rem] border border-white/15 bg-white/8 px-8 py-16 text-center backdrop-blur-xl">
            <ShoppingBag className="h-12 w-12 text-[#FFE0B8]" />
            <h2 className="font-serif text-3xl font-bold">Votre panier est vide</h2>
            <p className="text-sm text-white/80">
              Après chaque commande, le panier est remis à zéro afin d’éviter tout doublon accidentel.
            </p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/menu"
                className="rounded-full bg-[#C2185B] px-6 py-3 text-xs font-bold tracking-wide text-white uppercase shadow-lg shadow-[#C2185B]/30 transition hover:bg-[#a0144b]"
              >
                Découvrir la carte
              </Link>
              {lastOrderLines.length > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreLast}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Recommander</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Left: Active Item Controls (Qty +/- & Fly-to-trash button) */}
            <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-3 lg:items-start lg:text-left">
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase">
                {activeCatalogItem.category}
              </span>
              <h2 className="mt-3 font-serif text-3xl font-bold leading-tight">
                {activeLine.name}
              </h2>
              <p className="mt-2 text-xs text-white/80">
                {activeLine.size} · {activeLine.sweetness} · {activeLine.ice}
              </p>

              <p className="mt-5 text-2xl font-black tracking-tight">
                {formatXof(activeLine.unitPriceXof * BigInt(activeLine.quantity))}
              </p>

              {/* Quantity +/- with smooth bump + Trash button */}
              <div className="mt-5 flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-2.5 py-1.5 backdrop-blur-md">
                  <button
                    type="button"
                    aria-label="Diminuer la quantité"
                    onClick={(e) => {
                      if (activeLine.quantity <= 1) {
                        handleRemoveWithFly(activeLine.key, activeLine.name, e.currentTarget);
                      } else {
                        updateQty(activeLine.key, -1);
                      }
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/20"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <motion.span
                    key={activeLine.quantity}
                    initial={{ scale: 1.35, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                    className="w-6 text-center text-base font-extrabold"
                  >
                    {activeLine.quantity}
                  </motion.span>

                  <button
                    type="button"
                    aria-label="Augmenter la quantité"
                    onClick={() => updateQty(activeLine.key, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/20"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={(e) =>
                    handleRemoveWithFly(activeLine.key, activeLine.name, e.currentTarget)
                  }
                  aria-label={`Retirer ${activeLine.name} du panier`}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-red-300/45 bg-red-500/20 text-red-100 backdrop-blur-md transition hover:scale-105 hover:bg-red-500/35 active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Center: High-sharpness Circular Photo + Semi-circular Cart Carousel */}
            <div className="order-1 flex flex-col items-center lg:order-2 lg:col-span-5">
              <div
                ref={photoRef}
                className="group relative flex h-[300px] w-[300px] items-center justify-center sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px]"
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-2 rounded-full blur-3xl transition-all duration-700"
                  style={{ backgroundColor: theme.glow }}
                />
                <div
                  className="relative h-68 w-68 overflow-hidden rounded-full border-2 shadow-2xl transition-all duration-700 sm:h-88 sm:w-88 lg:h-[390px] lg:w-[390px]"
                  style={{
                    borderColor: theme.glassBorder,
                    boxShadow: `0 32px 90px rgba(0,0,0,0.5), 0 0 65px ${theme.glow}`,
                  }}
                >
                  <Image
                    key={activeLine.key}
                    src={activeCatalogItem.image}
                    alt={activeLine.name}
                    fill
                    priority
                    quality={95}
                    sizes="(max-width: 640px) 272px, (max-width: 1024px) 352px, 390px"
                    className="animate-subtle-reveal object-cover transition-transform duration-700 ease-out group-hover:scale-108"
                  />
                </div>
              </div>

              {/* Semi-circular arc of cart items */}
              <div className="relative -mt-4 flex w-full max-w-lg flex-col items-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none h-14 w-[90%] rounded-b-[100%] border-b border-dashed border-white/25"
                />
                <div className="relative -mt-11 flex items-start justify-center gap-3">
                  {lines.map((line, idx) => {
                    const entry = getMenuItemBySlug(line.slug) ?? MENU_ITEMS[0];
                    const active = idx === safeIndex;
                    const mid = (lines.length - 1) / 2;
                    const offset = idx - mid;
                    const arcY = Math.round(offset * offset * 5);
                    return (
                      <button
                        key={line.key}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Afficher ${line.name} (quantité ${line.quantity})`}
                        className={`relative overflow-hidden rounded-full border-2 transition-all duration-500 ${
                          active
                            ? 'h-16 w-16 border-white shadow-xl'
                            : 'h-12 w-12 border-white/35 opacity-75 hover:opacity-100'
                        }`}
                        style={{
                          transform: `translateY(${arcY}px)${active ? ' scale(1.1)' : ''}`,
                          backgroundColor: entry.theme.bgDark,
                        }}
                      >
                        <Image
                          src={entry.image}
                          alt={line.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                        <span className="absolute bottom-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] font-bold text-white">
                          {line.quantity}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {lines.length > 1 && (
                  <div className="mt-8 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Article précédent"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="text-xs font-semibold text-white/85">
                      {safeIndex + 1} / {lines.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Article suivant"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 backdrop-blur-md transition hover:bg-white/20"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Glassmorphic Order Summary Card */}
            <aside
              className="order-3 rounded-3xl border p-6 shadow-2xl backdrop-blur-xl transition-colors duration-700 lg:col-span-4"
              style={{
                backgroundColor: theme.glassBg,
                borderColor: theme.glassBorder,
              }}
            >
              <h2 className="text-xs font-black tracking-[0.18em] uppercase">
                Récapitulatif
              </h2>

              <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                <AnimatePresence initial={false}>
                  {lines.map((line, idx) => (
                    <motion.div
                      key={line.key}
                      layout
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0, scale: 0.96 }}
                      transition={{ duration: 0.25 }}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs transition ${
                        idx === safeIndex
                          ? 'border-white/40 bg-white/15'
                          : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-bold text-white">
                          {line.quantity} × {line.name}
                        </p>
                        <p className="truncate text-[10px] text-white/75">{line.size}</p>
                      </button>
                      <span className="shrink-0 font-bold text-white">
                        {formatXof(line.unitPriceXof * BigInt(line.quantity))}
                      </span>
                      <button
                        type="button"
                        onClick={(e) =>
                          handleRemoveWithFly(line.key, line.name, e.currentTarget)
                        }
                        aria-label={`Supprimer ${line.name}`}
                        className="shrink-0 rounded-full p-1 text-white/70 transition hover:bg-red-500/30 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              <div className="mt-5 space-y-2 border-t border-white/15 pt-4 text-xs">
                <div className="flex justify-between text-white/80">
                  <span>Sous-total (prix démo)</span>
                  <span className="font-semibold text-white">{formatXof(totalXof)}</span>
                </div>
                <div className="flex justify-between text-white/80">
                  <span>Frais de livraison</span>
                  <span className="font-semibold text-white">[À confirmer]</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-white/15 pt-3 text-base font-black">
                  <span>Total estimé</span>
                  <span>{formatXof(totalXof)}</span>
                </div>
              </div>

              <motion.button
                type="button"
                layout
                onClick={handlePlaceOrder}
                disabled={orderBtnState !== 'idle'}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-extrabold tracking-wide uppercase shadow-xl transition-colors duration-300 active:scale-[0.98]"
                style={{
                  backgroundColor: orderBtnState === 'done' ? '#15803d' : theme.accent,
                  color: orderBtnState === 'done' ? '#ffffff' : theme.accentText,
                }}
              >
                {orderBtnState === 'loading' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : orderBtnState === 'done' ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Commande envoyée</span>
                  </>
                ) : (
                  <span>Passer commande ({count})</span>
                )}
              </motion.button>

              <div className="mt-3 flex justify-center">
                <HoldToConfirmButton
                  label="Maintenir pour vider le panier"
                  holdingLabel="Suppression..."
                  onConfirm={handleClearCart}
                  className="w-full border-white/25 bg-white/5 text-white/85 hover:border-red-300/60 hover:text-white"
                />
              </div>

              <p className="mt-3 text-center text-[10px] leading-snug text-white/65">
                Calcul définitif côté serveur au LOT 4. Après envoi, le panier est vidé pour éviter les doublons.
              </p>
            </aside>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
