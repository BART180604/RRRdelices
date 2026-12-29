'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { useCartStore } from '@/store/cart';
import { useShowcaseStore } from '@/store/showcase';
import { TypographicHero } from '@/components/TypographicHero';
import { SemiCircularMenuCarousel } from '@/components/SemiCircularMenuCarousel';
import {
  StoryAndPillars,
  FaqSection,
  OrderSection,
  ContactAndLocationSection,
  SiteFooter,
} from '@/components/LandingSections';
import { BottomNav } from '@/components/BottomNav';
import { NavbarAccountMenu } from '@/components/NavbarAccountMenu';
import {
  DiscoveryReveal,
  ExpandingSearchBar,
} from '@/components/ProInteractions';

export default function LandingPage() {
  const cartCount = useCartStore((s) => s.lines.reduce((acc, l) => acc + l.quantity, 0));
  const theme = useShowcaseStore((s) => s.activeTheme);

  return (
    <div
      className="min-h-screen text-white transition-colors duration-1000 ease-out"
      style={{
        background: `radial-gradient(circle at 50% 25%, ${theme.bgLight} 0%, ${theme.bg} 46%, ${theme.bgDark} 100%)`,
      }}
    >
      {/* Seamless glass header that breathes with the active dish theme */}
      <header className="sticky top-0 z-40 bg-black/15 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 md:px-10">
          <Link href="/" className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-extrabold shadow-lg transition-colors duration-700"
              style={{ backgroundColor: theme.accent, color: theme.accentText }}
            >
              3R
            </span>
            <span className="font-serif text-lg font-semibold tracking-wider text-white">
              Triple R Délices
            </span>
          </Link>

          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-8 text-xs font-medium tracking-[0.14em] text-white/90 uppercase lg:flex"
          >
            <a href="#notre-carte" className="transition-opacity hover:opacity-75">
              Notre carte
            </a>
            <a href="#rrr" className="transition-opacity hover:opacity-75">
              RRR
            </a>
            <a href="#faq" className="transition-opacity hover:opacity-75">
              Infos
            </a>
            <a href="#contact" className="transition-opacity hover:opacity-75">
              Contact
            </a>
            <Link href="/orders" className="transition-opacity hover:opacity-75">
              Suivi
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <ExpandingSearchBar dark />
            <Link
              href="/cart"
              data-cart-target="true"
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold shadow-lg transition-all duration-700 hover:scale-[1.03] active:scale-95"
              style={{ backgroundColor: theme.accent, color: theme.accentText }}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panier</span>
              <span
                className="flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px]"
                style={{ backgroundColor: theme.accentText, color: theme.accent }}
              >
                {cartCount}
              </span>
            </Link>
            <NavbarAccountMenu />
          </div>
        </div>
      </header>

      <main id="contenu-principal">
        {/* Strongly typographic kinetic Hero */}
        <TypographicHero />

        {/* NOTRE CARTE — Dynamic theme engine + 4s auto-advance */}
        <DiscoveryReveal amount={0.04}>
          <SemiCircularMenuCarousel />
        </DiscoveryReveal>

        {/* Seamless transparent sections following the active dish color */}
        <DiscoveryReveal amount={0.04}>
          <StoryAndPillars />
        </DiscoveryReveal>

        <DiscoveryReveal amount={0.04}>
          <FaqSection />
        </DiscoveryReveal>

        <DiscoveryReveal amount={0.04}>
          <ContactAndLocationSection />
        </DiscoveryReveal>

        <DiscoveryReveal amount={0.04}>
          <OrderSection />
        </DiscoveryReveal>
      </main>

      <SiteFooter />

      <BottomNav />
    </div>
  );
}
