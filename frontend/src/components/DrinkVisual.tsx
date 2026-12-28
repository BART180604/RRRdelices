import Image from 'next/image';
import type { MenuItem } from '@/data/menu';

interface DrinkVisualProps {
  item: MenuItem;
  size?: 'hero' | 'card' | 'thumb';
  priority?: boolean;
}

export function DrinkVisual({ item, size = 'hero', priority = false }: DrinkVisualProps) {
  if (size === 'thumb') {
    return (
      <div
        className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl shadow-inner"
        style={{ backgroundColor: item.theme.bg }}
      >
        {item.image ? (
          <Image
            src={item.image}
            alt={item.name}
            fill
            sizes="64px"
            className="object-cover"
          />
        ) : (
          <span className="flex h-full items-center justify-center font-serif text-2xl text-white/80">
            {item.symbol}
          </span>
        )}
      </div>
    );
  }

  if (size === 'card') {
    return (
      <div
        className="relative h-48 w-full overflow-hidden rounded-3xl"
        style={{ backgroundColor: item.theme.bg }}
      >
        {item.image && (
          <Image
            src={item.image}
            alt={item.name}
            fill
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent"
        />
      </div>
    );
  }

  return (
    <div className="relative flex h-[310px] w-[310px] items-center justify-center sm:h-[400px] sm:w-[400px] lg:h-[440px] lg:w-[440px]">
      <div
        aria-hidden="true"
        className="absolute inset-2 rounded-full blur-3xl transition-all duration-700"
        style={{ backgroundColor: item.theme.glow }}
      />
      <div
        className="relative h-72 w-72 overflow-hidden rounded-full border-2 shadow-2xl transition-all duration-700 sm:h-96 sm:w-96 lg:h-[410px] lg:w-[410px]"
        style={{
          borderColor: item.theme.glassBorder,
          boxShadow: `0 32px 90px rgba(0,0,0,0.48), 0 0 65px ${item.theme.glow}`,
        }}
      >
        {item.image && (
          <Image
            src={item.image}
            alt={item.name}
            fill
            priority={priority}
            quality={95}
            sizes="(max-width: 640px) 288px, (max-width: 1024px) 384px, 410px"
            className="object-cover transition-transform duration-700"
          />
        )}
      </div>
    </div>
  );
}
