'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChefHat,
  PackageCheck,
  Car,
  Home,
  AlertTriangle,
  MapPin,
  ReceiptText,
  Store,
  RefreshCw,
  Phone,
  MessageCircle,
  Bike,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { WhatsAppOrderButton } from '@/components/WhatsAppOrderButton';
import { formatXof } from '@/data/menu';
import { ApiError, clearTrackingHash, extractTrackingToken, fetchApi } from '@/lib/api';
import { getAccessToken } from '@/lib/auth-session';
import { loadCustomerProfile } from '@/lib/customer-session';
import { DiscoveryReveal } from '@/components/ProInteractions';

type OrderStage = 'confirmed' | 'preparing' | 'ready' | 'in_delivery' | 'delivered';

interface TrackingStep {
  id: OrderStage;
  label: string;
  shortLabel: string;
  detail: string;
  icon: typeof Check;
}

const TRACKING_STEPS: TrackingStep[] = [
  {
    id: 'confirmed',
    label: 'Confirmée et reçue',
    shortLabel: 'Confirmée',
    detail: 'Votre commande a bien été enregistrée par le restaurant.',
    icon: Check,
  },
  {
    id: 'preparing',
    label: 'En préparation',
    shortLabel: 'Cuisine',
    detail: 'Notre équipe cuisine votre commande à la demande.',
    icon: ChefHat,
  },
  {
    id: 'ready',
    label: 'Prête à être envoyée',
    shortLabel: 'Prête',
    detail: 'La commande est emballée et attend le départ du livreur.',
    icon: PackageCheck,
  },
  {
    id: 'in_delivery',
    label: 'Livraison en cours',
    shortLabel: 'En route',
    detail: 'Le livreur est en route vers votre adresse.',
    icon: Car,
  },
  {
    id: 'delivered',
    label: 'Livrée',
    shortLabel: 'Livrée',
    detail: 'Remise au client.',
    icon: Home,
  },
];

function statusToStage(
  orderStatus: string,
  fulfillmentMode: string,
  deliveryStatus?: string | null,
): OrderStage {
  if (fulfillmentMode === 'DELIVERY' && deliveryStatus === 'DELIVERED') return 'delivered';
  if (fulfillmentMode === 'DELIVERY' && deliveryStatus === 'IN_TRANSIT') return 'in_delivery';
  switch (orderStatus) {
    case 'PENDING':
      return 'confirmed';
    case 'CONFIRMED':
      return 'confirmed';
    case 'PREPARING':
      return 'preparing';
    case 'READY':
      return 'ready';
    case 'COMPLETED':
      return 'delivered';
    case 'CANCELLED':
      return 'confirmed';
    default:
      return 'confirmed';
  }
}

function paymentStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    VOID: 'Annulé',
    PENDING: 'En attente',
    UNPAID: 'À régler',
    REFUNDED: 'Remboursé',
    PARTIALLY_REFUNDED: 'Partiellement remboursé',
    PAID: 'Payé',
    PARTIALLY_PAID: 'Partiellement payé',
  };
  return labels[status] ?? 'Statut non disponible';
}

function deliveryStatusLabel(status: string | null): string {
  const labels: Record<string, string> = {
    PENDING: 'En attente d’assignation',
    ASSIGNED: 'Livreur assigné',
    IN_TRANSIT: 'En route',
    DELIVERED: 'Livraison effectuée',
    FAILED: 'Incident de livraison',
    CANCELLED: 'Livraison annulée',
  };
  return status ? labels[status] ?? 'Statut non disponible' : 'Statut non disponible';
}

interface OrderItemSnapshot {
  productNameSnapshot: string;
  unitPriceXof: string;
  quantity: number;
  lineTotalXof: string;
  options: Array<{
    optionGroupNameSnapshot: string;
    optionNameSnapshot: string;
    priceDeltaXof: string;
  }>;
}

interface OrderData {
  referenceCode: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentMode: string;
  subtotalXof: string;
  deliveryFeeXof: string;
  discountXof: string;
  totalXof: string;
  currencyCode: string;
  placedAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: OrderItemSnapshot[];
  delivery: {
    id: string;
    status: string | null;
    addressLine: string;
    zone: string | null;
    instructions: string | null;
    assignedToStaffUserId: string | null;
    dispatchedAt: string | null;
    deliveredAt: string | null;
  } | null;
  statusHistory: Array<{
    fromStatus: string | null;
    toStatus: string;
    createdAt: string;
    reason: string | null;
  }>;
  paymentSummary: {
    confirmedXof: string;
    refundedXof: string;
    netCollectedXof: string;
  };
  trackingAvailable: boolean;
}

