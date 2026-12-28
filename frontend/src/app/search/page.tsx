'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { formatXof } from '@/data/menu';
import { DrinkVisual } from '@/components/DrinkVisual';
import { BottomNav } from '@/components/BottomNav';
import { DiscoveryReveal } from '@/components/ProInteractions';
import { toMenuItem, useCatalogProducts } from '@/lib/catalog';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const productsQuery = useCatalogProducts();
  const products = useMemo(
    () => (productsQuery.data ?? []).map(toMenuItem),
    [productsQuery.data],
  );
  const search = query.trim().toLocaleLowerCase('fr-FR');
  const results = products.filter(
    (item) =>
      !search ||
      item.name.toLocaleLowerCase('fr-FR').includes(search) ||
      item.category.toLocaleLowerCase('fr-FR').includes(search) ||
      (item.description ?? '').toLocaleLowerCase('fr-FR').includes(search),
  );

  return (
    <div className="min-h-screen pb-28 text-white" style={{ background: 'radial-gradient(circle at 50% 12%, #43202C 0%, #1C1014 54%, #120A0C 100%)' }}>
      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/25 px-4 py-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Link
            href="/menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10"
            aria-label="Retour au menu"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-[#FFE0B8] uppercase">La carte</p>
            <h1 className="font-serif text-lg font-semibold">Trouver une envie</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 pt-5">
        <DiscoveryReveal>
          <label className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.07] px-4 py-3.5 shadow-xl backdrop-blur-xl focus-within:border-[#FFE0B8]/50">
          <Search className="h-4 w-4 text-[#FFE0B8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un plat, une boisson..."
            aria-label="Rechercher dans le catalogue"
            className="w-full bg-transparent text-sm text-white placeholder:text-white/45 focus:outline-none"
          />
          <SlidersHorizontal className="h-4 w-4 text-white/40" />
          </label>
        </DiscoveryReveal>

        <DiscoveryReveal delay={0.08}>
          <section>
          <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-[#FFE0B8] uppercase">
            {query.trim() ? `Résultats · ${results.length}` : 'Explorer le menu'}
          </h2>

          {productsQuery.isPending ? (
            <div className="space-y-3" role="status" aria-label="Chargement du catalogue">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/5" />
              ))}
            </div>
          ) : productsQuery.isError ? (
            <div className="rounded-2xl border border-red-300/20 bg-red-950/30 p-6 text-center">
              <p className="text-sm text-white/80">Le catalogue ne peut pas être chargé pour le moment.</p>
              <button
                type="button"
                onClick={() => void productsQuery.refetch()}
                className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs font-bold hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Réessayer
              </button>
            </div>
          ) : results.length === 0 ? (
            <p className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-center text-sm text-white/65">
              {products.length === 0
                ? 'La carte sera bientôt disponible.'
                : `Aucun article ne correspond à « ${query} ».`}
            </p>
          ) : (
            <div className="space-y-2">
              {results.map((item) => (
                <Link
                  key={item.id}
                  href={`/menu/${item.slug}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-white/10 bg-white/[0.045] p-3 transition duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.08]"
                >
                  <DrinkVisual item={item} size="thumb" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-bold text-white">
                      {item.name}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-white/55">
                      <span>{item.category}</span>
                    </p>
                    <p className="mt-1.5 text-xs font-extrabold text-[#FFE0B8]">
                      {formatXof(item.basePriceXof)}
                    </p>
                  </div>
                  {!item.available && (
                    <span className="rounded-full border border-amber-200/20 bg-amber-200/10 px-2 py-1 text-[9px] font-bold text-amber-100">
                      Indisponible
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
          </section>
        </DiscoveryReveal>
      </main>

      <BottomNav />
    </div>
  );
}
