'use client';

import Link from 'next/link';
import { ArrowLeft, MapPin, Package, ChevronRight } from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { useCartStore } from '@/store/cart';
import { formatXof } from '@/data/menu';

/**
 * Page Historique des commandes inspirée de references/orderhistory.png,
 * alignée sur la direction sombre glassmorphique de Triple R Délices.
 * Aucune fausse commande passée n'est inventée.
 */
export default function OrdersHistoryPage() {
  const lastOrderLines = useCartStore((s) => s.lastOrderLines);
  const totalXof = lastOrderLines.reduce(
    (acc, l) => acc + l.unitPriceXof * BigInt(l.quantity),
    0n,
  );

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
            <h1 className="font-serif text-lg font-semibold">Mes commandes</h1>
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-3xl space-y-6 px-5 pt-6">
        <section>
          <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
            Commande active
          </h2>
          <Link
            href="/track"
            className="flex items-center justify-between gap-4 rounded-3xl bg-white/[0.07] p-5 backdrop-blur-xl transition hover:bg-white/[0.11]"
          >
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFE0B8] text-[#2E140B]">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-white">Suivi en cours</p>
                <p className="mt-0.5 text-xs text-white/75">
                  Voir l’avancement et les coordonnées du livreur
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 text-white/60" />
          </Link>
        </section>

        <section>
          <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-white/70 uppercase">
            Historique
          </h2>

          {lastOrderLines.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl bg-white/[0.05] px-6 py-12 text-center backdrop-blur-xl">
              <Package className="h-10 w-10 text-white/40" />
              <p className="text-sm font-semibold text-white">
                Aucune commande enregistrée sur cet appareil
              </p>
              <p className="max-w-xs text-xs text-white/70">
                L’historique complet sera synchronisé avec votre compte dès le branchement backend (LOT 4).
              </p>
              <Link
                href="/menu"
                className="mt-2 rounded-full bg-[#FFE0B8] px-6 py-2.5 text-xs font-bold text-[#2E140B]"
              >
                Découvrir la carte
              </Link>
            </div>
          ) : (
            <div className="rounded-3xl bg-white/[0.07] p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-white">Dernière commande (locale)</p>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#FFE0B8]">
                  {formatXof(totalXof)}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-white/80">
                {lastOrderLines.map((l) => (
                  <li key={l.key}>
                    {l.quantity} × {l.name}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex justify-end">
                <Link
                  href="/track"
                  className="text-xs font-semibold text-[#FFE0B8] hover:underline"
                >
                  Ouvrir le suivi
                </Link>
              </div>
            </div>
          )}
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
