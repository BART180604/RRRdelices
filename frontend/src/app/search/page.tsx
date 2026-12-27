'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Search, SlidersHorizontal, Clock } from 'lucide-react';
import { MENU_ITEMS, formatXof } from '@/data/menu';
import { DrinkVisual } from '@/components/DrinkVisual';
import { BottomNav } from '@/components/BottomNav';

const HISTORY_TAGS = [
  'Smoothie',
  'Mangue',
  'Matcha',
  'Chocolat',
  'Bissap',
  'Poulet',
  'Myrtille',
];

export default function SearchPage() {
  const [query, setQuery] = useState('');

  const results = MENU_ITEMS.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.ingredients.some((ing) => ing.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-white pb-28 text-neutral-900">
      <header className="sticky top-0 z-20 border-b border-neutral-100 bg-white/95 px-4 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Link
            href="/menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 hover:bg-neutral-50"
            aria-label="Retour au menu"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-base font-bold">Recherche</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 pt-5">
        {/* Search Input */}
        <div className="flex items-center gap-2 rounded-full bg-neutral-100 px-4 py-3">
          <Search className="h-4 w-4 text-neutral-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un plat, une boisson..."
            className="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
          />
          <SlidersHorizontal className="h-4 w-4 text-neutral-400" />
        </div>

        {/* History Chips */}
        <section>
          <h2 className="mb-3 text-sm font-bold">Recherches récentes</h2>
          <div className="flex flex-wrap gap-2">
            {HISTORY_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setQuery(tag)}
                className="rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:border-[#D4145A] hover:text-[#D4145A]"
              >
                {tag}
              </button>
            ))}
          </div>
        </section>

        {/* Recommended / Results */}
        <section>
          <h2 className="mb-3 text-sm font-bold">
            {query.trim() ? `Résultats (${results.length})` : 'Recommandés'}
          </h2>

          {results.length === 0 ? (
            <p className="rounded-2xl bg-neutral-50 p-6 text-center text-sm text-neutral-500">
              Aucun article ne correspond à « {query} ».
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {results.map((item) => (
                <Link
                  key={item.id}
                  href={`/menu/${item.slug}`}
                  className="flex items-center gap-3.5 py-3.5 transition hover:bg-neutral-50 rounded-2xl px-2 -mx-2"
                >
                  <DrinkVisual item={item} size="thumb" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-bold text-neutral-900">
                      {item.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-neutral-400">
                      <span>{item.category}</span>
                      <span>·</span>
                      <Clock className="h-3 w-3" />
                      <span>{item.prepTimeMin} min</span>
                    </p>
                    <p className="mt-1 text-xs font-extrabold text-[#D4145A]">
                      {formatXof(item.basePriceXof)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