function stageClass(isCompleted: boolean, isCurrent: boolean): string {
  if (isCompleted) return 'bg-emerald-500/25 text-emerald-300';
  if (isCurrent) return 'bg-[#FFE0B8] text-[#2E140B] shadow-md';
  return 'bg-white/10 text-white/60';
}

export default function TrackOrderPage() {
  const router = useRouter();
  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const initialUrlHandled = useRef(false);
  const lastLookupRef = useRef<{ reference: string; token?: string } | null>(null);

  const fetchOrder = useCallback(async (reference: string, token?: string) => {
    try {
      lastLookupRef.current = { reference, ...(token ? { token } : {}) };
      setLoading(true);
      setError(null);
      if (!token && !getAccessToken()) {
        const profile = await loadCustomerProfile();
        if (!profile) {
          setOrder(null);
          setError("Connectez-vous pour retrouver vos commandes et leur suivi depuis Mes commandes.");
          return;
        }
      }
      const data = await fetchApi<OrderData>(
        `/orders/${encodeURIComponent(reference)}`,
        { method: 'GET' },
        token ? { 'X-Tracking-Token': token } : {},
      );
      setOrder(data);
      setLastUpdated(new Date());
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 404) {
        setOrder(null);
        setError(
          "Ce suivi est indisponible. Ouvrez Mes commandes pour choisir une commande ou réessayez le lien reçu.",
        );
      } else if (err instanceof Error) {
        setOrder(null);
        setError(err.message || "Impossible de charger le suivi.");
      } else {
        setOrder(null);
        setError("Une erreur inattendue est survenue.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialUrlHandled.current) return;
    initialUrlHandled.current = true;

    const urlParams = new URLSearchParams(window.location.search);
    const referenceFromPath = window.location.pathname.startsWith('/suivi/')
      ? decodeURIComponent(window.location.pathname.slice('/suivi/'.length))
      : null;
    const reference = referenceFromPath || urlParams.get('ref');
    const tokenFromHash = extractTrackingToken(window.location.hash);
    clearTrackingHash();
    if (!reference) {
      router.replace('/orders');
      return;
    }

    void fetchOrder(reference, tokenFromHash ?? undefined);
  }, [fetchOrder, router]);

  const currentStage = order
    ? statusToStage(order.orderStatus, order.fulfillmentMode, order.delivery?.status)
    : 'confirmed';
  const isCancelled = order?.orderStatus === 'CANCELLED';
  const visibleSteps = order?.fulfillmentMode === 'DELIVERY'
    ? TRACKING_STEPS
    : TRACKING_STEPS.filter((step) => step.id !== 'in_delivery');
  const currentIndex = visibleSteps.findIndex((step) => step.id === currentStage);
  const currentStep = visibleSteps[currentIndex] ?? visibleSteps[0];
  const progressRatio = isCancelled
    ? 0
    : Math.max(0.15, (currentIndex + 1) / visibleSteps.length);

  // SVG circular ring metrics (inspired by tracking1.png)
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  useEffect(() => {
    if (!order) return;
    const timer = window.setInterval(() => {
      const lastLookup = lastLookupRef.current;
      if (lastLookup) void fetchOrder(lastLookup.reference, lastLookup.token);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [fetchOrder, order]);

  const isDelayed = order?.delivery
    ? order.delivery.status === 'FAILED' ||
      (order.delivery.status === 'ASSIGNED' && !order.delivery.dispatchedAt)
    : false;

  return (
    <div
      className="min-h-screen pb-28 text-white lg:pb-10"
      style={{
        background:
          'radial-gradient(circle at 30% 15%, #3A1A26 0%, #1C1014 55%, #120A0C 100%)',
      }}
    >
      <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/orders"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour aux commandes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-serif text-lg font-semibold leading-tight">
                Suivi de commande
              </h1>
              {order && (
                <p className="text-[11px] text-[#FFE0B8]/80">#{order.referenceCode}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {order && (
              <span className="hidden items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold text-white/85 sm:inline-flex">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                En direct
                {lastUpdated && (
                  <span className="text-white/50">
                    · {lastUpdated.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </span>
            )}
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <ReceiptText className="h-3.5 w-3.5" />
              <span>Commandes</span>
            </Link>
            {order && (
              <WhatsAppOrderButton
                message={`Bonjour Triple R Délices, je suis la commande #${order.referenceCode}.`}
                label="WhatsApp"
                className="hidden sm:inline-flex"
              />
            )}
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-[1440px] px-5 pt-6 lg:px-8">
        {loading && order === null && !error && (
          <div className="flex flex-col items-center justify-center py-28 text-white/60">
            <span className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#FFE0B8]" />
            <p className="mt-3 text-sm">Chargement du suivi…</p>
          </div>
        )}

        {error && !order && (
          <section className="mx-auto mt-10 max-w-lg rounded-[2rem] bg-white/[0.06] p-8 backdrop-blur-xl">
            <h2 className="mb-2 text-sm font-bold text-red-300">Suivi indisponible</h2>
            <p className="text-xs leading-relaxed text-white/80">{error}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  const lastLookup = lastLookupRef.current;
                  if (lastLookup) void fetchOrder(lastLookup.reference, lastLookup.token);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Réessayer</span>
              </button>
              <Link
                href="/orders"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE0B8] px-4 py-2 text-xs font-extrabold text-[#2E140B] transition hover:bg-white"
              >
                Voir mes commandes
              </Link>
            </div>
          </section>
        )}

        {order && !error && (
          <div className="space-y-5">
            {isDelayed && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl bg-amber-500/15 px-5 py-3.5 text-amber-100 backdrop-blur-xl"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold">Livraison retardée ou en échec</p>
                  <p className="mt-0.5 text-amber-100/80">
                    {order.delivery?.status === 'FAILED'
                      ? "La livraison a échoué. Contactez le restaurant pour plus d'informations."
                      : "Le livreur a été assigné mais n'est pas encore parti."}
                  </p>
                </div>
              </div>
            )}

            {/* Wide PC split-screen inspired by tracking1.png */}
            <div className="lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(360px,1fr)] lg:items-stretch lg:gap-6">
              {/* LEFT MAIN COLUMN — Full-height visual map canvas + floating ETA dock */}
              <DiscoveryReveal className="flex flex-col">
                <section className="relative flex min-h-[420px] flex-1 flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#2B1720] via-[#1B1218] to-[#120A0E] shadow-2xl shadow-black/40 lg:min-h-[calc(100vh-140px)]">
                  {/* Stylized isometric city grid background */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-[0.16]"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(255,224,184,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,224,184,0.35) 1px, transparent 1px)',
                      backgroundSize: '48px 48px',
                      transform: 'perspective(600px) rotateX(28deg) scale(1.25)',
                      transformOrigin: 'center top',
                    }}
                  />

                  {/* Soft ambient glows */}
                  <div className="pointer-events-none absolute top-1/4 left-1/4 h-72 w-72 rounded-full bg-[#FFE0B8]/10 blur-3xl" />
                  <div className="pointer-events-none absolute right-1/4 bottom-1/3 h-64 w-64 rounded-full bg-[#E91E63]/15 blur-3xl" />

                  {/* Top floating pills over map */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-5">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3.5 py-1.5 text-[11px] font-semibold text-white/85 backdrop-blur-md">
                      {order.fulfillmentMode === 'DELIVERY' ? (
                        <Car className="h-3.5 w-3.5 text-[#FFE0B8]" />
                      ) : (
                        <Store className="h-3.5 w-3.5 text-[#FFE0B8]" />
                      )}
                      {order.fulfillmentMode === 'DELIVERY' ? 'Livraison' : 'Retrait sur place'}
                    </span>

                    <span className="rounded-full bg-black/45 px-3 py-1.5 text-[10px] font-semibold text-white/60 backdrop-blur-md">
                      Illustration · suivi par étapes
                    </span>
                  </div>

                  {/* Animated stylized route visual */}
                  {!isCancelled && (
                    <div className="relative z-10 mx-auto my-auto flex w-full max-w-2xl flex-col items-center px-6 py-8">
                      <svg
                        viewBox="0 0 600 220"
                        className="h-auto w-full overflow-visible"
                        aria-hidden="true"
                      >
                        {/* Background dashed route */}
                        <path
                          d="M 70 165 C 180 40, 390 210, 530 65"
                          fill="none"
                          stroke="rgba(255,224,184,0.22)"
                          strokeWidth="4"
                          strokeDasharray="10 10"
                          strokeLinecap="round"
                        />
                        {/* Animated active route progress */}
                        <motion.path
                          d="M 70 165 C 180 40, 390 210, 530 65"
                          fill="none"
                          stroke="#FFE0B8"
                          strokeWidth="4"
                          strokeLinecap="round"
                          initial={{ pathLength: 0 }}
                          animate={{ pathLength: progressRatio }}
                          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
                        />

                        {/* Restaurant origin node */}
                        <g transform="translate(70, 165)">
                          <circle r="18" fill="rgba(255,224,184,0.18)" />
                          <circle r="9" fill="#FFE0B8" />
                        </g>

                        {/* Destination node */}
                        <g transform="translate(530, 65)">
                          <circle r="20" fill="rgba(52,211,153,0.18)" />
                          <circle r="9" fill={currentStage === 'delivered' ? '#34d399' : '#ffffff'} />
                        </g>
                      </svg>

                      <div className="mt-2 flex w-full justify-between text-[11px] font-semibold text-white/70">
                        <span className="inline-flex items-center gap-1.5">
                          <Store className="h-3.5 w-3.5 text-[#FFE0B8]" />
                          Triple R Délices
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                          {order.delivery?.zone ?? 'Votre adresse'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Bottom floating dock — circular progress ring + stage + delivery info (tracking1.png vibe) */}
                  <div className="relative z-10 m-4 rounded-[1.75rem] bg-black/55 p-4 backdrop-blur-xl sm:m-6 sm:p-5">
                    <div className="flex flex-wrap items-center gap-4">
                      {/* Circular SVG progress ring */}
                      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                          <circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            fill="none"
                            stroke="rgba(255,255,255,0.12)"
                            strokeWidth="5"
                          />
                          <motion.circle
                            cx="32"
                            cy="32"
                            r={ringRadius}
                            fill="none"
                            stroke={isCancelled ? '#f87171' : '#34d399'}
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            initial={{ strokeDashoffset: ringCircumference }}
                            animate={{ strokeDashoffset: ringOffset }}
                            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </svg>
                        <div className="absolute text-center leading-tight">
                          <span className="block text-sm font-extrabold text-white">
                            {isCancelled ? '—' : `${currentIndex + 1}/${visibleSteps.length}`}
                          </span>
                          <span className="block text-[9px] text-white/55 uppercase">
                            {isCancelled ? 'stop' : 'étape'}
                          </span>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                          État actuel
                        </p>
                        <h2 className="mt-0.5 font-serif text-xl font-semibold text-white sm:text-2xl">
                          {isCancelled ? 'Commande annulée' : currentStep.label}
                        </h2>
                        <p className="mt-0.5 text-xs text-white/75">
                          {isCancelled
                            ? order.statusHistory.find((e) => e.toStatus === 'CANCELLED')?.reason ||
                              'Cette commande a été annulée.'
                            : currentStep.detail}
                        </p>
                      </div>

                    </div>
                  </div>

                  {/* Dedicated courier avatar & coordinates bar (tracking1.png reference) */}
                  {order.delivery && order.fulfillmentMode === 'DELIVERY' && (
                    <div className="relative z-10 mx-4 mb-4 flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] bg-white/[0.08] px-4 py-3.5 backdrop-blur-xl sm:mx-6 sm:mb-6 sm:px-5">
                      <div className="flex min-w-0 items-center gap-3.5">
                        {/* Courier Avatar */}
                        <div className="relative shrink-0">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE0B8] to-[#D4A373] text-sm font-extrabold text-[#2E140B] ring-2 ring-white/20 shadow-lg">
                            {order.delivery.assignedToStaffUserId ? (
                              <Bike className="h-5 w-5" />
                            ) : (
                              'LV'
                            )}
                          </div>
                          <span
                            className={`absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full ring-2 ring-[#1B1218] ${
                              order.delivery.status === 'IN_TRANSIT'
                                ? 'bg-emerald-400'
                                : order.delivery.status === 'ASSIGNED'
                                  ? 'bg-amber-300'
                                  : order.delivery.status === 'DELIVERED'
                                    ? 'bg-emerald-400'
                                    : 'bg-white/40'
                            }`}
                          />
                        </div>

                        {/* Courier identity & coordinates */}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">
                            {order.delivery.assignedToStaffUserId
                              ? 'Livreur Triple R'
                              : 'Livreur en attente d’assignation'}
                          </p>
                          <p className="truncate text-[11px] text-white/65">
                            {order.delivery.zone ? `Zone : ${order.delivery.zone}` : 'Zone non renseignée'}
                            {order.delivery.addressLine ? ` · ${order.delivery.addressLine}` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Contact action buttons (ready for courier phone/chat when provided by API) */}
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled
                          title="Messagerie livreur bientôt disponible"
                          aria-label="Envoyer un message au livreur"
                          className="flex h-10 w-10 cursor-not-allowed items-center justify-center rounded-full bg-white/10 text-white/45 transition"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled
                          title="Numéro du livreur non disponible"
                          aria-label="Appeler le livreur"
                          className="flex h-10 w-10 cursor-not-allowed items-center justify-center rounded-full bg-emerald-500/25 text-emerald-200/60 transition"
                        >
                          <Phone className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </DiscoveryReveal>

              {/* RIGHT SIDEBAR — compact timeline + order details */}
              <div className="mt-6 flex flex-col gap-5 lg:mt-0">
                {!isCancelled && (
                  <DiscoveryReveal delay={0.05}>
                    <section className="rounded-[2rem] bg-white/[0.05] p-6 backdrop-blur-xl">
                      <h2 className="text-[11px] font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                        Avancement
                      </h2>

                      <ol className="mt-4 space-y-2.5">
                        {visibleSteps.map((step, idx) => {
                          const isCompleted = idx < currentIndex;
                          const isCurrent = idx === currentIndex;
                          const isFuture = idx > currentIndex;
                          const Icon = isCompleted ? Check : step.icon;

                          return (
                            <motion.li
                              key={step.id}
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: isFuture ? 0.4 : 1, x: 0 }}
                              transition={{ delay: idx * 0.05, duration: 0.3 }}
                              className={`flex items-start gap-3 rounded-2xl p-2.5 transition ${
                                isCurrent ? 'bg-white/[0.1]' : 'bg-transparent'
                              }`}
                            >
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${stageClass(isCompleted, isCurrent)}`}
                              >
                                <Icon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-bold text-white">{step.label}</p>
                                  {isCurrent && (
                                    <span className="rounded-full bg-[#FFE0B8]/20 px-2 py-0.5 text-[9px] font-bold text-[#FFE0B8] uppercase">
                                      En cours
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-white/65">
                                  {step.detail}
                                </p>
                              </div>
                            </motion.li>
                          );
                        })}
                      </ol>
                    </section>
                  </DiscoveryReveal>
                )}

                <DiscoveryReveal delay={0.1}>
                  <section className="rounded-[2rem] bg-white/[0.05] p-6 backdrop-blur-xl">
                    <h2 className="mb-3 text-[11px] font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                      Votre commande
                    </h2>

                    <ul className="divide-y divide-white/[0.07] text-xs text-white/85">
                      {order.items.map((item, idx) => (
                        <li key={`${item.productNameSnapshot}-${idx}`} className="py-2.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-medium text-white">
                              <strong className="mr-1.5 text-[#FFE0B8]">{item.quantity}×</strong>
                              {item.productNameSnapshot}
                            </span>
                            <span className="shrink-0 font-semibold text-white">
                              {formatXof(BigInt(item.lineTotalXof))}
                            </span>
                          </div>
                          {item.options.length > 0 && (
                            <p className="mt-1 pl-5 text-[10px] text-white/55">
                              {item.options
                                .map(
                                  (opt) =>
                                    `${opt.optionNameSnapshot}${
                                      opt.priceDeltaXof !== '0'
                                        ? ` (+${formatXof(BigInt(opt.priceDeltaXof))})`
                                        : ''
                                    }`,
                                )
                                .join(' · ')}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3">
                      <span className="text-xs font-semibold text-white/75">
                        Total ({paymentStatusLabel(order.paymentStatus)})
                      </span>
                      <span className="font-serif text-xl font-semibold text-[#FFE0B8]">
                        {formatXof(BigInt(order.totalXof))}
                      </span>
                    </div>

                    {order.delivery && order.fulfillmentMode === 'DELIVERY' && (
                      <div className="mt-4 rounded-2xl bg-white/[0.06] p-3.5 text-xs text-white/80">
                        <p className="mb-1 flex items-center gap-1.5 font-bold text-white">
                          <MapPin className="h-3.5 w-3.5 text-[#FFE0B8]" />
                          Adresse de livraison
                        </p>
                        <p>{order.delivery.addressLine}</p>
                        {order.delivery.zone && (
                          <p className="text-white/60">Zone : {order.delivery.zone}</p>
                        )}
                        {order.delivery.instructions && (
                          <p className="mt-1 text-white/60">
                            Note : {order.delivery.instructions}
                          </p>
                        )}
                      </div>
                    )}

                    {order.statusHistory.length > 0 && (
                      <div className="mt-4 border-t border-white/10 pt-3">
                        <p className="mb-2 text-[10px] font-bold tracking-[0.16em] text-white/50 uppercase">
                          Historique
                        </p>
                        <ul className="space-y-1.5">
                          {order.statusHistory.map((entry, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between gap-2 text-[11px] text-white/65"
                            >
                              <span className="truncate">
                                <strong className="mr-1.5 text-white/90">{entry.toStatus}</strong>
                                {entry.reason || ''}
                              </span>
                              <span className="shrink-0 text-[10px] text-white/45">
                                {new Date(entry.createdAt).toLocaleTimeString('fr-FR', {
                                  timeZone: 'Africa/Porto-Novo',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                </DiscoveryReveal>
              </div>
            </div>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
