'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Cookie, Settings2 } from 'lucide-react';
import { useToastStore } from '@/store/toast';

export interface CookiePreferences {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

const STORAGE_KEY = 'trd-cookie-consent';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [preferences, setPreferences] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const pushToast = useToastStore((s) => s.push);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  function save(prefs: Omit<CookiePreferences, 'essential' | 'updatedAt'>, label: string) {
    const payload: CookiePreferences = {
      essential: true,
      preferences: prefs.preferences,
      analytics: prefs.analytics,
      updatedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      /* stockage indisponible */
    }
    setVisible(false);
    setShowCustom(false);
    pushToast({
      tone: 'info',
      title: 'Préférences enregistrées',
      description: label,
    });
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 28 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Gestion des cookies"
          className="fixed inset-x-4 bottom-20 z-[70] mx-auto max-w-2xl rounded-3xl border border-neutral-200 bg-white p-5 text-neutral-900 shadow-2xl shadow-black/20 md:bottom-6"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-900">
              <Cookie className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <h2 className="text-sm font-bold text-neutral-900">
                Respect de votre vie privée
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                Ce site utilise uniquement des traceurs techniques indispensables à son fonctionnement. Aucun outil publicitaire tiers n’est actif sans votre accord explicite.{' '}
                <Link
                  href="/cookies"
                  className="font-semibold text-[#C2185B] underline underline-offset-2"
                >
                  Politique cookies
                </Link>
                .
              </p>
            </div>
          </div>

          <AnimatePresence initial={false}>
            {showCustom && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 space-y-2.5 rounded-2xl bg-[#FAF7F2] p-3.5 text-xs">
                  <label className="flex items-center justify-between gap-3">
                    <span>
                      <strong className="block text-neutral-900">Nécessaires</strong>
                      <span className="text-neutral-600">Panier, session et choix de confidentialité.</span>
                    </span>
                    <input type="checkbox" checked disabled className="h-4 w-4 accent-[#C2185B]" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span>
                      <strong className="block text-neutral-900">Préférences d’affichage</strong>
                      <span className="text-neutral-600">Mémorisation du thème clair ou sombre.</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={preferences}
                      onChange={(e) => setPreferences(e.target.checked)}
                      className="h-4 w-4 accent-[#C2185B]"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <span>
                      <strong className="block text-neutral-900">Mesure d’audience</strong>
                      <span className="text-neutral-600">Désactivée tant qu’aucun outil n’est branché.</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={analytics}
                      onChange={(e) => setAnalytics(e.target.checked)}
                      className="h-4 w-4 accent-[#C2185B]"
                    />
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Boutons au même niveau visuel — zéro piège ni incitation forcée */}
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustom((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 transition hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Personnaliser</span>
            </button>

            <button
              type="button"
              onClick={() =>
                save({ preferences: false, analytics: false }, 'Seuls les cookies essentiels sont actifs.')
              }
              className="rounded-full border border-neutral-900 bg-white px-4 py-2 text-xs font-semibold text-neutral-900 transition hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B]"
            >
              Tout refuser
            </button>

            {showCustom ? (
              <button
                type="button"
                onClick={() =>
                  save({ preferences, analytics }, 'Votre sélection personnalisée a été appliquée.')
                }
                className="rounded-full bg-[#C2185B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#a0144b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B]"
              >
                Enregistrer
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  save({ preferences: true, analytics: false }, 'Préférences enregistrées.')
                }
                className="rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2185B]"
              >
                Tout accepter
              </button>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
