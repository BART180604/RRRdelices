'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { AmbientMoodEffect } from '@/components/AmbientMoodEffect';
import { DiscoveryReveal, HoldToConfirmButton, triggerFlyToTrash } from '@/components/ProInteractions';
import { useCartStore } from '@/store/cart';
import { useToastStore } from '@/store/toast';
import { formatXof } from '@/data/menu';
import { useCatalogProducts, useDeliveryZones, toMenuItem } from '@/lib/catalog';
import { fetchApi } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-session';
import { loadCustomerProfile, useCustomerProfile } from '@/lib/customer-session';

type FulfillmentMode = 'PICKUP' | 'DELIVERY';

interface CreatedOrder {
  referenceCode: string;
  orderStatus: string;
  paymentStatus: string;
  totalXof: string;
  trackingUrl?: string;
  trackingAvailable?: boolean;
}

function trackingPath(url: string): string {
  const parsed = new URL(url, window.location.origin);
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export default function CartPage() {
  const lines = useCartStore((state) => state.lines);
  const lastOrderLines = useCartStore((state) => state.lastOrderLines);
  const updateQty = useCartStore((state) => state.updateQty);
  const removeLine = useCartStore((state) => state.removeLine);
  const clear = useCartStore((state) => state.clear);
  const rememberCompletedOrder = useCartStore((state) => state.rememberCompletedOrder);
  const restoreLastOrder = useCartStore((state) => state.restoreLastOrder);
  const pushToast = useToastStore((state) => state.push);
  const productsQuery = useCatalogProducts();
  const zonesQuery = useDeliveryZones();
  const customerProfileQuery = useCustomerProfile();
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>('PICKUP');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [deliveryZone, setDeliveryZone] = useState('');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<CreatedOrder | null>(null);
  const [trackingUnavailable, setTrackingUnavailable] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [paymentOperator, setPaymentOperator] = useState<'MTN' | 'MOOV'>('MTN');
  const idempotencyKeyRef = useRef<{ signature: string; key: string } | null>(null);
  const guestSessionPreparedRef = useRef(false);
  const contactFieldsEditedRef = useRef({ name: false, phone: false });
  const photoRef = useRef<HTMLDivElement>(null);
  const trashTargetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const profile = customerProfileQuery.data;
    if (!profile) return;

    if (!contactFieldsEditedRef.current.name) setCustomerName(profile.fullName);
    if (!contactFieldsEditedRef.current.phone) setCustomerPhone(profile.phone ?? '');
  }, [customerProfileQuery.data]);

  const products = useMemo(
    () => new Map((productsQuery.data ?? []).map((product) => [product.id, toMenuItem(product)])),
    [productsQuery.data],
  );
  const [selectedLineIndex, setSelectedLineIndex] = useState(0);
  const safeIndex = lines.length > 0 ? selectedLineIndex % lines.length : 0;
  const activeLine = lines[safeIndex];
  const activeProduct = activeLine ? products.get(activeLine.itemId) : undefined;
  const activeTheme = activeProduct?.theme;
  const quantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const previewTotalXof = lines.reduce(
    (sum, line) => sum + line.unitPriceXof * BigInt(line.quantity),
    0n,
  );
  const zones = zonesQuery.data ?? [];
  const selectedZone = zones.find((zone) => zone.code === deliveryZone);

  function handlePrev() {
    setSelectedLineIndex((index) => (index - 1 + lines.length) % lines.length);
  }

  function handleNext() {
    setSelectedLineIndex((index) => (index + 1) % lines.length);
  }

  function removeLineWithAnimation(key: string, name: string, source: HTMLElement | null) {
    triggerFlyToTrash(source ?? photoRef.current, () => {
      removeLine(key);
      setSelectedLineIndex(0);
      pushToast({
        tone: 'info',
        title: 'Article retiré',
        description: `${name} a été supprimé du panier.`,
      });
    });
  }

  function handleClearCart() {
    clear();
    setSelectedLineIndex(0);
    setStep(1);
    pushToast({
      tone: 'warning',
      title: 'Panier vidé',
      description: 'Tous les articles ont été retirés.',
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (fulfillmentMode === 'DELIVERY') {
      setStep(3);
      return;
    }
    void submitOrder();
  }

  async function submitOrder() {
    if (lines.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);
    setTrackingUnavailable(false);

    const payload = {
      fulfillmentMode,
      customer: {
        name: customerName.trim(),
        phone: customerPhone.trim(),
        ...(customerEmail.trim() ? { email: customerEmail.trim() } : {}),
      },
      items: lines.map((line) => ({
        productId: line.itemId,
        quantity: line.quantity,
        optionIds: line.optionIds,
      })),
      ...(instructions.trim() ? { notes: instructions.trim() } : {}),
      ...(fulfillmentMode === 'DELIVERY'
        ? {
            delivery: {
              addressLine: addressLine.trim(),
              zone: deliveryZone,
              ...(instructions.trim() ? { instructions: instructions.trim() } : {}),
            },
          }
        : {}),
    };
    const signature = JSON.stringify(payload);
    if (idempotencyKeyRef.current?.signature !== signature) {
      idempotencyKeyRef.current = { signature, key: crypto.randomUUID() };
    }

    try {
      const profile = await loadCustomerProfile();
      const authenticated = Boolean(profile && getAccessToken());
      if (!authenticated && !guestSessionPreparedRef.current) {
        await fetchApi<{ status: string }>('/guest-session/init', { method: 'POST' });
        guestSessionPreparedRef.current = true;
      }

      const created = await fetchApi<CreatedOrder>(
        '/orders',
        { method: 'POST', body: JSON.stringify(payload) },
        { 'Idempotency-Key': idempotencyKeyRef.current.key },
      );
      let trackingUrl = created.trackingUrl;
      if (!authenticated && !trackingUrl) {
        try {
          const tracking = await fetchApi<{ trackingUrl: string }>(
            `/orders/${encodeURIComponent(created.referenceCode)}/tracking-link/resend`,
            { method: 'POST' },
          );
          trackingUrl = tracking.trackingUrl;
        } catch {
          setTrackingUnavailable(true);
        }
      }

      rememberCompletedOrder();
      idempotencyKeyRef.current = null;
      guestSessionPreparedRef.current = false;
      setCreatedOrder({ ...created, trackingUrl });
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La commande n’a pas pu être envoyée. Réessaie sans modifier le panier.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleRestoreOrder() {
    restoreLastOrder();
    setSelectedLineIndex(0);
    pushToast({
      tone: 'success',
      title: 'Dernière commande rechargée',
      description: 'Vérifie les quantités avant de continuer.',
    });
  }

  if (createdOrder) {
    return (
      <div className="min-h-screen pb-28 text-white" style={{ background: 'radial-gradient(circle at 50% 15%, #3A1A26 0%, #1C1014 55%, #120A0C 100%)' }}>
        <header className="border-b border-white/10 bg-black/20 px-5 py-4 backdrop-blur-xl">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-200">
              <Check className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">Commande enregistrée</p>
              <h1 className="font-serif text-xl font-semibold">Merci, {customerName || 'votre commande'}.</h1>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-5 pt-10">
          <section className="rounded-[2rem] border border-white/15 bg-white/[0.06] p-7 shadow-2xl backdrop-blur-xl sm:p-10">
            <p className="text-xs text-white/60">Référence</p>
            <p className="mt-1 break-all font-serif text-2xl font-bold text-[#FFE0B8]">{createdOrder.referenceCode}</p>
            <div className="mt-6 flex items-end justify-between border-t border-white/10 pt-5">
              <div>
                <p className="text-xs text-white/60">Total recalculé par le serveur</p>
                <p className="mt-1 text-2xl font-black">{formatXof(BigInt(createdOrder.totalXof))}</p>
              </div>
              <span className="rounded-full border border-amber-200/20 bg-amber-200/10 px-3 py-1 text-[10px] font-bold text-amber-100">
                Paiement non confirmé
              </span>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-white/70">
              La commande est transmise au restaurant. Aucun paiement n’a été encaissé par cette étape.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              {createdOrder.trackingUrl ? (
                <Link
                  href={trackingPath(createdOrder.trackingUrl)}
                  className="flex-1 rounded-full bg-[#FFE0B8] px-5 py-3.5 text-center text-xs font-extrabold text-[#2E140B] transition hover:brightness-105"
                >
                  Suivre ma commande
                </Link>
              ) : (
                <div className="flex-1 rounded-2xl border border-amber-200/20 bg-amber-200/[0.06] p-4 text-xs text-amber-100/85">
                  {trackingUnavailable
                    ? 'La commande est créée, mais le lien de suivi n’a pas pu être récupéré. Garde cette référence pour demander de l’aide.'
                    : 'Le suivi de cette commande est accessible depuis votre compte.'}
                </div>
              )}
              {getAccessToken() && (
                <Link
                  href="/orders"
                  className="flex-1 rounded-full border border-white/20 px-5 py-3.5 text-center text-xs font-bold transition hover:bg-white/10"
                >
                  Historique des commandes
                </Link>
              )}
            </div>
          </section>
          <div className="mt-6 text-center">
            <Link href="/menu" className="text-xs font-semibold text-white/65 underline underline-offset-4 hover:text-white">
              Retour à la carte
            </Link>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  if (step === 1 && activeLine) {
    const cartBackground = activeTheme
      ? `radial-gradient(circle at 48% 35%, ${activeTheme.bgLight} 0%, ${activeTheme.bg} 55%, ${activeTheme.bgDark} 100%)`
      : 'linear-gradient(160deg, #1C1412 0%, #120D0C 100%)';

    return (
      <div
        className="relative min-h-screen overflow-hidden pb-28 text-white transition-colors duration-700 ease-out md:pb-12"
        style={{ background: cartBackground }}
      >
        <AmbientMoodEffect kind={activeProduct?.kind ?? 'dish'} />

        <header className="sticky top-0 z-40 border-b border-white/10 bg-black/25 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-10">
            <div className="flex items-center gap-3">
              <Link
                href="/menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
                aria-label="Retour à la carte"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <p className="text-[10px] font-bold tracking-[0.16em] text-white/70 uppercase">Étape 1 · Votre sélection</p>
                <h1 className="text-sm font-bold tracking-wider uppercase">
                  Mon panier · {quantity} article{quantity !== 1 ? 's' : ''}
                </h1>
              </div>
            </div>
            <div
              ref={trashTargetRef}
              data-trash-target="true"
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white/80 backdrop-blur-md"
            >
              <Trash2 className="h-4 w-4" />
            </div>
          </div>
        </header>

        <main id="contenu-principal" className="relative z-10 mx-auto max-w-7xl px-5 pt-4 md:px-10 md:pt-7">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-7">
            <DiscoveryReveal className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-3 lg:items-start lg:text-left">
              <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase backdrop-blur-md">
                {activeProduct?.category ?? 'Votre sélection'}
              </span>
              <h2 className="mt-3 font-serif text-3xl font-bold leading-tight">{activeLine.name}</h2>
              {activeLine.selectedOptions.length > 0 && (
                <ul className="mt-2 space-y-1 text-xs text-white/75">
                  {activeLine.selectedOptions.map((option) => (
                    <li key={option.id}>{option.name}</li>
                  ))}
                </ul>
              )}
              <p className="mt-5 text-2xl font-black tracking-tight">
                {formatXof(activeLine.unitPriceXof * BigInt(activeLine.quantity))}
              </p>
              <div className="mt-5 flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-2.5 py-1.5 backdrop-blur-md">
                  <button
                    type="button"
                    aria-label={`Diminuer la quantité de ${activeLine.name}`}
                    onClick={(event) => {
                      if (activeLine.quantity <= 1) {
                        removeLineWithAnimation(activeLine.key, activeLine.name, event.currentTarget);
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
                    aria-label={`Augmenter la quantité de ${activeLine.name}`}
                    onClick={() => updateQty(activeLine.key, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-white/20"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={(event) =>
                    removeLineWithAnimation(activeLine.key, activeLine.name, event.currentTarget)
                  }
                  aria-label={`Retirer ${activeLine.name} du panier`}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-red-300/45 bg-red-500/20 text-red-100 backdrop-blur-md transition hover:scale-105 hover:bg-red-500/35 active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </DiscoveryReveal>

            <DiscoveryReveal
              variant="image"
              className="order-1 flex flex-col items-center lg:order-2 lg:col-span-5"
            >
              <div className="relative flex w-full flex-col items-center">
                <div
                  ref={photoRef}
                  className="group relative flex h-[300px] w-[300px] items-center justify-center sm:h-[380px] sm:w-[380px] lg:h-[420px] lg:w-[420px]"
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-2 rounded-full blur-3xl transition-all duration-700"
                    style={{ backgroundColor: activeTheme?.glow ?? activeLine.themeBg }}
                  />
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeLine.key}
                      initial={{ opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      transition={{ duration: 0.4 }}
                      className="relative h-[272px] w-[272px] overflow-hidden rounded-full border-2 shadow-2xl transition-all duration-700 sm:h-[352px] sm:w-[352px] lg:h-[390px] lg:w-[390px]"
                      style={{
                        borderColor: activeTheme?.glassBorder ?? 'rgba(255,255,255,0.25)',
                        boxShadow: `0 32px 90px rgba(0,0,0,0.5), 0 0 65px ${activeTheme?.glow ?? activeLine.themeBg}`,
                        backgroundColor: activeLine.themeBg,
                      }}
                    >
                      {activeProduct?.image ? (
                        <Image
                          src={activeProduct.image}
                          alt={activeLine.name}
                          fill
                          priority
                          quality={95}
                          sizes="(max-width: 640px) 272px, (max-width: 1024px) 352px, 390px"
                          className="animate-subtle-reveal object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center font-serif text-8xl">
                          {activeLine.symbol}
                        </span>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="relative -mt-4 flex w-full max-w-lg flex-col items-center">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none h-14 w-[90%] rounded-b-[100%] border-b border-dashed border-white/25"
                  />
                  <div className="relative -mt-11 flex max-w-full items-start justify-center gap-3 overflow-x-auto px-3 pb-1">
                    {lines.map((line, index) => {
                      const product = products.get(line.itemId);
                      const active = index === safeIndex;
                      const offset = index - (lines.length - 1) / 2;
                      const arcY = Math.round(offset * offset * 5);
                      return (
                        <button
                          key={line.key}
                          type="button"
                          onClick={() => setSelectedLineIndex(index)}
                          aria-label={`Afficher ${line.name} (quantité ${line.quantity})`}
                          aria-pressed={active}
                          className={`relative shrink-0 overflow-hidden rounded-full border-2 transition-all duration-500 ${
                            active
                              ? 'h-16 w-16 border-white shadow-xl'
                              : 'h-12 w-12 border-white/35 opacity-75 hover:opacity-100'
                          }`}
                          style={{
                            transform: `translateY(${arcY}px)${active ? ' scale(1.1)' : ''}`,
                            backgroundColor: line.themeBg,
                          }}
                        >
                          {product?.image ? (
                            <Image src={product.image} alt={line.name} fill sizes="64px" className="object-cover" />
                          ) : (
                            <span className="flex h-full items-center justify-center font-serif text-xl">{line.symbol}</span>
                          )}
                          <span className="absolute bottom-0 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] font-bold text-white">
                            {line.quantity}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {lines.length > 1 && (
                    <div className="mt-7 flex items-center gap-3">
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
            </DiscoveryReveal>

            <DiscoveryReveal
              as="aside"
              variant="right"
              delay={0.1}
              className="order-3 lg:col-span-4"
            >
              <aside
                className="rounded-3xl border p-5 shadow-2xl backdrop-blur-xl transition-colors duration-700 sm:p-6"
                style={{
                  backgroundColor: activeTheme?.glassBg ?? 'rgba(255,255,255,0.08)',
                  borderColor: activeTheme?.glassBorder ?? 'rgba(255,255,255,0.2)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xs font-black tracking-[0.18em] uppercase">Récapitulatif</h2>
                  <span className="text-[10px] text-white/70">{quantity} article{quantity !== 1 ? 's' : ''}</span>
                </div>
                <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  <AnimatePresence initial={false}>
                    {lines.map((line, index) => (
                      <motion.div
                        key={line.key}
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0, scale: 0.96 }}
                        transition={{ duration: 0.25 }}
                        className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-xs transition ${
                          index === safeIndex ? 'border-white/40 bg-white/15' : 'border-white/10 bg-white/5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedLineIndex(index)}
                          className="min-w-0 flex-1 text-left"
                          aria-current={index === safeIndex ? 'true' : undefined}
                        >
                          <p className="truncate font-bold text-white">
                            {line.quantity} × {line.name}
                          </p>
                          {line.selectedOptions.length > 0 && (
                            <p className="truncate text-[10px] text-white/65">
                              {line.selectedOptions.map((option) => option.name).join(' · ')}
                            </p>
                          )}
                        </button>
                        <span className="shrink-0 font-bold text-white">
                          {formatXof(line.unitPriceXof * BigInt(line.quantity))}
                        </span>
                        <button
                          type="button"
                          onClick={(event) =>
                            removeLineWithAnimation(line.key, line.name, event.currentTarget)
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
                    <span>Sous-total</span>
                    <span className="font-semibold text-white">{formatXof(previewTotalXof)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-extrabold tracking-wide uppercase shadow-xl transition hover:brightness-110 active:scale-[0.98]"
                  style={{
                    backgroundColor: activeTheme?.accent ?? '#C2185B',
                    color: activeTheme?.accentText ?? '#ffffff',
                  }}
                >
                  <span>Valider les plats</span>
                  <ChevronRight className="h-4 w-4" />
                </button>

                <div className="mt-3 flex justify-center">
                  <HoldToConfirmButton
                    label="Maintenir pour vider le panier"
                    holdingLabel="Suppression…"
                    onConfirm={handleClearCart}
                    className="w-full border-white/25 bg-white/5 text-white/85 hover:border-red-300/60 hover:text-white"
                  />
                </div>
                <Link
                  href="/menu"
                  className="mt-3 block text-center text-[10px] text-white/65 underline underline-offset-4 hover:text-white"
                >
                  Continuer mes achats
                </Link>
              </aside>
            </DiscoveryReveal>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  if (step === 3) {
    return (
      <div className="relative min-h-screen overflow-hidden pb-28 text-white" style={{ background: 'radial-gradient(circle at 45% 20%, #48252D 0%, #1C1014 48%, #120A0C 100%)' }}>
        <header className="border-b border-white/10 bg-black/25 backdrop-blur-xl">
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-4 md:px-10">
            <button type="button" onClick={() => setStep(2)} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10" aria-label="Retour aux détails de livraison">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">Étape 3 · Livraison</p>
              <h1 className="font-serif text-lg font-semibold">Paiement mobile</h1>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-5 pt-8 md:px-10">
          <DiscoveryReveal>
            <section className="rounded-[2rem] border border-white/15 bg-white/[0.055] p-6 shadow-2xl backdrop-blur-2xl sm:p-9">
              <p className="text-[10px] font-bold tracking-[0.2em] text-[#FFE0B8] uppercase">Récapitulatif</p>
              <h2 className="mt-1 font-serif text-3xl font-semibold">Presque à table, {customerName || 'bientôt'}.</h2>
              <p className="mt-2 text-sm text-white/60">{addressLine} · {selectedZone?.label ?? 'zone à confirmer'}</p>
              <p className="mt-1 text-xs text-white/45">{customerPhone}</p>
              <div className="mt-5 space-y-2 border-y border-white/10 py-4 text-sm">
                <div className="flex justify-between gap-4 text-white/65"><span>Sous-total</span><span>{formatXof(previewTotalXof)}</span></div>
                <div className="flex justify-between gap-4 text-white/65"><span>Livraison · {selectedZone?.label ?? 'zone à confirmer'}</span><span>{selectedZone ? formatXof(BigInt(selectedZone.deliveryFeeXof)) : '—'}</span></div>
                <div className="flex justify-between gap-4 pt-1 font-bold"><span>Total estimé</span><span className="text-[#FFE0B8]">{formatXof(previewTotalXof + (selectedZone ? BigInt(selectedZone.deliveryFeeXof) : 0n))}</span></div>
              </div>
              <p className="mt-6 text-[10px] font-bold tracking-[0.18em] text-white/55 uppercase">Choisir un moyen Mobile Money</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {(['MTN', 'MOOV'] as const).map((operator) => (
                  <button
                    key={operator}
                    type="button"
                    aria-pressed={paymentOperator === operator}
                    onClick={() => setPaymentOperator(operator)}
                    className={`rounded-2xl border p-4 text-left transition ${paymentOperator === operator ? 'border-[#FFE0B8]/55 bg-[#FFE0B8]/10' : 'border-white/12 bg-black/15 hover:bg-white/[0.06]'}`}
                  >
                    <span className="block text-sm font-bold">{operator} Money</span>
                    <span className="mt-1 block text-[10px] text-white/50">Paiement sécurisé via KKiaPay</span>
                  </button>
                ))}
              </div>
              <div role="status" className="mt-6 rounded-2xl border border-amber-200/20 bg-amber-200/[0.06] p-4 text-xs leading-relaxed text-amber-100/85">
                Le parcours est prêt, mais le compte marchand KKiaPay n’est pas encore activé. Aucun paiement ne sera simulé et aucune commande ne sera créée avant la configuration des identifiants marchands et du retour de paiement vérifié côté serveur.
              </div>
              <button type="button" disabled className="mt-5 w-full cursor-not-allowed rounded-full bg-[#FFE0B8] px-5 py-4 text-xs font-extrabold text-[#2E140B] opacity-50">
                Paiement {paymentOperator} indisponible pour le moment
              </button>
              <button type="button" onClick={() => setStep(2)} className="mt-4 flex w-full items-center justify-center gap-2 text-xs font-semibold text-white/65 underline underline-offset-4 hover:text-white">
                <ArrowLeft className="h-3.5 w-3.5" />
                Modifier le mode ou l’adresse
              </button>
            </section>
          </DiscoveryReveal>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden pb-28 text-white" style={{ background: 'radial-gradient(circle at 45% 20%, #48252D 0%, #1C1014 48%, #120A0C 100%)' }}>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-4 md:px-10">
          {step === 1 ? (
            <Link
              href="/menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10"
              aria-label="Retour à la carte"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10"
              aria-label="Retour au panier"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
              {step === 1 ? 'Votre sélection' : 'Étape 2 · Retrait ou livraison'}
            </p>
            <h1 className="font-serif text-lg font-semibold">
              {step === 1
                ? `Mon panier · ${quantity} article${quantity !== 1 ? 's' : ''}`
                : `Vos coordonnées · ${quantity} article${quantity !== 1 ? 's' : ''}`}
            </h1>
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto grid max-w-7xl gap-8 px-5 pt-8 md:px-10 lg:grid-cols-[1.1fr_0.9fr]">
        <DiscoveryReveal className="space-y-4">
          {lines.length === 0 ? (
            <section className="rounded-[2rem] border border-white/12 bg-white/[0.05] p-10 text-center shadow-xl backdrop-blur-xl">
              <ShoppingBag className="mx-auto h-11 w-11 text-[#FFE0B8]" />
              <h2 className="mt-4 font-serif text-3xl font-semibold">Votre panier attend sa première envie</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm text-white/65">
                Ajoutez des articles depuis la carte. Les quantités et options seront vérifiées à la commande.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/menu" className="rounded-full bg-[#FFE0B8] px-6 py-3 text-xs font-extrabold text-[#2E140B]">
                  Découvrir la carte
                </Link>
                {lastOrderLines.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreOrder}
                    className="rounded-full border border-white/20 px-6 py-3 text-xs font-bold transition hover:bg-white/10"
                  >
                    Recharger la dernière commande
                  </button>
                )}
              </div>
            </section>
          ) : (
            <>
              {lines.map((line, index) => {
                const product = products.get(line.itemId);
                return (
                  <article
                    key={line.key}
                    className="grid gap-4 rounded-[1.75rem] border border-white/12 bg-white/[0.055] p-4 shadow-xl backdrop-blur-xl sm:grid-cols-[104px_1fr_auto]"
                  >
                    <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-2xl" style={{ backgroundColor: line.themeBg }}>
                      {product?.image ? (
                        <Image src={product.image} alt="" fill sizes="104px" className="object-cover" />
                      ) : (
                        <span className="font-serif text-4xl text-white/75">{line.symbol}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold tracking-[0.16em] text-[#FFE0B8]/75 uppercase">Article {String(index + 1).padStart(2, '0')}</p>
                      <h2 className="mt-1 font-serif text-xl font-semibold leading-tight">{line.name}</h2>
                      {line.selectedOptions.length > 0 && (
                        <ul className="mt-2 space-y-1 text-xs text-white/60">
                          {line.selectedOptions.map((option) => (
                            <li key={option.id} className="flex justify-between gap-3">
                              <span>{option.name}</span>
                              {option.priceDeltaXof > 0n && <span>+{formatXof(option.priceDeltaXof)}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="mt-3 text-sm font-bold text-[#FFE0B8]">
                        {formatXof(line.unitPriceXof * BigInt(line.quantity))}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                      <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/15 p-1">
                        <button
                          type="button"
                          aria-label={`Diminuer la quantité de ${line.name}`}
                          onClick={() => updateQty(line.key, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-white/10"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold">{line.quantity}</span>
                        <button
                          type="button"
                          aria-label={`Augmenter la quantité de ${line.name}`}
                          onClick={() => updateQty(line.key, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-white/10"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        aria-label={`Retirer ${line.name} du panier`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-red-200/15 text-red-100/70 transition hover:bg-red-400/10 hover:text-red-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
              <div className="flex items-center justify-between px-1 text-xs text-white/55">
                <button type="button" onClick={clear} className="underline underline-offset-4 hover:text-white">
                  Vider le panier
                </button>
                <Link href="/menu" className="underline underline-offset-4 hover:text-white">
                  Continuer mes achats
                </Link>
              </div>
            </>
          )}
        </DiscoveryReveal>

        {lines.length > 0 && (
          <DiscoveryReveal variant="right" delay={0.08}>
            <form onSubmit={handleSubmit} className="space-y-5 rounded-[2rem] border border-white/15 bg-black/20 p-5 shadow-2xl backdrop-blur-2xl sm:p-7">
              <div>
                <p className="text-[10px] font-bold tracking-[0.2em] text-[#FFE0B8] uppercase">Étape 2 · Retrait ou livraison</p>
                <h2 className="mt-1 font-serif text-2xl font-semibold">Où et pour qui ?</h2>
                <p className="mt-2 text-xs leading-relaxed text-white/55">
                  Le serveur vérifie la disponibilité, les options et tous les montants avant d’enregistrer la commande.
                </p>
              </div>

              <fieldset className="grid grid-cols-2 gap-2">
                {(['PICKUP', 'DELIVERY'] as const).map((mode) => {
                  const active = fulfillmentMode === mode;
                  const unavailable = mode === 'DELIVERY' && zonesQuery.isSuccess && zones.length === 0;
                  return (
                    <label
                      key={mode}
                      className={`cursor-pointer rounded-2xl border p-3 transition ${active ? 'border-[#FFE0B8]/55 bg-[#FFE0B8]/10' : 'border-white/10 bg-white/[0.035] hover:bg-white/[0.07]'} ${unavailable ? 'cursor-not-allowed opacity-45' : ''}`}
                    >
                      <input
                        type="radio"
                        name="fulfillmentMode"
                        value={mode}
                        checked={active}
                        disabled={unavailable}
                        onChange={() => setFulfillmentMode(mode)}
                        className="sr-only"
                      />
                      <span className="block text-xs font-bold">{mode === 'PICKUP' ? 'À emporter' : 'Livraison'}</span>
                      <span className="mt-1 block text-[10px] text-white/55">
                        {mode === 'PICKUP' ? 'Retrait au restaurant' : 'Frais selon la zone'}
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              <div className="grid gap-3 sm:grid-cols-2">
                {customerProfileQuery.data && (
                  <p className="text-[11px] text-white/55 sm:col-span-2">
                    Nom et téléphone préremplis depuis votre compte. Vous pouvez les modifier.
                  </p>
                )}
                {customerProfileQuery.isError && (
                  <p role="status" className="text-[11px] text-amber-100 sm:col-span-2">
                    Votre profil n’a pas pu être chargé. Vérifiez vos coordonnées avant de confirmer.
                  </p>
                )}
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">Nom complet</span>
                  <input value={customerName} onChange={(event) => {
                    contactFieldsEditedRef.current.name = true;
                    setCustomerName(event.target.value);
                  }} required minLength={2} maxLength={120} autoComplete="name" className="w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-3 text-sm outline-none transition focus:border-[#FFE0B8]/50" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">Téléphone</span>
                  <input value={customerPhone} onChange={(event) => {
                    contactFieldsEditedRef.current.phone = true;
                    setCustomerPhone(event.target.value);
                  }} required minLength={6} maxLength={32} type="tel" autoComplete="tel" className="w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-3 text-sm outline-none transition focus:border-[#FFE0B8]/50" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">E-mail · facultatif</span>
                  <input value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} maxLength={254} type="email" autoComplete="email" className="w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-3 text-sm outline-none transition focus:border-[#FFE0B8]/50" />
                </label>
              </div>

              {fulfillmentMode === 'DELIVERY' && (
                <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                  <label className="block space-y-1.5">
                    <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">Adresse de livraison</span>
                    <input value={addressLine} onChange={(event) => setAddressLine(event.target.value)} required minLength={4} maxLength={300} autoComplete="street-address" className="w-full rounded-xl border border-white/12 bg-black/15 px-3.5 py-3 text-sm outline-none transition focus:border-[#FFE0B8]/50" />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">Zone</span>
                    <select
                      required
                      value={deliveryZone}
                      onChange={(event) => setDeliveryZone(event.target.value)}
                      disabled={zonesQuery.isPending || zones.length === 0}
                      className="w-full rounded-xl border border-white/12 bg-[#24171A] px-3.5 py-3 text-sm outline-none focus:border-[#FFE0B8]/50"
                    >
                      <option value="">
                        {zonesQuery.isPending ? 'Chargement des zones…' : zones.length ? 'Choisir une zone' : 'Aucune zone disponible'}
                      </option>
                      {zones.map((zone) => (
                        <option key={zone.code} value={zone.code}>
                          {zone.label} · {formatXof(BigInt(zone.deliveryFeeXof))}
                        </option>
                      ))}
                    </select>
                    {zonesQuery.isError && (
                      <button type="button" onClick={() => void zonesQuery.refetch()} className="text-[10px] text-amber-100 underline underline-offset-4">
                        Impossible de charger les zones · Réessayer
                      </button>
                    )}
                  </label>
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-[10px] font-bold tracking-wider text-white/65 uppercase">
                  {fulfillmentMode === 'DELIVERY' ? 'Instructions de livraison · facultatif' : 'Note pour le restaurant · facultatif'}
                </span>
                <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} maxLength={500} rows={2} className="w-full resize-y rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-3 text-sm outline-none transition focus:border-[#FFE0B8]/50" />
              </label>

              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="flex justify-between text-xs text-white/60">
                  <span>Sous-total estimé</span>
                  <span>{formatXof(previewTotalXof)}</span>
                </div>
                {fulfillmentMode === 'DELIVERY' && selectedZone && (
                  <div className="flex justify-between text-xs text-white/60">
                    <span>Livraison · {selectedZone.label}</span>
                    <span>{formatXof(BigInt(selectedZone.deliveryFeeXof))}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 text-sm font-bold">
                  <span>Total estimé</span>
                  <span className="text-[#FFE0B8]">
                    {formatXof(previewTotalXof + (fulfillmentMode === 'DELIVERY' && selectedZone ? BigInt(selectedZone.deliveryFeeXof) : 0n))}
                  </span>
                </div>
                <p className="text-[10px] leading-relaxed text-white/45">Estimation d’affichage seulement : le montant définitif est calculé par le serveur.</p>
              </div>

              {error && (
                <div role="alert" className="rounded-xl border border-red-200/20 bg-red-950/25 p-3 text-xs leading-relaxed text-red-100">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (fulfillmentMode === 'DELIVERY' && (!selectedZone || zonesQuery.isError))}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FFE0B8] px-5 py-4 text-xs font-extrabold tracking-wide text-[#2E140B] shadow-lg shadow-black/20 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
                {submitting
                  ? 'Envoi de la commande…'
                  : fulfillmentMode === 'DELIVERY'
                    ? 'Continuer vers le paiement'
                    : 'Confirmer la commande'}
              </button>
            </form>
          </DiscoveryReveal>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
