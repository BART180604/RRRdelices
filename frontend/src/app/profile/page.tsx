'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  MapPin,
  CreditCard,
  ShoppingBag,
  Gift,
  HelpCircle,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';

const ACCOUNT_LINKS = [
  { label: 'Gérer mes adresses', icon: MapPin, href: '/profile' },
  { label: 'Moyens de paiement', icon: CreditCard, href: '/profile' },
  { label: 'Mes commandes', icon: ShoppingBag, href: '/orders' },
  { label: 'Offres & Fidélité', icon: Gift, href: '/profile' },
  { label: 'Centre d’aide', icon: HelpCircle, href: '/profile' },
];

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] pb-28 text-neutral-900">
      <header className="sticky top-0 z-20 border-b border-neutral-100 bg-white/95 px-4 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 hover:bg-neutral-50"
            aria-label="Retour à l'accueil"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-base font-bold">Profil</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-6 px-4 pt-6">
        {/* Profile Header matching me.jpeg */}
        <section className="flex items-center gap-4 rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-rose-50 text-xl font-black text-[#D4145A]">
            3R
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-neutral-900">
              Client invité
            </h2>
            <p className="text-xs text-neutral-500">
              Connectez-vous pour accéder à vos avantages fidélité.
            </p>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[10px] font-semibold text-[#E91E63]">
              <Lock className="h-3 w-3" />
              Connexion par code OTP disponible (démo)
            </span>
          </div>
        </section>

        {/* My Account List */}
        <section>
          <h2 className="mb-3 px-1 text-sm font-bold text-neutral-900">
            Mon compte
          </h2>
          <div className="divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-neutral-100 bg-white shadow-sm">
            {ACCOUNT_LINKS.map(({ label, icon: Icon, href }) => (
              <Link
                key={label}
                href={href}
                className="flex items-center justify-between px-4 py-3.5 transition hover:bg-neutral-50"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 text-[#D4145A]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-semibold text-neutral-800">
                    {label}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 text-neutral-400" />
              </Link>
            ))}
          </div>
        </section>

        {/* Actions vers connexion / inscription */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/login"
            className="flex-1 rounded-full bg-[#E91E63] py-3.5 text-center text-xs font-bold text-white shadow-lg shadow-[#E91E63]/25 transition hover:bg-[#d81b60]"
          >
            Se connecter
          </Link>
          <Link
            href="/register"
            className="flex-1 rounded-full border border-neutral-200 bg-white py-3.5 text-center text-xs font-bold text-neutral-800 transition hover:bg-neutral-50"
          >
            Créer un compte
          </Link>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
