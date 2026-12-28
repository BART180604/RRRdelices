'use client';

import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, ChevronRight, UtensilsCrossed } from 'lucide-react';
import { formatXof } from '@/data/menu';
import { toMenuItem, useCatalogProducts } from '@/lib/catalog';

export interface OrderArcItem {
  productNameSnapshot: string;
  quantity: number;
  lineTotalXof: string;
}

interface OrderItemsArcCarouselProps {
  items: OrderArcItem[];
  orderRef: string;
}

export function OrderItemsArcCarousel({ items, orderRef }: OrderItemsArcCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const productsQuery = useCatalogProducts();

  const catalogByName = useMemo(() => {
    const map = new Map<string, ReturnType<typeof toMenuItem>>();
    for (const product of productsQuery.data ?? []) {
      const item = toMenuItem(product);
      map.set(item.name.trim().toLowerCase(), item);
    }
    return map;
  }, [productsQuery.data]);

  useEffect(() => {
    setActiveIndex(0);
  }, [orderRef]);

  if (items.length === 0) return null;

  const safeIndex = activeIndex % items.length;
  const activeItem = items[safeIndex];
  const activeMatch = catalogByName.get(activeItem.productNameSnapshot.trim().toLowerCase());
  const accentColor = activeMatch?.theme?.accent ?? '#FFE0B8';

  const prev = () => setActiveIndex((i) => (i - 1 + items.length) % items.length);
  const next = () => setActiveIndex((i) => (i + 1) % items.length);

  // Compute relative offset on the semi-circular arc (-2..2)
  const visibleSlots = items.length <= 5
    ? items.map((item, idx) => {
        let offset = idx - safeIndex;
        if (offset > items.length / 2) offset -= items.length;
        if (offset < -items.length / 2) offset += items.length;
        return { item, idx, offset };
      })
    : [-2, -1, 0, 1, 2].map((offset) => {
        const idx = (safeIndex + offset + items.length) % items.length;
        return { item: items[idx], idx, offset };
      });

  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-white/[0.04] px-4 pt-5 pb-6 backdrop-blur-xl sm:px-8">
      {/* Ambient radial glow matching active dish */}
      <motion.div
        key={`${orderRef}-${safeIndex}`}
        initial={{ opacity: 0.3, scale: 0.9 }}
        animate={{ opacity: 0.65, scale: 1 }}
        transition={{ duration: 0.6 }}
        className="pointer-events-none absolute -top-20 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full blur-3xl"
        style={{ backgroundColor: accentColor, opacity: 0.16 }}
      />

      {/* Arc track */}
      <div className="relative mx-auto flex h-[210px] max-w-xl items-center justify-center sm:h-[235px]">
        {/* Decorative semi-circular SVG guide */}
        <svg
          className="pointer-events-none absolute inset-x-0 bottom-2 h-40 w-full opacity-20"
          viewBox="0 0 400 160"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M 30 150 A 175 175 0 0 1 370 150"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="4 6"
            className="text-[#FFE0B8]"
          />
        </svg>

        {visibleSlots.map(({ item, idx, offset }) => {
          const isActive = offset === 0;
          const clampedOffset = Math.max(-2, Math.min(2, offset));
          const angleDeg = clampedOffset * 28;
          const translateX = clampedOffset * 108;
          const translateY = Math.abs(clampedOffset) * 28;
          const scale = isActive ? 1 : Math.abs(clampedOffset) === 1 ? 0.68 : 0.48;
          const opacity = isActive ? 1 : Math.abs(clampedOffset) === 1 ? 0.55 : 0.25;
          const matched = catalogByName.get(item.productNameSnapshot.trim().toLowerCase());

          return (
            <motion.button
              key={`${orderRef}-${idx}-${item.productNameSnapshot}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              animate={{
                x: translateX,
                y: translateY,
                scale,
                opacity,
                rotate: angleDeg * 0.25,
              }}
              transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              className={`absolute flex flex-col items-center justify-center rounded-full focus:outline-none ${
                isActive ? 'z-20 cursor-default' : 'z-10 cursor-pointer hover:opacity-90'
              }`}
              aria-label={`Voir ${item.productNameSnapshot}`}
            >
              <div
                className={`relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full shadow-2xl transition sm:h-36 sm:w-36 ${
                  isActive
                    ? 'ring-2 ring-[#FFE0B8]/70 shadow-black/60'
                    : 'ring-1 ring-white/15 shadow-black/40'
                }`}
                style={{
                  background: matched?.image
                    ? '#1a0f12'
                    : 'radial-gradient(circle at 30% 30%, rgba(255,224,184,0.22), rgba(28,16,20,0.95))',
                }}
              >
                {matched?.image ? (
                  <img
                    src={matched.image}
                    alt={item.productNameSnapshot}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-[#FFE0B8]/80">
                    <UtensilsCrossed className="h-8 w-8" />
                  </div>
                )}

                {item.quantity > 1 && (
                  <span className="absolute right-2 bottom-2 flex h-7 min-w-[1.75rem] items-center justify-center rounded-full bg-[#FFE0B8] px-1.5 text-[11px] font-extrabold text-[#2E140B] shadow-md">
                    ×{item.quantity}
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              className="absolute left-0 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Article précédent"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              className="absolute right-0 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Article suivant"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {/* Active dish caption */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${orderRef}-${safeIndex}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
          className="relative z-10 text-center"
        >
          <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8]/80 uppercase">
            Article {safeIndex + 1} / {items.length}
          </p>
          <h3 className="mt-1 font-serif text-xl font-semibold text-white sm:text-2xl">
            {activeItem.productNameSnapshot}
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-white/70">
            {activeItem.quantity} × · {formatXof(BigInt(activeItem.lineTotalXof))}
          </p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
