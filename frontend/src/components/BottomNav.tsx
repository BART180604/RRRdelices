'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, UtensilsCrossed, ShoppingBag, MapPin, User } from 'lucide-react';
import { useCartStore } from '@/store/cart';

const NAV_ITEMS = [
  { href: '/', label: 'Accueil', icon: Home },
  { href: '/menu', label: 'Menu', icon: UtensilsCrossed },
  { href: '/cart', label: 'Panier', icon: ShoppingBag, isCenter: true },
  { href: '/orders', label: 'Suivi', icon: MapPin },
  { href: '/profile', label: 'Profil', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();
  const count = useCartStore((s) => s.lines.reduce((acc, l) => acc + l.quantity, 0));

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon, isCenter }) => {
          const active = pathname === href || (href !== '/' && pathname.startsWith(href));
          if (isCenter) {
            return (
              <Link
                key={href}
                href={href}
                className="relative -mt-6 flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[#D4145A] text-white shadow-lg shadow-[#D4145A]/35 transition-transform active:scale-95"
                aria-label={label}
              >
                <Icon className="h-5 w-5" />
                {count > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-neutral-900 px-1 text-[10px] font-bold text-white">
                    {count}
                  </span>
                )}
              </Link>
            );
          }
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-medium transition-colors ${
                active ? 'text-[#D4145A]' : 'text-neutral-400 hover:text-neutral-700'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
