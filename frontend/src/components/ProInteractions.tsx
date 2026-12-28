'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Moon, Sun, Search, X } from 'lucide-react';
import { useThemeStore } from '@/store/theme';

/**
 * Révélation progressive ("effet de découverte") au défilement.
 */
export function DiscoveryReveal({
  children,
  className = '',
  style,
  delay = 0,
  variant = 'up',
  as = 'div',
  amount = 0.18,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  delay?: number;
  variant?: 'up' | 'left' | 'right' | 'image';
  as?: 'div' | 'article' | 'aside';
  amount?: number;
}) {
  const prefersReducedMotion = useReducedMotion();
  const initial =
    variant === 'image'
      ? {
          opacity: 0,
          scale: 0.94,
          clipPath: 'inset(8% 8% 8% 8% round 28px)',
        }
      : {
          opacity: 0,
          x: variant === 'left' ? -28 : variant === 'right' ? 28 : 0,
          y: variant === 'up' ? 26 : 0,
        };
  const revealed =
    variant === 'image'
      ? {
          opacity: 1,
          scale: 1,
          clipPath: 'inset(0% 0% 0% 0% round 28px)',
        }
      : { opacity: 1, x: 0, y: 0 };
  const MotionElement = as === 'article' ? motion.article : as === 'aside' ? motion.aside : motion.div;

  return (
    <MotionElement
      initial={prefersReducedMotion ? revealed : initial}
      whileInView={revealed}
      viewport={{ once: true, amount, margin: '0px 0px -6% 0px' }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : {
              duration: variant === 'image' ? 0.9 : 0.72,
              delay,
              ease: [0.22, 1, 0.36, 1],
            }
      }
      className={className}
      style={style}
    >
      {children}
    </MotionElement>
  );
}

/**
 * Bouton magnétique ("bouton qui suit" légèrement le curseur).
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.22,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const y = (e.clientY - (rect.top + rect.height / 2)) * strength;
    setOffset({ x, y });
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      animate={{ x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 280, damping: 18 }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Bouton "Maintenir pour confirmer" (Hold to Confirm) pour actions sensibles :
 * vider le panier, supprimer ses données locales, etc.
 */
export function HoldToConfirmButton({
  label,
  holdingLabel = 'Maintenez...',
  onConfirm,
  durationMs = 1300,
  className = '',
}: {
  label: string;
  holdingLabel?: string;
  onConfirm: () => void;
  durationMs?: number;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);

  function startHold() {
    if (holding) return;
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, durationMs);
  }

  function cancelHold() {
    setHolding(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  return (
    <button
      type="button"
      onMouseDown={startHold}
      onMouseUp={cancelHold}
      onMouseLeave={cancelHold}
      onTouchStart={startHold}
      onTouchEnd={cancelHold}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={cancelHold}
      className={`relative overflow-hidden rounded-full border px-5 py-2.5 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B] select-none ${className}`}
    >
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ scaleX: holding ? 1 : 0 }}
        transition={{ duration: holding ? durationMs / 1000 : 0.2, ease: 'linear' }}
        style={{ transformOrigin: 'left' }}
        className="absolute inset-0 bg-red-600/20"
      />
      <span className="relative z-10">{holding ? holdingLabel : label}</span>
    </button>
  );
}

/**
 * Barre de recherche extensible discrète pour l'en-tête.
 */
export function ExpandingSearchBar({ dark = true }: { dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
    setOpen(false);
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex items-center">
      <AnimatePresence initial={false}>
        {open && (
          <motion.input
            ref={inputRef}
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 170, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher..."
            aria-label="Rechercher un plat ou une boisson"
            className={`mr-1.5 rounded-full border px-3 py-1.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2185B] ${
              dark
                ? 'border-white/25 bg-white/10 text-white placeholder:text-white/60'
                : 'border-neutral-300 bg-neutral-100 text-neutral-900 placeholder:text-neutral-500'
            }`}
          />
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => {
            const next = !v;
            if (next) window.setTimeout(() => inputRef.current?.focus(), 60);
            return next;
          });
        }}
        aria-label={open ? 'Fermer la recherche' : 'Ouvrir la recherche'}
        className={`flex h-9 w-9 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B] ${
          dark
            ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
            : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
        }`}
      >
        {open ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
      </button>
    </form>
  );
}

/**
 * Bouton de thème avec transition "Dark mode wipe" circulaire.
 */
