'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  ChefHat,
  PackageCheck,
  Car,
  Home,
  Phone,
  AlertTriangle,
  Bell,
  Clock,
  ReceiptText,
  Search,
  User,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { formatXof } from '@/data/menu';
import { ApiError, clearTrackingHash, extractTrackingToken, fetchApi } from '@/lib/api';

type OrderStage = 'confirmed' | 'preparing' | 'ready' | 'in_delivery' | 'delivered';

interface TrackingStep {
  id: OrderStage;
  label: string;
  detail: string;
  icon: typeof Check;
}

const TRACKING_STEPS: TrackingStep[] = [
  {
    id: 'confirmed',
    label: 'Confirmée et reçue',
    detail: 'Votre commande a bien été enregistrée par le restaurant.',
    icon: Check,
  },
  {
    id: 'preparing',
    label: 'En préparation',
    detail: 'Notre équipe cuisine votre commande à la demande.',
    icon: ChefHat,
  },
  {
    id: 'ready',
    label: 'Prête à être envoyée',
    detail: 'La commande est emballée et attend le départ du livreur.',
    icon: PackageCheck,
  },
  {
    id: 'in_delivery',
    label: 'Livraison en cours',
    detail: 'Le livreur est en route vers votre adresse (sans GPS temps réel).',
    icon: Car,
  },
  {
    id: 'delivered',
    label: 'Livrée',
    detail: 'Remise au client.',
    icon: Home,
  },
];

