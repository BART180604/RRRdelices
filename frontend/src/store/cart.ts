'use client';

import { create } from 'zustand';

export interface CartLine {
  key: string;
  itemId: string;
  slug: string;
  name: string;
  symbol: string;
  themeBg: string;
  size: string;
  sweetness: string;
  ice: string;
  addons: string[];
  unitPriceXof: bigint;
  quantity: number;
}

interface CartState {
  lines: CartLine[];
  lastOrderLines: CartLine[];
  addLine: (line: Omit<CartLine, 'key'>) => void;
  updateQty: (key: string, delta: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
  placeOrderDemo: () => void;
  restoreLastOrder: () => void;
  totalCount: () => number;
  totalXof: () => bigint;
}

export const useCartStore = create<CartState>((set, get) => ({
  lines: [
    {
      key: 'poulet-braise-frites|Frites maison|Épices : Moyen|Sauce : Piquante|',
      itemId: '01',
      slug: 'poulet-braise-frites',
      name: 'Poulet Braisé & Frites Maison',
      symbol: 'P',
      themeBg: '#5C2B17',
      size: 'Frites maison',
      sweetness: 'Épices : Moyen',
      ice: 'Sauce : Piquante',
      addons: [],
      unitPriceXof: 4500n,
      quantity: 1,
    },
    {
      key: 'bissap-gingembre|M|25%|Normal|',
      itemId: '06',
      slug: 'bissap-gingembre',
      name: 'Bissap Royal Gingembre',
      symbol: 'S',
      themeBg: '#6E1832',
      size: 'M',
      sweetness: '25%',
      ice: 'Normal',
      addons: [],
      unitPriceXof: 2000n,
      quantity: 1,
    },
  ],
  lastOrderLines: [],
  addLine: (incoming) => {
    const key = [
      incoming.slug,
      incoming.size,
      incoming.sweetness,
      incoming.ice,
      [...incoming.addons].sort().join(','),
    ].join('|');

    set((state) => {
      const existing = state.lines.find((l) => l.key === key);
      if (existing) {
        return {
          lines: state.lines.map((l) =>
            l.key === key ? { ...l, quantity: l.quantity + incoming.quantity } : l,
          ),
        };
      }
      return { lines: [...state.lines, { ...incoming, key }] };
    });
  },
  updateQty: (key, delta) => {
    set((state) => ({
      lines: state.lines
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    }));
  },
  removeLine: (key) => {
    set((state) => ({ lines: state.lines.filter((l) => l.key !== key) }));
  },
  clear: () => set({ lines: [] }),
  placeOrderDemo: () =>
    set((state) => ({
      lastOrderLines: state.lines,
      lines: [],
    })),
  restoreLastOrder: () =>
    set((state) => ({
      lines: state.lastOrderLines.map((l) => ({ ...l })),
    })),
  totalCount: () => get().lines.reduce((acc, l) => acc + l.quantity, 0),
  totalXof: () =>
    get().lines.reduce((acc, l) => acc + l.unitPriceXof * BigInt(l.quantity), 0n),
}));
