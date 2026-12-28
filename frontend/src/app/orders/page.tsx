'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Package, ReceiptText } from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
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

/**
 * Page Historique des commandes.
 *
 * Appelle l'API backend `GET /me/orders` lorsque le client est authentifié
 * (access token en mémoire). Sans token, affiche un message invitant à se
 * connecter pour accéder à l'historique serveur.
 *
 * Aucune fausse commande passée n'est inventée.
 */
export default function OrdersHistoryPage() {
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notAuthenticated, setNotAuthenticated] = useState(false);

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
    fetchOrders();
  }, [fetchOrders]);

  const totalXof = orders
    ? orders.reduce((acc, o) => acc + BigInt(o.totalXof), 0n)
    : 0n;

  const statusClass = (status: string): string => {
    if (status === 'COMPLETED') return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    if (status === 'CANCELLED') return 'bg-red-500/20 text-red-300 border border-red-500/40';
    return 'bg-white/10 text-white/60 border border-white/20';
  };

  const paymentClass = (status: string): string => {
    if (status === 'PAID') return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
    if (status === 'UNPAID') return 'bg-amber-500/20 text-amber-300 border border-amber-500/40';
    return 'bg-white/10 text-white/60 border border-white/20';
  };

  const statusLabel = (status: string): string => {
    const labels: Record<string, string> = {
      PENDING: 'En attente',
      CONFIRMED: 'Confirmée',
      PREPARING: 'En préparation',
      READY: 'Prête',
      COMPLETED: 'Terminée',
      CANCELLED: 'Annulée',
    };
    return labels[status] ?? 'Statut non disponible';
  };

  const paymentLabel = (status: string): string => {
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
              href="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour au profil"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">Votre histoire</p>
              <h1 className="font-serif text-lg font-semibold">Mes commandes</h1>
            </div>
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-3xl space-y-6 px-5 pt-6">
        {/* Not authenticated state */}
        {notAuthenticated && !loading && !error && (
          <DiscoveryReveal>
          <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-12 text-center backdrop-blur-xl">
            <Package className="h-12 w-12 text-white/40 mb-4" />
            <h2 className="font-bold text-white mb-2">Connexion requise</h2>
            <p className="text-sm text-white/70 max-w-xs mx-auto mb-6">
              Votre historique de commandes est stocké côté serveur et nécessite
              un compte client connecté.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/login"
                className="rounded-full bg-[#E91E63] px-6 py-3 text-xs font-bold text-white shadow-lg transition hover:bg-[#d81b60]"
              >
                Se connecter
              </Link>
              <Link
                href="/menu"
                className="rounded-full border border-white/20 bg-white/10 px-6 py-3 text-xs font-bold text-white transition hover:bg-white/20"
              >
                Découvrir la carte
              </Link>
            </div>
          </section>
          </DiscoveryReveal>
        )}

        {/* Loading state */}
        {loading && !orders && !error && !notAuthenticated && (
          <div className="flex flex-col items-center justify-center py-20 text-white/60">
            <span className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></span>
            <p className="mt-3 text-sm">Chargement de votre historique…</p>
          </div>
        )}

        {/* Error state */}
        {error && !orders && !notAuthenticated && (
          <DiscoveryReveal>
          <section className="rounded-3xl border border-red-500/30 bg-white/[0.06] p-6 backdrop-blur-xl">
            <h2 className="font-bold text-red-300 text-sm mb-2">Erreur</h2>
            <p className="text-xs text-white/80">{error}</p>
            <button
              onClick={fetchOrders}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-white transition hover:bg-white/20"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Réessayer</span>
            </button>
          </section>
          </DiscoveryReveal>
        )}

        {/* Orders list — real data from server */}
        {orders && orders.length > 0 && !loading && !error && (
          <>
            <DiscoveryReveal><section>
              <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
                Commandes ({orders.length})
              </h2>
              <div className="flex items-baseline gap-2 text-white/70 text-xs">
                <span>Total cumulé :</span>
                <span className="font-bold text-white">{formatXof(totalXof)}</span>
              </div>
            </section></DiscoveryReveal>

            <DiscoveryReveal delay={0.06}><section>
              <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-white/70 uppercase">
                Détail des commandes
              </h2>
              <div className="space-y-3">
                {orders.map((order) => (
                  <div
                    key={order.referenceCode}
                    className="rounded-3xl bg-white/[0.07] p-5 backdrop-blur-xl border border-white/10"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <p className="text-sm font-bold text-white">
                          #{order.referenceCode}
                        </p>
                        <p className="text-[10px] text-white/60">
                          {new Date(order.placedAt).toLocaleString('fr-FR', {
                            timeZone: 'Africa/Porto-Novo',
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusClass(order.orderStatus)}`}
                        >
                          {statusLabel(order.orderStatus)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${paymentClass(order.paymentStatus)}`}
                        >
                          {paymentLabel(order.paymentStatus)}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-1 text-xs text-white/80 mb-3">
                      {order.items.map((item, idx) => (
                        <li key={idx} className="flex justify-between">
                          <span>{item.quantity} × {item.productNameSnapshot}</span>
                          <span className="font-semibold text-white">
                            {formatXof(BigInt(item.lineTotalXof))}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex justify-between border-t border-white/15 pt-2">
                      <span className="text-xs font-bold text-white">Total</span>
                      <span className="font-bold text-white">{formatXof(BigInt(order.totalXof))}</span>
                    </div>

                    <div className="mt-3 flex justify-end">
                      <Link
                        href={`/track?ref=${encodeURIComponent(order.referenceCode)}`}
                        className="text-xs font-semibold text-[#FFE0B8] hover:underline transition"
                      >
                        <ReceiptText className="h-3 w-3 inline mr-1" />
                        Voir le suivi
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section></DiscoveryReveal>
          </>
        )}

        {/* Empty state */}
        {orders && orders.length === 0 && !loading && !error && !notAuthenticated && (
          <DiscoveryReveal>
          <section className="rounded-3xl border border-white/10 bg-white/[0.05] p-12 text-center backdrop-blur-xl">
            <Package className="h-10 w-10 text-white/40 mb-4" />
            <h2 className="font-bold text-white mb-2">Aucune commande enregistrée</h2>
            <p className="text-sm text-white/70 max-w-xs mx-auto mb-6">
              Votre historique est vide. Passez votre première commande pour la
              retrouver ici.
            </p>
            <Link
              href="/menu"
              className="rounded-full bg-[#FFE0B8] px-6 py-3 text-xs font-bold text-[#2E140B]"
            >
              Découvrir la carte
            </Link>
          </section>
          </DiscoveryReveal>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
