'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Loader2, LogOut, LockKeyhole, Package, UserRound } from 'lucide-react';
import { BottomNav } from '@/components/BottomNav';
import { ProfileLoyaltySection } from '@/components/ProfileLoyaltySection';
import { DiscoveryReveal } from '@/components/ProInteractions';
import { useCustomerProfile, logoutCustomer } from '@/lib/customer-session';

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.slice(0, 1))
    .join('')
    .toLocaleUpperCase('fr-FR');
}

export default function ProfilePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const profileQuery = useCustomerProfile();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logoutCustomer();
      queryClient.setQueryData(['customer', 'profile'], null);
      router.replace('/profile');
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'La déconnexion n’a pas abouti.');
    } finally {
      setLoggingOut(false);
    }
  }

  const profile = profileQuery.data;

  return (
    <div className="min-h-screen pb-28 text-white" style={{ background: 'radial-gradient(circle at 50% 12%, #43202C 0%, #1C1014 54%, #120A0C 100%)' }}>
      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/25 px-4 py-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 transition hover:bg-white/10"
            aria-label="Retour à l’accueil"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">Espace personnel</p>
            <h1 className="font-serif text-lg font-semibold">Mon compte</h1>
          </div>
        </div>
      </header>

      <main id="contenu-principal" className="mx-auto max-w-3xl space-y-5 px-5 pt-7">
        {profileQuery.isPending ? (
          <section role="status" className="animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.05] p-10">
            <div className="h-12 w-12 rounded-full bg-white/10" />
            <div className="mt-4 h-5 w-48 rounded-full bg-white/10" />
            <div className="mt-3 h-4 w-64 max-w-full rounded-full bg-white/10" />
          </section>
        ) : profileQuery.isError ? (
          <section role="alert" className="rounded-[2rem] border border-red-200/20 bg-red-950/25 p-7">
            <h2 className="font-serif text-2xl">Profil indisponible</h2>
            <p className="mt-2 text-sm text-white/65">Impossible de vérifier la session auprès du serveur.</p>
            <button type="button" onClick={() => void profileQuery.refetch()} className="mt-5 rounded-full border border-white/20 px-5 py-2.5 text-xs font-bold hover:bg-white/10">
              Réessayer
            </button>
          </section>
        ) : profile ? (
          <>
            <DiscoveryReveal>
              <section className="flex flex-col gap-5 rounded-[2rem] border border-white/15 bg-white/[0.06] p-6 shadow-2xl backdrop-blur-xl sm:flex-row sm:items-center">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#FFE0B8] font-serif text-2xl font-bold text-[#2E140B]">
                  {initials(profile.fullName)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">Compte client</p>
                  <h2 className="mt-1 truncate font-serif text-2xl font-semibold">{profile.fullName}</h2>
                  <p className="mt-1 truncate text-sm text-white/65">{profile.email}</p>
                  {profile.emailVerifiedAt && (
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200/20 bg-emerald-200/10 px-3 py-1 text-[10px] font-semibold text-emerald-100">
                      <Check className="h-3 w-3" /> E-mail vérifié
                    </span>
                  )}
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/55">
                  <UserRound className="h-4 w-4" />
                </span>
              </section>
            </DiscoveryReveal>

            <DiscoveryReveal delay={0.06}>
              <section className="rounded-[2rem] border border-white/10 bg-black/15 p-5 backdrop-blur-xl sm:p-6">
                <h3 className="text-xs font-bold tracking-[0.16em] text-white/60 uppercase">Informations de compte</h3>
                <dl className="mt-4 divide-y divide-white/10">
                  <div className="flex justify-between gap-4 py-3 text-sm">
                    <dt className="text-white/55">Nom</dt>
                    <dd className="text-right font-semibold">{profile.fullName}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-3 text-sm">
                    <dt className="text-white/55">E-mail</dt>
                    <dd className="break-all text-right font-semibold">{profile.email}</dd>
                  </div>
                  {profile.phone && (
                    <div className="flex justify-between gap-4 py-3 text-sm">
                      <dt className="text-white/55">Téléphone</dt>
                      <dd className="text-right font-semibold">{profile.phone}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-3 text-[10px] leading-relaxed text-white/40">
                  Les coordonnées affichées proviennent du profil enregistré sur le serveur.
                </p>
              </section>
            </DiscoveryReveal>

            <DiscoveryReveal delay={0.1}>
              <Link href="/orders" className="group flex items-center gap-4 rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5 transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.07]">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE0B8]/10 text-[#FFE0B8]">
                  <Package className="h-5 w-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-sm font-bold">Mes commandes</span>
                  <span className="mt-1 block text-xs text-white/55">Consulter l’historique récupéré côté serveur.</span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-white/45 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </DiscoveryReveal>

            <DiscoveryReveal delay={0.08}>
              <ProfileLoyaltySection />
            </DiscoveryReveal>

            <div className="space-y-3">
              {logoutError && <p role="alert" className="rounded-xl border border-red-200/20 bg-red-950/25 p-3 text-xs text-red-100">{logoutError}</p>}
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 px-5 py-3.5 text-xs font-bold text-white/75 transition hover:border-white/30 hover:bg-white/[0.06] disabled:opacity-50"
              >
                {loggingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                Se déconnecter
              </button>
            </div>
          </>
        ) : (
          <DiscoveryReveal>
            <section className="rounded-[2rem] border border-white/12 bg-white/[0.05] p-9 text-center shadow-xl backdrop-blur-xl sm:p-12">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFE0B8]/10 text-[#FFE0B8]">
                <LockKeyhole className="h-6 w-6" />
              </span>
              <p className="mt-5 text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">Espace sécurisé</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold">Bienvenue chez Triple R</h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/65">
                Connectez-vous pour retrouver les commandes associées à votre compte.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/login" className="rounded-full bg-[#FFE0B8] px-6 py-3 text-xs font-extrabold text-[#2E140B]">
                  Se connecter
                </Link>
                <Link href="/register" className="rounded-full border border-white/20 px-6 py-3 text-xs font-bold hover:bg-white/10">
                  Créer un compte
                </Link>
              </div>
            </section>
          </DiscoveryReveal>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
