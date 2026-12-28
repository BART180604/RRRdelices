'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Package,
  MapPin,
  RotateCcw,
  Truck,
  Store,
  ChevronRight,
  UtensilsCrossed,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { OrderItemsArcCarousel } from '@/components/OrderItemsArcCarousel';
import { WhatsAppOrderButton } from '@/components/WhatsAppOrderButton';
import { formatXof } from '@/data/menu';
import { loadCustomerProfile } from '@/lib/customer-session';
import { ApiError, fetchApi } from '@/lib/api';
import { DiscoveryReveal } from '@/components/ProInteractions';

interface OrderSummary {
  referenceCode: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentMode: string;
  totalXof: string;
  placedAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: Array<{ productNameSnapshot: string; quantity: number; lineTotalXof: string }>;
}

type OrderFilter = 'all' | 'active' | 'done';

const ACTIVE_STATUSES = new Set(['PENDING', 'CONFIRMED', 'PREPARING', 'READY']);

function isOrderActive(order: OrderSummary): boolean {
  return ACTIVE_STATUSES.has(order.orderStatus);
}

function statusClass(status: string): string {
  if (status === 'COMPLETED') return 'bg-emerald-500/20 text-emerald-300';
  if (status === 'CANCELLED') return 'bg-red-500/20 text-red-300';
  if (status === 'READY' || status === 'PREPARING') return 'bg-[#FFE0B8]/20 text-[#FFE0B8]';
  return 'bg-white/10 text-white/75';
}

function paymentClass(status: string): string {
  if (status === 'PAID') return 'bg-emerald-500/15 text-emerald-300';
  if (status === 'UNPAID') return 'bg-amber-500/20 text-amber-300';
  return 'bg-white/10 text-white/65';
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: 'En attente',
    CONFIRMED: 'Confirmée',
    PREPARING: 'En préparation',
    READY: 'Prête',
    COMPLETED: 'Terminée',
    CANCELLED: 'Annulée',
  };
  return labels[status] ?? 'Statut indisponible';
}

function paymentLabel(status: string): string {
  const labels: Record<string, string> = {
    VOID: 'Annulé',
    PENDING: 'En attente',
    UNPAID: 'À régler',
    REFUNDED: 'Remboursé',
    PARTIALLY_REFUNDED: 'Part. remboursé',
    PAID: 'Payé',
    PARTIALLY_PAID: 'Part. payé',
  };
  return labels[status] ?? 'Statut indisponible';
}

/**
 * Page Mes commandes — Master-Detail plein écran sur PC.
 *
 * Appelle l'API backend `GET /me/orders` lorsque le client est authentifié.
 * Aucune fausse commande n'est inventée.
 */
