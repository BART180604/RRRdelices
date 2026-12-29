import { useQuery } from '@tanstack/react-query';
import type { MenuItem, MenuOptionGroup, MenuTheme } from '@/data/menu';
import { fetchApi } from '@/lib/api';

export interface CatalogCategory {
  id: string;
  name: string;
  slug: string;
  position: number;
  description: string | null;
}

export interface CatalogProduct {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  basePriceXof: string;
  currencyCode: 'XOF';
  isAvailable: boolean;
  position: number;
  description: string | null;
  imageUrl: string | null;
  images?: Array<{ id: string; url: string; position: number }>;
  category: Pick<CatalogCategory, 'id' | 'name' | 'slug'>;
  optionGroups?: Array<{
    id: string;
    name: string;
    minSelect: number;
    maxSelect: number;
    isRequired: boolean;
    options: Array<{
      id: string;
      name: string;
      priceDeltaXof: string;
      isAvailable: boolean;
    }>;
  }>;
}

export interface DeliveryZone {
  code: string;
  label: string;
  deliveryFeeXof: string;
  currencyCode: 'XOF';
}

const warmTheme: MenuTheme = {
  bg: '#5C2B17',
  bgDark: '#36170B',
  bgLight: '#7D3D22',
  accent: '#FFE0B8',
  accentText: '#36170B',
  glassBg: 'rgba(54, 23, 11, 0.62)',
  glassBorder: 'rgba(255, 224, 184, 0.28)',
  watermark: 'rgba(255, 224, 184, 0.08)',
  glow: 'rgba(235, 130, 65, 0.35)',
};

const coolTheme: MenuTheme = {
  bg: '#6E1832',
  bgDark: '#470D1F',
  bgLight: '#922446',
  accent: '#FFD1DC',
  accentText: '#470D1F',
  glassBg: 'rgba(71, 13, 31, 0.6)',
  glassBorder: 'rgba(255, 209, 220, 0.25)',
  watermark: 'rgba(255, 209, 220, 0.09)',
  glow: 'rgba(233, 30, 99, 0.36)',
};

export function toMenuItem(product: CatalogProduct): MenuItem {
  const isDrink = /boisson|drink/i.test(product.category.slug);
  const optionGroups: MenuOptionGroup[] = (product.optionGroups ?? []).map((group) => ({
    ...group,
    options: group.options.map((option) => ({
      ...option,
      priceDeltaXof: BigInt(option.priceDeltaXof),
    })),
  }));
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    shortName: product.name,
    kind: isDrink ? 'drink' : 'dish',
    category: product.category.name,
    tagline: product.category.name.toLocaleUpperCase('fr-FR'),
    description: product.description ?? '',
    basePriceXof: BigInt(product.basePriceXof),
    ingredients: [],
    available: product.isAvailable,
    theme: isDrink ? coolTheme : warmTheme,
    featured: false,
    tags: [],
    watermarkWord: product.category.name,
    image: product.imageUrl,
    images:
      product.images && product.images.length > 0
        ? product.images.map((image) => image.url)
        : product.imageUrl
          ? [product.imageUrl]
          : [],
    symbol: product.name.slice(0, 1).toLocaleUpperCase('fr-FR'),
    optionGroups,
  };
}

export function useCatalogCategories() {
  return useQuery({
    queryKey: ['catalog', 'categories'],
    queryFn: () => fetchApi<CatalogCategory[]>('/catalog/categories'),
    staleTime: 30_000,
    retry: false,
  });
}

export function useCatalogProducts(category?: string) {
  const query = new URLSearchParams();
  if (category) query.set('category', category);
  const params = query.toString();
  const suffix = params ? `?${params}` : '';
  return useQuery({
    queryKey: ['catalog', 'products', category ?? 'all'],
    queryFn: () => fetchApi<CatalogProduct[]>(`/catalog/products${suffix}`),
    staleTime: 30_000,
    retry: false,
  });
}

export function useCatalogProduct(slug: string) {
  return useQuery({
    queryKey: ['catalog', 'product', slug],
    queryFn: () => fetchApi<CatalogProduct>(`/catalog/products/${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
    staleTime: 30_000,
    retry: false,
  });
}

export function useDeliveryZones() {
  return useQuery({
    queryKey: ['catalog', 'delivery-zones'],
    queryFn: () => fetchApi<DeliveryZone[]>('/delivery-zones'),
    staleTime: 30_000,
    retry: false,
  });
}
