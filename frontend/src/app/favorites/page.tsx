'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Heart, ShoppingBag, Trash2, UtensilsCrossed } from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { DishReviewsDrawer } from '@/components/DishReviewsDrawer';
import { formatXof } from '@/data/menu';
import { toMenuItem, useCatalogProducts } from '@/lib/catalog';
import { useFavoritesStore } from '@/store/favorites';
import { useCartStore } from '@/store/cart';
import { useToastStore } from '@/store/toast';
import { DiscoveryReveal } from '@/components/ProInteractions';

export default function FavoritesPage() {
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const addLine = useCartStore((s) => s.addLine);
  const pushToast = useToastStore((s) => s.push);

  const productsQuery = useCatalogProducts();

  const favoriteItems = useMemo(() => {
    const allItems = (productsQuery.data ?? []).map(toMenuItem);
    return allItems.filter((item) => favoriteIds.includes(item.id));
  }, [productsQuery.data, favoriteIds]);

  function handleQuickAdd(item: ReturnType<typeof toMenuItem>) {
    addLine({
      itemId: item.id,
      slug: item.slug,
      name: item.name,
      symbol: item.symbol,
      themeBg: item.theme.bg,
      optionIds: [],
      selectedOptions: [],
      unitPriceXof: item.basePriceXof,
      quantity: 1,
    });
    pushToast({
      tone: 'success',
      title: 'Ajouté au panier',
      description: `1 × ${item.name} (${formatXof(item.basePriceXof)})`,
    });
  }

  return (
    <div
      className="min-h-screen pb-28 text-white lg:pb-12"
      style={{
        background:
          'radial-gradient(circle at 25% 15%, #3A1A26 0%, #1C1014 55%, #120A0C 100%)',
      }}
    >
      <header className="sticky top-0 z-30 bg-black/25 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour au profil"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
                Sélection personnelle
              </p>
              <h1 className="font-serif text-lg font-semibold leading-tight sm:text-xl">
                Mes favoris
              </h1>
            </div>
          </div>

          <Link
            href="/menu"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            <span>La carte</span>
          </Link>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-[1440px] px-5 pt-8 lg:px-8">
        {productsQuery.isPending ? (
          <div className="flex flex-col items-center justify-center py-28 text-white/60">
            <span className="h-8 w-8 animate-spin rounded-full border-b-2 border-[#FFE0B8]" />
            <p className="mt-3 text-sm">Chargement de vos favoris…</p>
          </div>
        ) : favoriteItems.length === 0 ? (
          <DiscoveryReveal>
            <section className="mx-auto mt-10 max-w-lg rounded-[2rem] bg-white/[0.05] p-12 text-center backdrop-blur-xl">
              <Heart className="mx-auto mb-4 h-11 w-11 text-[#E91E63]/70" />
              <h2 className="font-serif text-2xl font-semibold text-white">
                Aucun favori pour l’instant
              </h2>
              <p className="mx-auto mt-2 max-w-xs text-sm text-white/70">
                Touchez le cœur sur vos plats et boissons préférés dans la carte pour les retrouver ici en un clic.
              </p>
              <Link
                href="/menu"
                className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#FFE0B8] px-6 py-3 text-xs font-extrabold text-[#2E140B] transition hover:bg-white"
              >
                <UtensilsCrossed className="h-3.5 w-3.5" />
                <span>Découvrir la carte</span>
              </Link>
            </section>
          </DiscoveryReveal>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence initial={false}>
              {favoriteItems.map((item) => (
                <motion.article
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.25 }}
                  className="group relative flex flex-col overflow-hidden rounded-[2rem] bg-white/[0.06] backdrop-blur-xl transition hover:bg-white/[0.09]"
                >
                  {/* Visual header */}
                  <Link
                    href={`/menu/${encodeURIComponent(item.slug)}`}
                    className="relative flex h-48 items-center justify-center overflow-hidden bg-black/30"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-25 blur-2xl"
                      style={{ backgroundColor: item.theme.accent }}
                    />
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <span className="font-serif text-6xl text-white/75">{item.symbol}</span>
                    )}
                  </Link>

                  {/* Remove favorite button */}
                  <button
                    type="button"
                    onClick={() => {
                      toggleFavorite(item.id);
                      pushToast({
                        tone: 'info',
                        title: 'Retiré des favoris',
                        description: `${item.name} a été retiré de votre sélection.`,
                      });
                    }}
                    aria-label={`Retirer ${item.name} des favoris`}
                    className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-[#E91E63] backdrop-blur-md transition hover:bg-black/75"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  {/* Content */}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold tracking-[0.16em] text-[#FFE0B8]/75 uppercase">
                          {item.category}
                        </p>
                        <Link
                          href={`/menu/${encodeURIComponent(item.slug)}`}
                          className="mt-0.5 block font-serif text-lg font-semibold text-white hover:underline"
                        >
                          {item.name}
                        </Link>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold text-[#FFE0B8]">
                        {formatXof(item.basePriceXof)}
                      </span>
                    </div>

                    {item.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/65">
                        {item.description}
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                      <DishReviewsDrawer
                        itemId={item.id}
                        itemName={item.name}
                        theme={item.theme}
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(item)}
                        disabled={!item.available}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE0B8] px-4 py-2 text-xs font-extrabold text-[#2E140B] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>{item.available ? 'Ajouter' : 'Indisponible'}</span>
                      </button>
                    </div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
