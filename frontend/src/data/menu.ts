export type MenuHighlightTag = 'daily' | 'top_rated' | 'most_ordered';
export type MenuKind = 'dish' | 'drink';

export interface MenuAddon {
  id: string;
  label: string;
  priceXof: bigint;
}

export interface MenuTheme {
  bg: string;
  bgDark: string;
  bgLight: string;
  accent: string;
  accentText: string;
  glassBg: string;
  glassBorder: string;
  watermark: string;
  glow: string;
}

export interface MenuItem {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  kind: MenuKind;
  category: string;
  tagline: string;
  description: string;
  basePriceXof: bigint;
  ingredients: string[];
  prepTimeMin?: number;
  available: boolean;
  theme: MenuTheme;
  featured: boolean;
  tags: MenuHighlightTag[];
  watermarkWord: string;
  image: string | null;
  images?: string[];
  symbol: string;
  optionGroups?: MenuOptionGroup[];
}

export interface MenuOptionGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  isRequired: boolean;
  options: Array<{
    id: string;
    name: string;
    priceDeltaXof: bigint;
    isAvailable: boolean;
  }>;
}

/* Options pour les PLATS (restaurant généraliste) */
export const SIDES = [
  { id: 'frites', label: 'Frites maison', deltaXof: 0n },
  { id: 'alloco', label: 'Alloco', deltaXof: 300n },
  { id: 'attieke', label: 'Attiéké', deltaXof: 200n },
  { id: 'riz', label: 'Riz parfumé', deltaXof: 0n },
] as const;

export const SPICE_LEVELS = ['Doux', 'Moyen', 'Relevé'] as const;
export const SAUCES = ['Piquante', 'Oignons', 'Barbecue', 'Sans sauce'] as const;

export const DISH_ADDONS: MenuAddon[] = [
  { id: 'oeuf', label: 'Œuf poêlé', priceXof: 300n },
  { id: 'fromage', label: 'Fromage fondant', priceXof: 400n },
  { id: 'alloco-extra', label: 'Portion d’alloco', priceXof: 500n },
  { id: 'boisson', label: 'Boisson fraîche maison', priceXof: 1000n },
];

/* Options pour les BOISSONS */
export const SIZES = [
  { id: 'S', label: 'S', volume: '30 cl', deltaXof: 0n },
  { id: 'M', label: 'M', volume: '45 cl', deltaXof: 500n },
  { id: 'L', label: 'L', volume: '60 cl', deltaXof: 1000n },
] as const;

export const SWEETNESS_LEVELS = ['0%', '25%', '50%', '100%'] as const;
export const ICE_LEVELS = ['Léger', 'Normal', 'Extra'] as const;

export const ADDONS: MenuAddon[] = [
  { id: 'menthe', label: 'Menthe fraîche', priceXof: 200n },
  { id: 'gingembre', label: 'Touche de gingembre', priceXof: 200n },
  { id: 'citron', label: 'Citron vert pressé', priceXof: 200n },
];

export const CATEGORIES = [
  { id: 'Tout', label: 'Tout' },
  { id: 'Grillades', label: 'Grillades' },
  { id: 'Plats cuisinés', label: 'Plats cuisinés' },
  { id: 'Burgers & Menus', label: 'Burgers & Menus' },
  { id: 'Boissons', label: 'Boissons' },
] as const;

/**
 * NOTE : Données de démonstration (placeholders) en attendant la carte définitive
 * et les prix réels validés par le propriétaire (voir agents/AGENTS.md §3).
 */
