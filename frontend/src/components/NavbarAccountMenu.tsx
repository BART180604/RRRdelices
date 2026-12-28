'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Loader2, LogOut, Package, UserRound } from 'lucide-react';
import { logoutCustomer, useCustomerProfile } from '@/lib/customer-session';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  return parts
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toLocaleUpperCase('fr-FR');
}

export function NavbarAccountMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const profileQuery = useCustomerProfile();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const profile = profileQuery.data;

  useEffect(() => {
    if (!open) return;
    function onClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  async function handleLogout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logoutCustomer();
      queryClient.setQueryData(['customer', 'profile'], null);
      setOpen(false);
      router.push('/');
    } catch (error) {
      queryClient.setQueryData(['customer', 'profile'], null);
      setLogoutError(
        error instanceof Error
          ? error.message
          : 'La déconnexion n’a pas abouti.',
      );
    } finally {
      setLoggingOut(false);
    }
  }

  if (profileQuery.isPending) {
    return (
      <span
        role="status"
        aria-label="Chargement du compte"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10"
      >
        <Loader2 className="h-4 w-4 animate-spin text-white/70" />
      </span>
    );
  }

  // Disconnected state
  if (!profile || profileQuery.isError) {
    return (
      <div className="relative">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20"
        >
          <UserRound className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Connexion</span>
        </Link>
        {logoutError && (
          <p
            role="alert"
            className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-red-200/20 bg-[#2A1118]/95 px-3 py-2 text-[10px] leading-relaxed text-red-100 shadow-xl"
          >
            {logoutError}
          </p>
        )}
      </div>
    );
  }

  // Connected state — circular avatar with dropdown
  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Menu du compte ${profile.fullName}`}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#FFE0B8] to-[#D4A373] text-xs font-extrabold text-[#2E140B] ring-2 ring-white/25 transition hover:scale-105 hover:ring-[#FFE0B8]/70 active:scale-95"
      >
        {getInitials(profile.fullName)}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            role="menu"
            className="absolute right-0 mt-2.5 w-56 overflow-hidden rounded-2xl border border-white/15 bg-[#1C1014]/95 p-2 text-white shadow-2xl shadow-black/50 backdrop-blur-xl"
          >
            <div className="border-b border-white/10 px-3 py-2.5">
              <p className="truncate text-xs font-bold text-white">
                {profile.fullName}
              </p>
              <p className="truncate text-[10px] text-white/55">
                {profile.email}
              </p>
            </div>

            <div className="py-1">
              <Link
                href="/profile"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                <UserRound className="h-3.5 w-3.5 text-[#FFE0B8]" />
                <span>Mon profil</span>
              </Link>
              <Link
                href="/orders"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                <Package className="h-3.5 w-3.5 text-[#FFE0B8]" />
                <span>Mes commandes</span>
              </Link>
              <Link
                href="/favorites"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-white/85 transition hover:bg-white/10 hover:text-white"
              >
                <Heart className="h-3.5 w-3.5 text-[#E91E63]" />
                <span>Mes favoris</span>
              </Link>
            </div>

            <div className="border-t border-white/10 pt-1">
              {logoutError && (
                <p
                  role="alert"
                  className="mx-2 mb-1 rounded-lg bg-red-500/10 px-2.5 py-2 text-[10px] leading-relaxed text-red-100"
                >
                  {logoutError}
                </p>
              )}
              <button
                type="button"
                role="menuitem"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-200 transition hover:bg-red-500/15 disabled:opacity-50"
              >
                {loggingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                <span>Se déconnecter</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
