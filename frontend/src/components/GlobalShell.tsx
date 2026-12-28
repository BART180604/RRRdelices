'use client';

import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastStack } from '@/components/ToastStack';
import { CookieBanner } from '@/components/CookieBanner';
import { ThemeWipeOverlay } from '@/components/ProInteractions';
import { useThemeStore } from '@/store/theme';

export function GlobalShell({ children }: { children: React.ReactNode }) {
  const setMode = useThemeStore((s) => s.setMode);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
      }),
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('trd-theme');
      if (saved === 'light' || saved === 'dark') {
        setMode(saved);
      }
    } catch {
      /* stockage indisponible */
    }
  }, [setMode]);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <a
          href="#contenu-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-neutral-950 focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-white focus:shadow-lg"
        >
          Aller au contenu principal
        </a>
        {children}
        <ToastStack />
        <CookieBanner />
        <ThemeWipeOverlay />
      </MotionConfig>
    </QueryClientProvider>
  );
}
