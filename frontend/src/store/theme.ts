'use client';

import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

interface ThemeState {
  mode: ThemeMode;
  wiping: boolean;
  origin: { x: number; y: number };
  setMode: (mode: ThemeMode) => void;
  toggleWithWipe: (x: number, y: number) => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'dark',
  wiping: false,
  origin: { x: 50, y: 50 },
  setMode: (mode) => {
    set({ mode });
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = mode;
      try {
        window.localStorage.setItem('trd-theme', mode);
      } catch {
        /* stockage indisponible */
      }
    }
  },
  toggleWithWipe: (x, y) => {
    if (get().wiping) return;
    const next: ThemeMode = get().mode === 'dark' ? 'light' : 'dark';
    set({ wiping: true, origin: { x, y } });
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().setMode(next);
      }, 280);
      window.setTimeout(() => {
        set({ wiping: false });
      }, 680);
    }
  },
}));
