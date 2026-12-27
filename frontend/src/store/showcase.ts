'use client';

import { create } from 'zustand';
import { MENU_ITEMS, type MenuTheme } from '@/data/menu';

interface ShowcaseState {
  activeTheme: MenuTheme;
  setActiveTheme: (theme: MenuTheme) => void;
}

export const useShowcaseStore = create<ShowcaseState>((set) => ({
  activeTheme: MENU_ITEMS[0].theme,
  setActiveTheme: (theme) => set({ activeTheme: theme }),
}));
