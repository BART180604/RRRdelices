'use client';

import Link from 'next/link';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { useCartStore } from '@/store/cart';
import { SemiCircularMenuCarousel } from '@/components/SemiCircularMenuCarousel';
import { BottomNav } from '@/components/BottomNav';
import { ExpandingSearchBar } from '@/components/ProInteractions';

export default function MenuPage() {
  const cartCount = useCartStore((s) => s.lines.reduce((acc, l) => acc + l.quantity, 0));

  return (
    <div className="relative min-h-screen bg-neutral-950 text-white">
      {/* Floating glass header matching the immersive carousel background */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-black/30 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-10">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour à l'accueil"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/" className="text-xs font-bold tracking-widest uppercase">
              Triple R Délices
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <ExpandingSearchBar dark />
            <Link
              href="/cart"
              data-cart-target="true"
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-neutral-950 shadow-md transition hover:scale-[1.03] active:scale-95"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panier</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C2185B] px-1 text-[10px] text-white">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <main id="contenu-principal">
        <SemiCircularMenuCarousel mode="menu-page" />
      </main>

      <BottomNav />
    </div>
  );
}