export function ThemeWipeToggle({ dark = true }: { dark?: boolean }) {
  const mode = useThemeStore((s) => s.mode);
  const toggleWithWipe = useThemeStore((s) => s.toggleWithWipe);

  return (
    <button
      type="button"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((rect.left + rect.width / 2) / window.innerWidth) * 100;
        const y = ((rect.top + rect.height / 2) / window.innerHeight) * 100;
        toggleWithWipe(x, y);
      }}
      aria-label={mode === 'dark' ? 'Activer le thème clair' : 'Activer le thème sombre'}
      className={`flex h-9 w-9 items-center justify-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B] ${
        dark
          ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
          : 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100'
      }`}
    >
      {mode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

/**
 * Calque global de transition circulaire pour le Dark Mode Wipe.
 */
export function ThemeWipeOverlay() {
  const wiping = useThemeStore((s) => s.wiping);
  const mode = useThemeStore((s) => s.mode);
  const origin = useThemeStore((s) => s.origin);

  return (
    <AnimatePresence>
      {wiping && (
        <motion.div
          aria-hidden="true"
          initial={{
            clipPath: `circle(0% at ${origin.x}% ${origin.y}%)`,
            opacity: 0.9,
          }}
          animate={{
            clipPath: `circle(150% at ${origin.x}% ${origin.y}%)`,
            opacity: 0,
          }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className={`pointer-events-none fixed inset-0 z-[90] ${
            mode === 'dark' ? 'bg-[#FAF7F2]' : 'bg-neutral-950'
          }`}
        />
      )}
    </AnimatePresence>
  );
}

/**
 * Skeleton réutilisable pour les états de chargement de cartes catalogue.
 */
export function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse space-y-3 rounded-3xl border border-neutral-200 bg-white p-3"
    >
      <div className="h-44 w-full rounded-2xl bg-neutral-200" />
      <div className="h-4 w-2/3 rounded-full bg-neutral-200" />
      <div className="h-3 w-full rounded-full bg-neutral-100" />
      <div className="flex items-center justify-between pt-2">
        <div className="h-4 w-20 rounded-full bg-neutral-200" />
        <div className="h-9 w-9 rounded-full bg-neutral-200" />
      </div>
    </div>
  );
}

/**
 * Animation d'envol au panier (particule volante du bouton vers l'icône panier).
 */
export function triggerFlyToCart(sourceEl: HTMLElement | null) {
  if (typeof window === 'undefined' || !sourceEl) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const target = document.querySelector('[data-cart-target="true"]') as HTMLElement | null;
  if (!target) return;

  const src = sourceEl.getBoundingClientRect();
  const dst = target.getBoundingClientRect();

  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  dot.style.position = 'fixed';
  dot.style.left = `${src.left + src.width / 2 - 8}px`;
  dot.style.top = `${src.top + src.height / 2 - 8}px`;
  dot.style.width = '16px';
  dot.style.height = '16px';
  dot.style.borderRadius = '9999px';
  dot.style.background = '#C2185B';
  dot.style.boxShadow = '0 0 18px rgba(194, 24, 91, 0.55)';
  dot.style.zIndex = '95';
  dot.style.pointerEvents = 'none';
  document.body.appendChild(dot);

  const dx = dst.left + dst.width / 2 - (src.left + src.width / 2);
  const dy = dst.top + dst.height / 2 - (src.top + src.height / 2);

  dot.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 65}px) scale(1.15)`, opacity: 0.95 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.35)`, opacity: 0.2 },
    ],
    { duration: 640, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  ).onfinish = () => {
    dot.remove();
    target.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }],
      { duration: 260, easing: 'ease-out' },
    );
  };
}

/**
 * Animation d'envol à la corbeille lors de la suppression d'un article.
 */
export function triggerFlyToTrash(sourceEl: HTMLElement | null, onDone?: () => void) {
  if (typeof window === 'undefined' || !sourceEl) {
    onDone?.();
    return;
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    onDone?.();
    return;
  }

  const target = document.querySelector('[data-trash-target="true"]') as HTMLElement | null;
  if (!target) {
    onDone?.();
    return;
  }

  const src = sourceEl.getBoundingClientRect();
  const dst = target.getBoundingClientRect();

  const orb = document.createElement('span');
  orb.setAttribute('aria-hidden', 'true');
  orb.style.position = 'fixed';
  orb.style.left = `${src.left + src.width / 2 - 12}px`;
  orb.style.top = `${src.top + src.height / 2 - 12}px`;
  orb.style.width = '24px';
  orb.style.height = '24px';
  orb.style.borderRadius = '9999px';
  orb.style.background = '#ef4444';
  orb.style.boxShadow = '0 0 20px rgba(239, 68, 68, 0.55)';
  orb.style.zIndex = '95';
  orb.style.pointerEvents = 'none';
  document.body.appendChild(orb);

  const dx = dst.left + dst.width / 2 - (src.left + src.width / 2);
  const dy = dst.top + dst.height / 2 - (src.top + src.height / 2);

  orb.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(0.95)`, opacity: 0.9 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.25)`, opacity: 0.15 },
    ],
    { duration: 560, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  ).onfinish = () => {
    orb.remove();
    target.animate(
      [
        { transform: 'scale(1) rotate(0deg)' },
        { transform: 'scale(1.22) rotate(-10deg)' },
        { transform: 'scale(1.1) rotate(8deg)' },
        { transform: 'scale(1) rotate(0deg)' },
      ],
      { duration: 320, easing: 'ease-out' },
    );
    onDone?.();
  };
}