export default function OrdersHistoryPage() {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notAuthenticated, setNotAuthenticated] = useState(false);
  const [filter, setFilter] = useState<OrderFilter>('all');
  const [selectedRef, setSelectedRef] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setNotAuthenticated(false);
      const profile = await loadCustomerProfile();
      if (!profile) {
        setNotAuthenticated(true);
        setOrders(null);
        return;
      }
      const data = await fetchApi<OrderSummary[]>('/me/orders', { method: 'GET' });
      setOrders(data);
      // Auto-select the first active order, otherwise the most recent one
      const firstActive = data.find(isOrderActive);
      setSelectedRef((prev) => {
        if (prev && data.some((o) => o.referenceCode === prev)) return prev;
        return firstActive?.referenceCode ?? data[0]?.referenceCode ?? null;
      });
    } catch (err: unknown) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setNotAuthenticated(true);
      } else if (err instanceof Error) {
        setError(err.message || "Impossible de charger l'historique.");
      } else {
        setError("Une erreur inattendue est survenue.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const activeCount = useMemo(
    () => (orders ? orders.filter(isOrderActive).length : 0),
    [orders],
  );
  const doneCount = useMemo(
    () => (orders ? orders.filter((o) => !isOrderActive(o)).length : 0),
    [orders],
  );

  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    if (filter === 'active') return orders.filter(isOrderActive);
    if (filter === 'done') return orders.filter((o) => !isOrderActive(o));
    return orders;
  }, [orders, filter]);

  const selectedOrder = useMemo(() => {
    if (!filteredOrders.length) return null;
    return (
      filteredOrders.find((o) => o.referenceCode === selectedRef) ??
      filteredOrders[0]
    );
  }, [filteredOrders, selectedRef]);

  const totalXof = useMemo(
    () => (orders ? orders.reduce((acc, o) => acc + BigInt(o.totalXof), 0n) : 0n),
    [orders],
  );

  return (
    <div
      className="min-h-screen pb-28 text-white lg:pb-12"
      style={{
        background:
          'radial-gradient(circle at 22% 12%, #3A1A26 0%, #1C1014 52%, #120A0C 100%)',
      }}
    >
      <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
                Suivi & historique
              </p>
              <h1 className="font-serif text-lg font-semibold leading-tight sm:text-xl">
                Mes commandes
              </h1>
            </div>
          </div>

          {orders && orders.length > 0 && (
            <div className="hidden items-center gap-6 text-xs text-white/65 sm:flex">
              <span>
                <strong className="font-bold text-white">{orders.length}</strong> commande
                {orders.length > 1 ? 's' : ''}
              </span>
              {activeCount > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#FFE0B8]">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FFE0B8] opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FFE0B8]" />
                  </span>
                  <strong>{activeCount}</strong> en cours
                </span>
              )}
              <span>
                Total cumulé : <strong className="text-white">{formatXof(totalXof)}</strong>
              </span>
            </div>
          )}

          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            <span>La carte</span>
          </Link>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-[1440px] px-5 pt-6 lg:px-8">
        {/* Not authenticated state */}
        {notAuthenticated && !loading && !error && (
          <DiscoveryReveal>
            <section className="mx-auto mt-10 max-w-lg rounded-[2rem] bg-white/[0.05] p-10 text-center backdrop-blur-xl">
              <Package className="mx-auto mb-4 h-12 w-12 text-[#FFE0B8]/70" />
              <h2 className="font-serif text-2xl font-semibold text-white">Connexion requise</h2>
              <p className="mx-auto mt-2 max-w-xs text-sm text-white/70">
                Retrouvez vos commandes en cours, leur suivi et votre historique dès que vous êtes connecté.
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href="/login"
                  className="rounded-full bg-[#FFE0B8] px-6 py-3 text-xs font-extrabold text-[#2E140B] transition hover:bg-white"
                >
                  Se connecter
                </Link>
                <Link
                  href="/menu"
                  className="rounded-full bg-white/10 px-6 py-3 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  Découvrir la carte
                </Link>
              </div>
            </section>
          </DiscoveryReveal>
        )}

        {/* Loading state */}
        {loading && !orders && !error && !notAuthenticated && (
          <div className="flex flex-col items-center justify-center py-28 text-white/60">
            <span className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#FFE0B8]" />
            <p className="mt-3 text-sm">Chargement de vos commandes…</p>
          </div>
        )}

        {/* Error state */}
        {error && !orders && !notAuthenticated && (
          <DiscoveryReveal>
            <section className="mx-auto mt-10 max-w-lg rounded-3xl bg-white/[0.06] p-8 backdrop-blur-xl">
              <h2 className="mb-2 text-sm font-bold text-red-300">Erreur</h2>
              <p className="text-xs text-white/80">{error}</p>
              <button
                type="button"
                onClick={() => void fetchOrders()}
                className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Réessayer</span>
              </button>
            </section>
          </DiscoveryReveal>
        )}

        {/* Empty state */}
        {orders && orders.length === 0 && !loading && !error && !notAuthenticated && (
          <DiscoveryReveal>
            <section className="mx-auto mt-10 max-w-lg rounded-[2rem] bg-white/[0.05] p-12 text-center backdrop-blur-xl">
              <Package className="mx-auto mb-4 h-11 w-11 text-[#FFE0B8]/60" />
              <h2 className="font-serif text-2xl font-semibold text-white">
                Aucune commande enregistrée
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-sm text-white/70">
                Passez votre première commande pour la suivre en direct et la retrouver ici.
              </p>
              <Link
                href="/menu"
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#FFE0B8] px-6 py-3 text-xs font-extrabold text-[#2E140B] transition hover:bg-white"
              >
                Découvrir la carte
              </Link>
            </section>
          </DiscoveryReveal>
        )}

        {/* Master-Detail PC layout */}
        {orders && orders.length > 0 && !loading && !error && (
          <div className="lg:grid lg:grid-cols-[minmax(330px,36%)_minmax(0,1fr)] lg:items-start lg:gap-8">
            {/* LEFT RAIL — scrollable order list */}
            <aside className="space-y-4 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto lg:pr-2">
              {/* Filter pills */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `Toutes (${orders.length})` },
                    { id: 'active', label: `En cours (${activeCount})` },
                    { id: 'done', label: `Terminées (${doneCount})` },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'bg-[#FFE0B8] text-[#2E140B] shadow-md'
                          : 'bg-white/[0.07] text-white/75 hover:bg-white/[0.14] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Filtered list */}
              {filteredOrders.length === 0 ? (
                <p className="rounded-2xl bg-white/[0.04] px-4 py-8 text-center text-xs text-white/55">
                  Aucune commande dans cette catégorie.
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.07]">
                  {filteredOrders.map((order) => {
                    const isSelected = selectedOrder?.referenceCode === order.referenceCode;
                    const active = isOrderActive(order);
                    const totalItems = order.items.reduce((s, i) => s + i.quantity, 0);

                    return (
                      <li key={order.referenceCode} className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedRef(order.referenceCode)}
                          className={`group relative flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#FFE0B8]/18 via-white/[0.09] to-transparent shadow-lg shadow-black/20'
                              : 'hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {active && (
                                <span className="relative flex h-2 w-2 shrink-0">
                                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FFE0B8] opacity-75" />
                                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FFE0B8]" />
                                </span>
                              )}
                              <span className="truncate text-sm font-bold text-white">
                                #{order.referenceCode}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${statusClass(order.orderStatus)}`}
                              >
                                {statusLabel(order.orderStatus)}
                              </span>
                            </div>

                            <p className="mt-1 truncate text-xs text-white/55">
                              {new Date(order.placedAt).toLocaleString('fr-FR', {
                                timeZone: 'Africa/Porto-Novo',
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}{' '}
                              · {totalItems} article{totalItems > 1 ? 's' : ''}
                            </p>

                            <p className="mt-1 truncate text-xs text-white/75">
                              {order.items.map((i) => `${i.quantity}× ${i.productNameSnapshot}`).join(', ')}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="text-sm font-extrabold text-[#FFE0B8]">
                              {formatXof(BigInt(order.totalXof))}
                            </span>
                            <ChevronRight
                              className={`h-4 w-4 transition ${
                                isSelected
                                  ? 'translate-x-0.5 text-[#FFE0B8]'
                                  : 'text-white/25 group-hover:text-white/60'
                              }`}
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </aside>

            {/* RIGHT STAGE — living detail view with semi-circular carousel */}
            <section className="mt-8 lg:mt-0">
              <AnimatePresence mode="wait">
                {selectedOrder && (
                  <motion.div
                    key={selectedOrder.referenceCode}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-6"
                  >
                    {/* Semi-circular carousel hero for order items */}
                    <OrderItemsArcCarousel
                      items={selectedOrder.items}
                      orderRef={selectedOrder.referenceCode}
                    />

                    {/* Header & primary actions */}
                    <div className="flex flex-wrap items-end justify-between gap-4 px-1">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusClass(selectedOrder.orderStatus)}`}
                          >
                            {statusLabel(selectedOrder.orderStatus)}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${paymentClass(selectedOrder.paymentStatus)}`}
                          >
                            {paymentLabel(selectedOrder.paymentStatus)}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white/80">
                            {selectedOrder.fulfillmentMode === 'DELIVERY' ? (
                              <Truck className="h-3 w-3" />
                            ) : (
                              <Store className="h-3 w-3" />
                            )}
                            {selectedOrder.fulfillmentMode === 'DELIVERY' ? 'Livraison' : 'Retrait'}
                          </span>
                        </div>

                        <h2 className="mt-2 font-serif text-2xl font-semibold text-white sm:text-3xl">
                          Commande #{selectedOrder.referenceCode}
                        </h2>
                        <p className="mt-0.5 text-xs text-white/60">
                          Passée le{' '}
                          {new Date(selectedOrder.placedAt).toLocaleString('fr-FR', {
                            timeZone: 'Africa/Porto-Novo',
                            dateStyle: 'long',
                            timeStyle: 'short',
                          })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                          href={`/track?ref=${encodeURIComponent(selectedOrder.referenceCode)}`}
                          className="inline-flex items-center gap-2 rounded-full bg-[#FFE0B8] px-5 py-2.5 text-xs font-extrabold text-[#2E140B] shadow-lg transition hover:bg-white"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {isOrderActive(selectedOrder) ? 'Suivre en direct' : 'Voir le suivi'}
                          </span>
                        </Link>
                        <Link
                          href="/menu"
                          className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Recommander</span>
                        </Link>
                        <WhatsAppOrderButton
                          message={`Bonjour Triple R Délices, j'ai une question concernant ma commande #${selectedOrder.referenceCode}.`}
                          label="WhatsApp"
                        />
                      </div>
                    </div>

                    {/* Scannable line items breakdown */}
                    <div className="rounded-[2rem] bg-white/[0.04] p-6 backdrop-blur-xl">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-[11px] font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                          Détail des articles
                        </h3>
                        <span className="text-xs text-white/55">
                          {selectedOrder.items.reduce((s, i) => s + i.quantity, 0)} article
                          {selectedOrder.items.reduce((s, i) => s + i.quantity, 0) > 1 ? 's' : ''}
                        </span>
                      </div>

                      <ul className="divide-y divide-white/[0.08] text-sm">
                        {selectedOrder.items.map((item, idx) => (
                          <li
                            key={`${item.productNameSnapshot}-${idx}`}
                            className="flex items-center justify-between py-2.5"
                          >
                            <span className="text-white/85">
                              <strong className="mr-2 font-bold text-[#FFE0B8]">
                                {item.quantity}×
                              </strong>
                              {item.productNameSnapshot}
                            </span>
                            <span className="font-semibold text-white">
                              {formatXof(BigInt(item.lineTotalXof))}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-4">
                        <span className="text-sm font-semibold text-white/80">Total</span>
                        <span className="font-serif text-2xl font-semibold text-[#FFE0B8]">
                          {formatXof(BigInt(selectedOrder.totalXof))}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
