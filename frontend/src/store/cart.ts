'use client';

import { create } from 'zustand';

export interface CartLine {
  key: string;
  itemId: string;
  slug: string;
  name: string;
  symbol: string;
  themeBg: string;
  optionIds: string[];
  selectedOptions: Array<{ id: string; name: string; priceDeltaXof: bigint }>;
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
  rememberCompletedOrder: () => void;
  restoreLastOrder: () => void;
  totalCount: () => number;
  totalXof: () => bigint;
}

export const useCartStore = create<CartState>((set, get) => ({
  lines: [],
  lastOrderLines: [],
  addLine: (incoming) => {
    const key = [incoming.itemId, [...incoming.optionIds].sort().join(',')].join('|');

    set((state) => {
      const existing = state.lines.find((line) => line.key === key);
      if (existing) {
        return {
          lines: state.lines.map((line) =>
            line.key === key ? { ...line, quantity: line.quantity + incoming.quantity } : line,
          ),
        };
      }
      return { lines: [...state.lines, { ...incoming, key }] };
    });
  },
  updateQty: (key, delta) =>
    set((state) => ({
      lines: state.lines
        .map((line) => (line.key === key ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0),
    })),
  removeLine: (key) =>
    set((state) => ({ lines: state.lines.filter((line) => line.key !== key) })),
  clear: () => set({ lines: [] }),
  rememberCompletedOrder: () =>
    set((state) => ({
      lastOrderLines: state.lines.map((line) => ({
        ...line,
        optionIds: [...line.optionIds],
        selectedOptions: line.selectedOptions.map((option) => ({ ...option })),
      })),
      lines: [],
    })),
  restoreLastOrder: () =>
    set((state) => ({
      lines: state.lastOrderLines.map((line) => ({
        ...line,
        optionIds: [...line.optionIds],
        selectedOptions: line.selectedOptions.map((option) => ({ ...option })),
      })),
    })),
  totalCount: () => get().lines.reduce((acc, line) => acc + line.quantity, 0),
  totalXof: () =>
    get().lines.reduce((acc, line) => acc + line.unitPriceXof * BigInt(line.quantity), 0n),
}));
