'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { UtensilsCrossed, ShoppingBag, Bike } from 'lucide-react';
import { useShowcaseStore } from '@/store/showcase';
import { MagneticButton } from '@/components/ProInteractions';

/**
 * Photographie d'ambiance secondaire facultative (remplaçable par un simple chemin
 * ou mise à `null` pour un Hero 100 % typographique).
 */
const HERO_AMBIENT_IMAGE: string | null = '/images/hero-feast.jpg';

const ROTATING_VERBS = [
  { word: 'Réunir.', note: 'Une table ouverte pour partager.' },
  { word: 'Régaler.', note: 'Des assiettes préparées à la commande.' },
  { word: 'Ravir.', note: 'Du premier choix jusqu’à votre table.' },
];

const BRAND_LINES = ['Triple R', 'Délices'];

export function TypographicHero() {
  const theme = useShowcaseStore((s) => s.activeTheme);
  const [verbIndex, setVerbIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVerbIndex((prev) => (prev + 1) % ROTATING_VERBS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, []);

  const currentVerb = ROTATING_VERBS[verbIndex];

  return (
    <section className="relative flex min-h-[90vh] flex-col items-center justify-center overflow-hidden px-5 py-20 text-center md:px-10 md:py-24">
      {/* Subtle optional ambient photo texture */}
      {HERO_AMBIENT_IMAGE && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <Image
            src={HERO_AMBIENT_IMAGE}
            alt=""
            fill
            priority
            sizes="100vw"
            className="scale-110 object-cover opacity-[0.12] blur-[7px] saturate-50"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, transparent 0%, rgba(0,0,0,0.48) 88%)',
            }}
          />
        </div>
      )}

      {/* Subtle tactile grain texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.85) 0.7px, transparent 0.7px)',
          backgroundSize: '18px 18px',
        }}
      />

      {/* Luminous relief halo behind the giant RRR monogram */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.08, 1], opacity: [0.22, 0.34, 0.22] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[95px] transition-colors duration-1000"
        style={{ backgroundColor: theme.accent }}
      />

      {/* Living side culinary accents (softly masked, slow drift) */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 0.42, x: 0, y: [0, -10, 0] }}
        transition={{
          opacity: { duration: 1.2, delay: 0.3 },
          x: { duration: 1.2, delay: 0.3, ease: [0.22, 1, 0.36, 1] },
          y: { duration: 10, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="pointer-events-none absolute -left-24 top-1/2 hidden h-72 w-72 -translate-y-1/2 overflow-hidden rounded-full blur-[1px] lg:block xl:-left-10 xl:h-80 xl:w-80"
        style={{
          WebkitMaskImage:
            'radial-gradient(circle, rgba(0,0,0,0.95) 32%, rgba(0,0,0,0.35) 62%, transparent 78%)',
          maskImage:
            'radial-gradient(circle, rgba(0,0,0,0.95) 32%, rgba(0,0,0,0.35) 62%, transparent 78%)',
        }}
      >
        <Image
          src="/images/dish-bissap.jpg"
          alt=""
          fill
          sizes="320px"
          className="object-cover"
        />
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, x: 24 }}
        animate={{ opacity: 0.42, x: 0, y: [0, 12, 0] }}
        transition={{
          opacity: { duration: 1.2, delay: 0.45 },
          x: { duration: 1.2, delay: 0.45, ease: [0.22, 1, 0.36, 1] },
          y: { duration: 12, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="pointer-events-none absolute -right-24 top-1/2 hidden h-72 w-72 -translate-y-1/2 overflow-hidden rounded-full blur-[1px] lg:block xl:-right-10 xl:h-80 xl:w-80"
        style={{
          WebkitMaskImage:
            'radial-gradient(circle, rgba(0,0,0,0.95) 32%, rgba(0,0,0,0.35) 62%, transparent 78%)',
          maskImage:
            'radial-gradient(circle, rgba(0,0,0,0.95) 32%, rgba(0,0,0,0.35) 62%, transparent 78%)',
        }}
      >
        <Image
          src="/images/dish-chocolate.jpg"
          alt=""
          fill
          sizes="320px"
          className="object-cover"
        />
      </motion.div>

      {/* Atmospheric oversized RRR monogram with very slow breathing motion */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{
          opacity: [0.05, 0.085, 0.05],
          scale: [1, 1.03, 1],
          y: ['-50%', '-51.5%', '-50%'],
        }}
        transition={{
          opacity: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
          scale: { duration: 14, repeat: Infinity, ease: 'easeInOut' },
          y: { duration: 12, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="pointer-events-none absolute inset-x-0 top-1/2 select-none font-serif text-[34vw] font-semibold italic leading-none tracking-tight drop-shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
        style={{ color: theme.accent }}
      >
        RRR
      </motion.div>

      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center">
        {/* Letter-by-letter monumental brand headline */}
        <h1 className="font-serif text-[3.5rem] font-semibold leading-[0.98] tracking-tight text-white sm:text-7xl lg:text-[6.5rem]">
          {BRAND_LINES.map((line, lineIdx) => (
            <span key={line} className="block overflow-hidden py-0.5">
              {Array.from(line).map((char, charIdx) => (
                <motion.span
                  key={`${lineIdx}-${charIdx}`}
                  initial={{ y: '108%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: 0.72,
                    delay: 0.08 + lineIdx * 0.16 + charIdx * 0.032,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="inline-block"
                >
                  {char === ' ' ? '\u00A0' : char}
                </motion.span>
              ))}
            </span>
          ))}
        </h1>

        {/* Expressive kinetic manifesto word with stronger contrast & larger scale */}
        <div className="mt-5 flex min-h-[4.4rem] flex-col items-center justify-center sm:min-h-[5.4rem]">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentVerb.word}
              initial={{ opacity: 0, y: 28, scale: 0.94, clipPath: 'inset(0 0 100% 0)' }}
              animate={{ opacity: 1, y: 0, scale: 1, clipPath: 'inset(0 0 0% 0)' }}
              exit={{ opacity: 0, y: -22, scale: 0.96, clipPath: 'inset(100% 0 0% 0)' }}
              transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center"
            >
              <span
                className="font-serif text-4xl font-semibold italic leading-none tracking-wide drop-shadow-[0_4px_24px_rgba(0,0,0,0.4)] transition-colors duration-700 sm:text-6xl"
                style={{ color: theme.accent }}
              >
                {currentVerb.word}
              </span>
              <span className="mt-2.5 text-xs font-medium tracking-[0.16em] text-white/85 uppercase">
                {currentVerb.note}
              </span>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Concise editorial subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.58, ease: [0.22, 1, 0.36, 1] }}
          className="mt-7 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg"
        >
          Grillades, plats cuisinés, burgers et boissons maison — composés selon vos envies, sur place, à emporter ou en livraison [ville à confirmer].
        </motion.p>

        {/* Actions with strengthened contrast on secondary CTA */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.74, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 flex flex-wrap items-center justify-center gap-4"
        >
          <MagneticButton>
            <a
              href="#notre-carte"
              className="inline-flex items-center rounded-full px-8 py-4 text-xs font-extrabold tracking-[0.15em] uppercase shadow-xl shadow-black/30 transition-all duration-700 hover:opacity-95 active:scale-95"
              style={{ backgroundColor: theme.accent, color: theme.accentText }}
            >
              Découvrir la carte
            </a>
          </MagneticButton>
          <Link
            href="/menu"
            className="inline-flex items-center rounded-full bg-white/18 px-7 py-4 text-xs font-bold tracking-[0.12em] text-white uppercase shadow-lg shadow-black/20 backdrop-blur-md transition hover:bg-white/28 active:scale-95"
          >
            Commander maintenant
          </Link>
        </motion.div>

        {/* Subtle reassurance line */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.9 }}
          className="mt-5 font-serif text-sm italic text-white/80"
        >
          À partir de 1 500 francs CFA (prix démo) · Commande sans compte
        </motion.p>

        {/* Inlaid service modes strip */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1.0, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 flex flex-wrap items-center justify-center gap-x-10 gap-y-3 text-white/90"
        >
          <div className="flex items-center gap-2.5">
            <UtensilsCrossed className="h-4 w-4 shrink-0" style={{ color: theme.accent }} />
            <span className="text-xs font-semibold tracking-wide">Sur place</span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 shrink-0" style={{ color: theme.accent }} />
            <span className="text-xs font-semibold tracking-wide">À emporter</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Bike className="h-4 w-4 shrink-0" style={{ color: theme.accent }} />
            <span className="text-xs font-semibold tracking-wide">En livraison</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