export const MENU_ITEMS: MenuItem[] = [
  {
    id: '01',
    slug: 'poulet-braise-frites',
    name: 'Poulet Braisé & Frites Maison',
    shortName: 'Poulet',
    kind: 'dish',
    category: 'Grillades',
    tagline: 'GRILLÉ. ÉPICÉ. GÉNÉREUX.',
    description:
      'Cuisse de poulet marinée aux épices maison, grillée à la flamme et servie avec l’accompagnement de votre choix.',
    basePriceXof: 4500n,
    ingredients: ['Poulet mariné', 'Frites maison', 'Sauce épicée'],
    prepTimeMin: 18,
    available: true,
    featured: true,
    tags: ['daily', 'most_ordered', 'top_rated'],
    watermarkWord: 'GRILL',
    image: '/images/hero-feast.jpg',
    symbol: 'P',
    theme: {
      bg: '#5C2B17',
      bgDark: '#36170B',
      bgLight: '#7D3D22',
      accent: '#FFE0B8',
      accentText: '#36170B',
      glassBg: 'rgba(54, 23, 11, 0.62)',
      glassBorder: 'rgba(255, 224, 184, 0.28)',
      watermark: 'rgba(255, 224, 184, 0.08)',
      glow: 'rgba(235, 130, 65, 0.35)',
    },
  },
  {
    id: '02',
    slug: 'brochettes-boeuf-attieke',
    name: 'Brochettes de Bœuf & Attiéké',
    shortName: 'Brochettes',
    kind: 'dish',
    category: 'Grillades',
    tagline: 'TENDRE. FUMÉ. PARFUMÉ.',
    description:
      'Brochettes de bœuf marinées saisies au feu de bois, servies avec attiéké moelleux, tomates et oignons frais.',
    basePriceXof: 4000n,
    ingredients: ['Bœuf mariné', 'Attiéké', 'Condiments frais'],
    prepTimeMin: 15,
    available: true,
    featured: true,
    tags: ['daily', 'most_ordered', 'top_rated'],
    watermarkWord: 'BOEUF',
    image: '/images/hero-feast.jpg',
    symbol: 'B',
    theme: {
      bg: '#6E2C1A',
      bgDark: '#42180C',
      bgLight: '#8E3E26',
      accent: '#FFD9C2',
      accentText: '#42180C',
      glassBg: 'rgba(66, 24, 12, 0.62)',
      glassBorder: 'rgba(255, 217, 194, 0.26)',
      watermark: 'rgba(255, 217, 194, 0.09)',
      glow: 'rgba(224, 112, 72, 0.35)',
    },
  },
  {
    id: '03',
    slug: 'poisson-braise-alloco',
    name: 'Poisson Braisé & Alloco',
    shortName: 'Poisson',
    kind: 'dish',
    category: 'Grillades',
    tagline: 'FRAIS. RELEVÉ. AUTHENTIQUE.',
    description:
      'Poisson entier assaisonné aux herbes locales et braisé doucement, accompagné de bananes plantain dorées.',
    basePriceXof: 5500n,
    ingredients: ['Poisson frais', 'Alloco', 'Émincé d’oignons'],
    prepTimeMin: 22,
    available: true,
    featured: true,
    tags: ['daily', 'top_rated', 'most_ordered'],
    watermarkWord: 'BRAISE',
    image: '/images/hero-feast.jpg',
    symbol: 'F',
    theme: {
      bg: '#1E3A4C',
      bgDark: '#10222E',
      bgLight: '#2C546D',
      accent: '#C9E7FA',
      accentText: '#10222E',
      glassBg: 'rgba(16, 34, 46, 0.62)',
      glassBorder: 'rgba(201, 231, 250, 0.26)',
      watermark: 'rgba(201, 231, 250, 0.08)',
      glow: 'rgba(86, 165, 214, 0.34)',
    },
  },
  {
    id: '04',
    slug: 'riz-parfume-poulet-sauce',
    name: 'Riz Parfumé & Poulet Sauce',
    shortName: 'Riz & Poulet',
    kind: 'dish',
    category: 'Plats cuisinés',
    tagline: 'MIJOTÉ. RÉCONFORTANT. SAVOUREUX.',
    description:
      'Assiette complète de riz parfumé accompagné de poulet mijoté dans une sauce tomate épicée et légumes croquants.',
    basePriceXof: 3500n,
    ingredients: ['Riz parfumé', 'Poulet mijoté', 'Sauce maison'],
    prepTimeMin: 12,
    available: true,
    featured: true,
    tags: ['daily', 'most_ordered'],
    watermarkWord: 'CUISINE',
    image: '/images/hero-feast.jpg',
    symbol: 'R',
    theme: {
      bg: '#2B4229',
      bgDark: '#182817',
      bgLight: '#3F5E3C',
      accent: '#D9EDC2',
      accentText: '#182817',
      glassBg: 'rgba(24, 40, 23, 0.62)',
      glassBorder: 'rgba(217, 237, 194, 0.25)',
      watermark: 'rgba(217, 237, 194, 0.08)',
      glow: 'rgba(130, 185, 110, 0.32)',
    },
  },
  {
    id: '05',
    slug: 'burger-gourmet-frites',
    name: 'Burger Gourmet & Frites',
    shortName: 'Burger',
    kind: 'dish',
    category: 'Burgers & Menus',
    tagline: 'FONDANT. CROUSTILLANT. COMPLET.',
    description:
      'Pain brioché toasté, steak grillé juteux, fromage fondant, légumes frais et sauce signature, servi avec frites.',
    basePriceXof: 4000n,
    ingredients: ['Pain brioché', 'Steak grillé', 'Fromage fondant'],
    prepTimeMin: 14,
    available: false,
    featured: true,
    tags: ['top_rated', 'most_ordered'],
    watermarkWord: 'BURGER',
    image: '/images/hero-feast.jpg',
    symbol: 'G',
    theme: {
      bg: '#5A1E2B',
      bgDark: '#361018',
      bgLight: '#7A2A3B',
      accent: '#F7D2D9',
      accentText: '#361018',
      glassBg: 'rgba(54, 16, 24, 0.62)',
      glassBorder: 'rgba(247, 210, 217, 0.26)',
      watermark: 'rgba(247, 210, 217, 0.08)',
      glow: 'rgba(220, 82, 112, 0.34)',
    },
  },
  {
    id: '06',
    slug: 'bissap-gingembre',
    name: 'Bissap Royal Gingembre',
    shortName: 'Bissap',
    kind: 'drink',
    category: 'Boissons',
    tagline: 'RUBIS. ÉPICÉ. DÉSALTÉRANT.',
    description:
      'Boisson maison à l’hibiscus, gingembre frais et menthe, idéale pour accompagner votre repas.',
    basePriceXof: 1500n,
    ingredients: ['Hibiscus', 'Gingembre', 'Menthe'],
    prepTimeMin: 3,
    available: true,
    featured: true,
    tags: ['daily', 'most_ordered', 'top_rated'],
    watermarkWord: 'BISSAP',
    image: '/images/dish-bissap.jpg',
    symbol: 'S',
    theme: {
      bg: '#6E1832',
      bgDark: '#470D1F',
      bgLight: '#922446',
      accent: '#FFD1DC',
      accentText: '#470D1F',
      glassBg: 'rgba(71, 13, 31, 0.6)',
      glassBorder: 'rgba(255, 209, 220, 0.25)',
      watermark: 'rgba(255, 209, 220, 0.09)',
      glow: 'rgba(233, 30, 99, 0.36)',
    },
  },
];

export const FEATURED_ITEMS = MENU_ITEMS.filter((item) => item.featured);

export function formatXof(amount: bigint): string {
  return `${amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} franc CFA`;
}

export function getMenuItemBySlug(slug: string): MenuItem | undefined {
  return MENU_ITEMS.find((item) => item.slug === slug);
}
