'use client';

import { use, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Heart,
  Clock,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  Bell,
  Loader2,
} from 'lucide-react';
import {
  getMenuItemBySlug,
  SIDES,
  SPICE_LEVELS,
  SAUCES,
  DISH_ADDONS,
  SIZES,
  SWEETNESS_LEVELS,
  ICE_LEVELS,
  ADDONS,
  formatXof,
} from '@/data/menu';
import { useCartStore } from '@/store/cart';
import { useFavoritesStore } from '@/store/favorites';
import { useToastStore } from '@/store/toast';
import { AmbientMoodEffect } from '@/components/AmbientMoodEffect';
import { ExpandingSearchBar, triggerFlyToCart } from '@/components/ProInteractions';
import { DishReviewsDrawer } from '@/components/DishReviewsDrawer';

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const item = getMenuItemBySlug(slug);

  const addLine = useCartStore((s) => s.addLine);
  const cartCount = useCartStore((s) => s.lines.reduce((acc, l) => acc + l.quantity, 0));
  const favoriteIds = useFavoritesStore((s) => s.ids);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const pushToast = useToastStore((s) => s.push);

  // Dish customization
  const [sideId, setSideId] = useState<string>('frites');
  const [spice, setSpice] = useState<string>('Moyen');
  const [sauce, setSauce] = useState<string>('Piquante');
  const [selectedDishAddons, setSelectedDishAddons] = useState<string[]>([]);

  // Drink customization
  const [sizeId, setSizeId] = useState<'S' | 'M' | 'L'>('M');
  const [sweetness, setSweetness] = useState<string>('25%');
  const [ice, setIce] = useState<string>('Normal');
  const [selectedDrinkAddons, setSelectedDrinkAddons] = useState<string[]>([]);

  const [qty, setQty] = useState(1);
  const [btnState, setBtnState] = useState<'idle' | 'adding' | 'done'>('idle');
  const [stockAlerts, setStockAlerts] = useState<string[]>([]);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('trd-stock-alerts');
      if (saved) setStockAlerts(JSON.parse(saved));
    } catch {
      /* stockage indisponible */
    }
  }, []);

  const isDish = item?.kind === 'dish';

  const unitPriceXof = useMemo(() => {
    if (!item) return 0n;
    if (item.kind === 'dish') {
      const sideDelta = SIDES.find((s) => s.id === sideId)?.deltaXof ?? 0n;
      const addonsDelta = selectedDishAddons.reduce((acc, id) => {
        const addon = DISH_ADDONS.find((a) => a.id === id);
        return acc + (addon?.priceXof ?? 0n);
      }, 0n);
      return item.basePriceXof + sideDelta + addonsDelta;
    }
    const sizeDelta = SIZES.find((s) => s.id === sizeId)?.deltaXof ?? 0n;
    const addonsDelta = selectedDrinkAddons.reduce((acc, id) => {
      const addon = ADDONS.find((a) => a.id === id);
      return acc + (addon?.priceXof ?? 0n);
    }, 0n);
    return item.basePriceXof + sizeDelta + addonsDelta;
  }, [item, sideId, selectedDishAddons, sizeId, selectedDrinkAddons]);

  if (!item) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#FAF7F2] p-6 text-center text-neutral-900">
        <h1 className="font-serif text-3xl font-bold">Article introuvable</h1>
        <p className="text-sm text-neutral-600">
          Ce plat ou cette boisson n’est plus disponible à cette adresse.
        </p>
        <Link
          href="/menu"
          className="rounded-full bg-[#C2185B] px-6 py-3 text-xs font-bold text-white transition hover:bg-[#a0144b]"
        >
          Retour au menu
        </Link>
      </div>
    );
  }

  const { theme } = item;
  const isFav = favoriteIds.includes(item.id);

  function handleToggleFavorite() {
    if (!item) return;
    const adding = !favoriteIds.includes(item.id);
    toggleFavorite(item.id);
    pushToast({
      tone: 'info',
      title: adding ? 'Ajouté aux favoris' : 'Retiré des favoris',
      description: item.name,
    });
  }

  function handleToggleStockAlert() {
    if (!item) return;
    const exists = stockAlerts.includes(item.id);
    const next = exists
      ? stockAlerts.filter((id) => id !== item.id)
      : [...stockAlerts, item.id];
    setStockAlerts(next);
    try {
      window.localStorage.setItem('trd-stock-alerts', JSON.stringify(next));
    } catch {
      /* stockage indisponible */
    }
    pushToast({
      tone: exists ? 'info' : 'success',
      title: exists ? 'Alerte désactivée' : 'Alerte disponibilité activée',
      description: exists
        ? `Vous ne serez plus notifié pour ${item.name}.`
        : `${item.name} est mémorisé sur cet appareil.`,
    });
  }

  function handleAddToCart() {
    if (!item || !item.available || btnState !== 'idle') return;
    setBtnState('adding');
    triggerFlyToCart(addBtnRef.current);

    const sideLabel = SIDES.find((s) => s.id === sideId)?.label ?? sideId;
    window.setTimeout(() => {
      addLine({
        itemId: item.id,
        slug: item.slug,
        name: item.name,
        symbol: item.symbol,
        themeBg: theme.bg,
        size: isDish ? sideLabel : sizeId,
        sweetness: isDish ? `Épices : ${spice}` : sweetness,
        ice: isDish ? `Sauce : ${sauce}` : ice,
        addons: isDish ? selectedDishAddons : selectedDrinkAddons,
        unitPriceXof,
        quantity: qty,
      });
      setBtnState('done');
      pushToast({
        tone: 'success',
        title: 'Ajouté au panier',
        description: `${qty} × ${item.name} (${formatXof(unitPriceXof * BigInt(qty))})`,
      });
      window.setTimeout(() => setBtnState('idle'), 1400);
    }, 320);
  }

  return (
    <div
      className="relative min-h-screen overflow-hidden text-white transition-colors duration-700"
      style={{
        background: `radial-gradient(circle at 48% 40%, ${theme.bgLight} 0%, ${theme.bg} 55%, ${theme.bgDark} 100%)`,
      }}
    >
      {/* Ambient mood: icy bubbles for drinks, warm smoke & spice embers for dishes */}
      <AmbientMoodEffect kind={item.kind} />

      {/* Large editorial watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 select-none text-center font-black uppercase leading-none tracking-[0.14em] text-[22vw] md:text-[16vw]"
        style={{ color: theme.watermark }}
      >
        {item.watermarkWord}
      </div>

      {/* Floating glass header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/20 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-10">
          <div className="flex items-center gap-3">
            <Link
              href="/menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
              aria-label="Retour à la carte"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link href="/" className="text-xs font-bold tracking-widest uppercase">
              Triple R Délices
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <ExpandingSearchBar dark />
            <Link
              href="/cart"
              data-cart-target="true"
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-neutral-950 shadow-md transition hover:scale-[1.03] active:scale-95"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panier</span>
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C2185B] px-1 text-[10px] text-white">
                {cartCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Focused 3-column single-product showcase (no carousel, no category pills) */}
      <main
        id="contenu-principal"
        className="relative z-10 mx-auto flex min-h-[calc(100vh-72px)] max-w-7xl items-center px-5 py-10 md:px-10 lg:py-14"
      >
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Left: Enlarged product title & details */}
          <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:col-span-4 lg:items-start lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wider uppercase">
                {item.category}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${
                  item.available
                    ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                    : 'border-amber-300/45 bg-amber-500/25 text-amber-100'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    item.available ? 'bg-emerald-300' : 'bg-amber-300'
                  }`}
                />
                <span>{item.available ? 'Disponible' : 'Indisponible'}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium">
                <Clock className="h-3.5 w-3.5" />
                <span>~{item.prepTimeMin} min</span>
              </span>
              <DishReviewsDrawer itemId={item.id} itemName={item.name} theme={theme} />
            </div>

            <h1 className="mt-4 font-serif text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              {item.name}
            </h1>

            <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">
              {item.description}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2 lg:justify-start">
              {item.ingredients.map((ing) => (
                <span
                  key={ing}
                  className="rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-medium"
                >
                  {ing}
                </span>
              ))}
            </div>

            <div className="mt-7 flex items-baseline gap-2.5">
              <span className="text-xs font-semibold text-white/75">À partir de</span>
              <span className="text-3xl font-black tracking-tight sm:text-4xl">
                {formatXof(item.basePriceXof)}
              </span>
            </div>
          </div>

          {/* Center: Large sharp circular product photo */}
          <div className="order-1 flex flex-col items-center lg:order-2 lg:col-span-4">
            <div className="group relative flex h-[310px] w-[310px] items-center justify-center sm:h-[400px] sm:w-[400px] lg:h-[430px] lg:w-[430px]">
              <div
                aria-hidden="true"
                className="absolute inset-2 rounded-full blur-3xl"
                style={{ backgroundColor: theme.glow }}
              />
              <div
                className="relative h-72 w-72 overflow-hidden rounded-full border-2 shadow-2xl sm:h-96 sm:w-96 lg:h-[400px] lg:w-[400px]"
                style={{
                  borderColor: theme.glassBorder,
                  boxShadow: `0 32px 90px rgba(0,0,0,0.52), 0 0 70px ${theme.glow}`,
                }}
              >
                <Image
                  src={item.image}
                  alt={item.name}
                  fill
                  priority
                  quality={95}
                  sizes="(max-width: 640px) 288px, (max-width: 1024px) 384px, 400px"
                  className="animate-subtle-reveal object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
              </div>

              <button
                type="button"
                onClick={handleToggleFavorite}
                aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                aria-pressed={isFav}
                className="absolute right-6 top-6 flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/45 backdrop-blur-md transition hover:scale-110 active:scale-95"
              >
                <Heart
                  className={`h-5 w-5 transition-colors ${
                    isFav ? 'fill-[#E91E63] text-[#E91E63]' : 'text-white'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Right: Glassmorphic Customization Panel */}
          <aside
            className="order-3 rounded-3xl border p-6 shadow-2xl backdrop-blur-xl lg:col-span-4"
            style={{
              backgroundColor: theme.glassBg,
              borderColor: theme.glassBorder,
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs font-black tracking-[0.18em] uppercase">
                {isDish ? 'Composer votre assiette' : 'Personnaliser la boisson'}
              </h2>
              <span className="text-[11px] font-medium text-white/70">Prix démo</span>
            </div>

            {isDish ? (
              <>
                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/80">
                    Accompagnement
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {SIDES.map((s) => {
                      const active = sideId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSideId(s.id)}
                          className="rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.9)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          <div>{s.label}</div>
                          {s.deltaXof > 0n && (
                            <div className="text-[10px] opacity-80">
                              +{formatXof(s.deltaXof)}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/80">
                    Niveau d’épices
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SPICE_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpice(lvl)}
                        className="rounded-lg border py-1.5 text-xs font-bold transition-all"
                        style={
                          spice === lvl
                            ? {
                                backgroundColor: theme.accent,
                                color: theme.accentText,
                                borderColor: theme.accent,
                              }
                            : {
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                color: 'rgba(255,255,255,0.85)',
                                borderColor: 'rgba(255,255,255,0.16)',
                              }
                        }
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/80">
                    Sauce au choix
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SAUCES.map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setSauce(sc)}
                        className="rounded-lg border py-1.5 text-xs font-semibold transition-all"
                        style={
                          sauce === sc
                            ? {
                                backgroundColor: theme.accent,
                                color: theme.accentText,
                                borderColor: theme.accent,
                              }
                            : {
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                color: 'rgba(255,255,255,0.85)',
                                borderColor: 'rgba(255,255,255,0.16)',
                              }
                        }
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-white/80">Suppléments</p>
                  {DISH_ADDONS.map((addon) => {
                    const checked = selectedDishAddons.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() =>
                          setSelectedDishAddons((prev) =>
                            prev.includes(addon.id)
                              ? prev.filter((x) => x !== addon.id)
                              : [...prev, addon.id],
                          )
                        }
                        className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs transition hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded border"
                            style={
                              checked
                                ? {
                                    backgroundColor: theme.accent,
                                    color: theme.accentText,
                                    borderColor: theme.accent,
                                  }
                                : { borderColor: 'rgba(255,255,255,0.4)' }
                            }
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span className="font-medium">{addon.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-white/80">
                          +{formatXof(addon.priceXof)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="mb-3.5">
                  <p className="mb-2 text-[11px] font-semibold text-white/80">Taille</p>
                  <div className="grid grid-cols-3 gap-2">
                    {SIZES.map((s) => {
                      const active = sizeId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSizeId(s.id)}
                          className="rounded-xl border px-2 py-2 text-center transition-all"
                          style={
                            active
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.85)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          <div className="text-xs font-extrabold">{s.label}</div>
                          <div className="text-[10px] opacity-80">{s.volume}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-3.5 grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-white/80">Sucre</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SWEETNESS_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setSweetness(lvl)}
                          className="rounded-lg border py-1.5 text-[11px] font-bold transition-all"
                          style={
                            sweetness === lvl
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.85)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-[11px] font-semibold text-white/80">Glaçons</p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {ICE_LEVELS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setIce(lvl)}
                          className="rounded-lg border py-1 text-[11px] font-bold transition-all"
                          style={
                            ice === lvl
                              ? {
                                  backgroundColor: theme.accent,
                                  color: theme.accentText,
                                  borderColor: theme.accent,
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.06)',
                                  color: 'rgba(255,255,255,0.85)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                }
                          }
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mb-5 space-y-1.5">
                  <p className="text-[11px] font-semibold text-white/80">
                    Touches fraîches
                  </p>
                  {ADDONS.map((addon) => {
                    const checked = selectedDrinkAddons.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        onClick={() =>
                          setSelectedDrinkAddons((prev) =>
                            prev.includes(addon.id)
                              ? prev.filter((x) => x !== addon.id)
                              : [...prev, addon.id],
                          )
                        }
                        className="flex w-full items-center justify-between rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs transition hover:bg-white/10"
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="flex h-4 w-4 items-center justify-center rounded border"
                            style={
                              checked
                                ? {
                                    backgroundColor: theme.accent,
                                    color: theme.accentText,
                                    borderColor: theme.accent,
                                  }
                                : { borderColor: 'rgba(255,255,255,0.4)' }
                            }
                          >
                            {checked && <Check className="h-3 w-3" />}
                          </span>
                          <span className="font-medium">{addon.label}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-white/80">
                          +{formatXof(addon.priceXof)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <div className="flex items-center gap-2.5">
              {item.available ? (
                <>
                  <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2 py-1.5">
                    <button
                      type="button"
                      aria-label="Diminuer la quantité"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-4 text-center text-xs font-bold">{qty}</span>
                    <button
                      type="button"
                      aria-label="Augmenter la quantité"
                      onClick={() => setQty((q) => q + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <motion.button
                    ref={addBtnRef}
                    type="button"
                    layout
                    onClick={handleAddToCart}
                    disabled={btnState === 'adding'}
                    className="flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-extrabold tracking-wide uppercase shadow-lg transition-colors duration-300 active:scale-95"
                    style={{
                      backgroundColor: btnState === 'done' ? '#15803d' : theme.accent,
                      color: btnState === 'done' ? '#ffffff' : theme.accentText,
                    }}
                  >
                    {btnState === 'adding' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : btnState === 'done' ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Ajouté</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>Ajouter · {formatXof(unitPriceXof * BigInt(qty))}</span>
                      </>
                    )}
                  </motion.button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleStockAlert}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full border border-amber-200/60 bg-amber-500/25 px-4 py-3 text-xs font-bold text-amber-50 backdrop-blur-md transition hover:bg-amber-500/35"
                >
                  <Bell className="h-4 w-4" />
                  <span>
                    {stockAlerts.includes(item.id)
                      ? 'Alerte disponibilité activée'
                      : 'Me prévenir au retour en stock'}
                  </span>
                </button>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