function statusToStage(orderStatus: string, fulfillmentMode: string): OrderStage {
  switch (orderStatus) {
    case 'PENDING':
      return 'confirmed';
    case 'CONFIRMED':
      return 'confirmed';
    case 'PREPARING':
      return 'preparing';
    case 'READY':
      return fulfillmentMode === 'DELIVERY' ? 'ready' : 'delivered';
    case 'COMPLETED':
      return 'delivered';
    case 'CANCELLED':
      return 'delivered';
    default:
      return 'confirmed';
  }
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
  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [manualRef, setManualRef] = useState('');
  const [manualToken, setManualToken] = useState('');
  const initialUrlHandled = useRef(false);
  const fetchOrder = useCallback(async (reference: string, token?: string) => {
    try {
      setLoading(true);
      setError(null);
      setOrder(null);
      const data = await fetchApi<OrderData>(
        `/orders/${encodeURIComponent(reference)}`,
        { method: 'GET' },
        token ? { 'X-Tracking-Token': token } : {},
      );
      setOrder(data);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 404) {
        setError(
          "Commande introuvable ou lien de suivi invalide. Vérifiez la référence et le token.",
        );
      } else if (err instanceof Error) {
        setError(err.message || "Impossible de charger le suivi.");
      } else {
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
      setLoading(false);
      return;
    }

    void fetchOrder(reference, tokenFromHash ?? undefined);
  }, [fetchOrder]);

  const currentStage = order
    ? statusToStage(order.orderStatus, order.fulfillmentMode)
    : 'confirmed';
  const currentIndex = TRACKING_STEPS.findIndex((s) => s.id === currentStage);
  const currentStep = TRACKING_STEPS[currentIndex] ?? TRACKING_STEPS[0];

  const isDelayed = order?.delivery
    ? order.delivery.status === 'FAILED' ||
      (order.delivery.status === 'ASSIGNED' && !order.delivery.dispatchedAt)
    : false;

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualRef.trim()) return;
    fetchOrder(manualRef.trim(), manualToken.trim() || undefined);
  };

  return (
    <div
      className="min-h-screen pb-28 text-white"
      style={{
        background:
          'radial-gradient(circle at 50% 15%, #3A1A26 0%, #1C1014 55%, #120A0C 100%)',
      }}
    >
      <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-serif text-lg font-semibold leading-tight">
                Suivi de commande
              </h1>
              {order ? (
                <p className="text-[11px] text-white/70">{order.referenceCode}</p>
              ) : (
                <p className="text-[11px] text-white/70">
                  {manualRef || 'Entrez votre référence'}
                </p>
              )}
            </div>
          </div>

          <Link
            href="/orders"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            <span>Historique</span>
          </Link>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-3xl space-y-6 px-5 pt-6">
        {!order && !loading && !error && (
          <section className="rounded-3xl bg-white/[0.06] p-6 backdrop-blur-xl">
            <h2 className="font-serif text-xl font-semibold text-white mb-4">
              Retrouver votre commande
            </h2>
            <form onSubmit={handleManualLookup} className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Numéro de commande (ex: RR-20261227-....)"
                  value={manualRef}
                  onChange={(e) => setManualRef(e.target.value)}
                  className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs text-white placeholder:text-white/60 focus:border-white/50 focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Token de suivi (#t=...) optionnel"
                  value={manualToken}
                  onChange={(e) => setManualToken(e.target.value)}
                  className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs text-white placeholder:text-white/60 focus:border-white/50 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-full bg-[#FFE0B8] px-5 py-3 text-xs font-extrabold tracking-wide uppercase text-[#2E140B] shadow-lg transition hover:bg-white"
                >
                  <Search className="h-4 w-4" />
                  <span>Voir le suivi</span>
                </button>
              </div>
              <p className="text-[10px] text-white/60">
                Le lien de suivi reçu par email/WhatsApp contient déjà la référence
                et le token (fragment #t=...). Ouvrez-le directement pour charger
                votre commande sans rien saisir.
              </p>
            </form>
          </section>
        )}

        {order && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-start gap-3 rounded-3xl bg-white/[0.08] p-4 backdrop-blur-xl"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FFE0B8]/20 text-[#FFE0B8]">
              <Bell className="h-4 w-4" />
            </span>
            <div className="text-xs leading-relaxed text-white/85">
              <p className="font-bold text-white">
                Statut en temps réel — serveur
              </p>
              <p className="mt-0.5">
                Ce statut provient directement de l&apos;API backend. Il est mis à
                jour dès que le personnel modifie l&apos;état de la commande.
              </p>
            </div>
          </motion.div>
        )}

        {order && isDelayed && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-3xl border border-amber-300/35 bg-amber-500/15 p-4 text-amber-100 backdrop-blur-xl"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div className="text-xs leading-relaxed">
              <p className="font-bold">Livraison retardée ou en échec</p>
              <p className="mt-0.5">
                {order.delivery?.status === 'FAILED'
                  ? 'La livraison a échoué. Contactez le restaurant pour plus d\'informations.'
                  : 'Le livreur a été assigné mais n\'est pas encore parti.'}
              </p>
            </div>
          </div>
        )}

        {loading && order === null && !error && (
          <div className="flex flex-col items-center justify-center py-20 text-white/60">
            <span className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></span>
            <p className="mt-3 text-sm">Chargement du suivi…</p>
          </div>
        )}

        {error && !order && (
          <section className="rounded-3xl bg-white/[0.06] p-6 backdrop-blur-xl border border-red-500/30">
            <h2 className="font-bold text-red-300 text-sm mb-2">Erreur</h2>
            <p className="text-xs text-white/80">{error}</p>
            <button
              onClick={() => {
                setError(null);
                setLoading(false);
                setOrder(null);
              }}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-white transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Réessayer</span>
            </button>
          </section>
        )}

        {order && !loading && !error && (
          <>
            <section className="relative overflow-hidden rounded-[2rem] bg-white/[0.06] p-6 backdrop-blur-xl sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-[#FFE0B8] uppercase">
                    État actuel
                  </p>
                  <h2 className="mt-1 font-serif text-3xl font-semibold text-white sm:text-4xl">
                    {currentStep.label}
                  </h2>
                  <p className="mt-1.5 text-sm text-white/80">{currentStep.detail}</p>
                </div>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#FFE0B8]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Sans géolocalisation GPS</span>
                </span>
              </div>

              <div
                className="relative mt-7 flex h-32 items-end overflow-hidden rounded-3xl bg-gradient-to-b from-black/20 to-black/45 px-6"
              >
                <div className="pointer-events-none absolute -top-10 left-1/4 h-28 w-44 rounded-full bg-[#FFE0B8]/10 blur-2xl" />
                <div className="pointer-events-none absolute -top-6 right-1/4 h-24 w-36 rounded-full bg-[#E91E63]/15 blur-2xl" />

                <div className="absolute inset-x-0 bottom-5 h-1.5 overflow-hidden bg-white/15">
                  <div
                    className="road-dash-track flex h-full w-[200%] items-center gap-8"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(to right, rgba(255,224,184,0.85) 0 28px, transparent 28px 64px)',
                    }}
                  />
                </div>

                <div className="relative z-10 mb-7 flex w-full items-center justify-center">
                  <div className="delivery-car-bob flex items-center gap-2 rounded-2xl bg-[#FFE0B8] px-5 py-3 text-[#2E140B] shadow-2xl shadow-black/45">
                    <Car className="h-8 w-8" />
                    <span className="text-xs font-extrabold tracking-wide uppercase">
                      {order.fulfillmentMode === 'DELIVERY' ? 'Livraison en cours' : 'Retrait sur place'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {order?.delivery && order.fulfillmentMode === 'DELIVERY' && (
              <section className="flex flex-col justify-between gap-4 rounded-3xl bg-white/[0.06] p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:p-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-[#FFE0B8] text-sm font-extrabold text-[#2E140B]">
                    LV
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-[0.12em] text-white/65 uppercase">
                      Livreur assigné
                    </p>
                    <p className="mt-0.5 text-base font-bold text-white">
                      {order.delivery.assignedToStaffUserId ? (
                        <>
                          <User className="h-4 w-4 inline" />
                          <span className="ml-1">
                            Livreur #{order.delivery.assignedToStaffUserId.slice(0, 6)}
                          </span>
                        </>
                      ) : (
                        '[Nom du livreur assigné]'
                      )}
                    </p>
                    <p className="text-xs text-white/75">
                      {order.delivery.zone || '[Zone]'} ·
                      {order.delivery.status || 'En attente'}
                    </p>
                  </div>
                </div>

                {order.delivery.assignedToStaffUserId && (
                  <a
                    href="tel:+22900000000"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FFE0B8] px-5 py-3 text-xs font-extrabold tracking-wide text-[#2E140B] shadow-lg transition hover:bg-white active:scale-95"
                  >
                    <Phone className="h-4 w-4" />
                    <span>Appeler le livreur</span>
                  </a>
                )}
              </section>
            )}

            <section className="rounded-3xl bg-white/[0.06] p-6 backdrop-blur-xl sm:p-8">
              <h2 className="font-serif text-2xl font-semibold text-white">
                Avancement de la commande
              </h2>

              <ol className="mt-6 space-y-5">
                {TRACKING_STEPS.map((step, idx) => {
                  const isCompleted = idx < currentIndex;
                  const isCurrent = idx === currentIndex;
                  const isFuture = idx > currentIndex;
                  const Icon = isCompleted ? Check : step.icon;

                  return (
                    <motion.li
                      key={step.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: isFuture ? 0.42 : 1, x: 0 }}
                      transition={{ delay: idx * 0.06, duration: 0.35 }}
                      className={`relative flex items-start gap-4 rounded-2xl p-3.5 transition ${
                        isCurrent
                          ? 'bg-white/[0.12] shadow-lg shadow-black/20'
                          : 'bg-transparent'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${stageClass(isCompleted, isCurrent)}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={`text-sm font-bold ${
                              isCurrent ? 'text-white' : isCompleted ? 'text-white/90' : 'text-white/75'
                            }`}
                          >
                            {step.label}
                          </p>
                          {isCurrent && (
                            <span className="rounded-full bg-[#FFE0B8]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#FFE0B8] uppercase">
                              En cours
                            </span>
                          )}
                          {isCompleted && (
                            <span className="text-[10px] font-semibold text-emerald-300">
                              Terminé
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-white/75">
                          {step.detail}
                        </p>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>

              {order.statusHistory.length > 0 && (
                <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4">
                  <h3 className="text-[10px] font-bold tracking-[0.16em] text-[#FFE0B8] uppercase mb-3">
                    Historique des statuts
                  </h3>
                  <ul className="space-y-2">
                    {order.statusHistory.map((entry, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-xs text-white/80">
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-white">
                          {entry.toStatus}
                        </span>
                        <div className="flex-1">
                          <p className="text-xs text-white/70 leading-relaxed">
                            {entry.reason || 'Statut mis à jour'}
                          </p>
                          <p className="mt-0.5 text-[9px] text-white/50">
                            {new Date(entry.createdAt).toLocaleString('fr-FR', {
                              timeZone: 'Africa/Porto-Novo',
                            })}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="rounded-3xl bg-white/[0.06] p-6 backdrop-blur-xl">
              <h2 className="text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase mb-4">
                Détail de votre commande
              </h2>

              <ul className="space-y-3 text-sm text-white/85">
                {order.items.map((item) => (
                  <li key={item.productNameSnapshot} className="flex flex-col gap-2">
                    <div className="flex justify-between items-baseline">
                      <span className="font-medium text-white">
                        {item.quantity} × {item.productNameSnapshot}
                      </span>
                      <span className="font-semibold text-white">
                        {formatXof(BigInt(item.lineTotalXof))}
                      </span>
                    </div>
                    {item.options.length > 0 && (
                      <ul className="ml-4 space-y-1 text-[10px] text-white/60">
                        {item.options.map((opt) => (
                          <li key={`${opt.optionGroupNameSnapshot}-${opt.optionNameSnapshot}`}>
                            {opt.optionGroupNameSnapshot} : {opt.optionNameSnapshot}
                            {opt.priceDeltaXof !== '0' && (
                              <span className="ml-1">
                                (+{formatXof(BigInt(opt.priceDeltaXof))})
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex justify-between border-t border-white/15 pt-3 text-base font-bold text-white">
                <span>Total</span>
                <span>{formatXof(BigInt(order.totalXof))}</span>
              </div>

              <div className="mt-3 flex gap-2 text-xs text-white/60">
                <span>Mode : {order.fulfillmentMode === 'DELIVERY' ? 'Livraison' : 'Retrait'}</span>
                <span>Paiement : {order.paymentStatus}</span>
                <span>
                  Frais de livraison : {formatXof(BigInt(order.deliveryFeeXof))}
                </span>
              </div>

              {order.delivery && order.fulfillmentMode === 'DELIVERY' && (
                <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/80">
                  <p className="font-bold text-white mb-1">Adresse de livraison</p>
                  <p>{order.delivery.addressLine}</p>
                  {order.delivery.zone && <p>Zone : {order.delivery.zone}</p>}
                  {order.delivery.instructions && (
                    <p>Instructions : {order.delivery.instructions}</p>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
