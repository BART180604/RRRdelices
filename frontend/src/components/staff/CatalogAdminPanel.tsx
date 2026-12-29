"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Plus, RefreshCw, Save, Tags, Trash2, Upload } from "lucide-react";
import { fetchStaffApi, StaffApiError } from "@/lib/staff-session";
import { uploadCatalogImage } from "@/lib/cloudinary-upload";

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  position: number;
  description: string | null;
  isActive: boolean;
}

interface AdminOption {
  id: string;
  name: string;
  priceDeltaXof: string;
  isAvailable: boolean;
  position: number;
}

interface AdminOptionGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  isRequired: boolean;
  position: number;
  options: AdminOption[];
}

interface AdminProduct {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  basePriceXof: string;
  isActive: boolean;
  isAvailable: boolean;
  position: number;
  description: string | null;
  imageUrl: string | null;
  images?: Array<{ id: string; url: string; position: number }>;
  category: Pick<AdminCategory, "id" | "name" | "slug" | "isActive">;
  optionGroups: AdminOptionGroup[];
}

const MAX_PRODUCT_IMAGES = 6;

const LOCAL_GALLERY_IMAGES = [
  { label: "Bissap", url: "/images/dish-bissap.jpg" },
  { label: "Mangue", url: "/images/dish-mango.jpg" },
  { label: "Chocolat", url: "/images/dish-chocolate.jpg" },
  { label: "Myrtille", url: "/images/dish-blueberry.jpg" },
  { label: "Matcha", url: "/images/dish-matcha.jpg" },
  { label: "Festin", url: "/images/hero-feast.jpg" },
] as const;

const OPTION_GROUP_PRESETS = [
  { label: "Accompagnement (optionnel)", name: "Accompagnement", min: 0, max: 2, required: false },
  { label: "Accompagnement (obligatoire)", name: "Accompagnement", min: 1, max: 1, required: true },
  { label: "Suppléments", name: "Suppléments", min: 0, max: 5, required: false },
  { label: "Sans… (retraits)", name: "Retirer des ingrédients", min: 0, max: 5, required: false },
  { label: "Taille / Portion", name: "Taille", min: 1, max: 1, required: true },
] as const;

function formatGroupRule(group: Pick<AdminOptionGroup, "minSelect" | "maxSelect" | "isRequired">): string {
  const min = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;
  const max = group.maxSelect;
  if (group.isRequired) {
    if (min === max) return `Obligatoire · ${min} choix`;
    return `Obligatoire · ${min} à ${max} choix`;
  }
  if (min === 0 && max === 1) return "Optionnel · 1 choix max";
  if (min === 0) return `Optionnel · jusqu’à ${max} choix`;
  return `Optionnel · ${min} à ${max} choix`;
}

interface CatalogAdminPanelProps {
  canUpdateAvailability: boolean;
}

function errorText(error: unknown): string {
  if (error instanceof StaffApiError && error.status === 403) {
    return "Votre compte ne dispose pas de la permission nécessaire.";
  }
  return error instanceof Error
    ? error.message
    : "La modification n’a pas abouti.";
}

function slugFromName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function SectionHeading({
  eyebrow,
  title,
}: {
  eyebrow: string;
  title: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold tracking-[0.18em] text-[#FFE0B8] uppercase">
        {eyebrow}
      </p>
      <h3 className="mt-1 font-serif text-2xl font-semibold">{title}</h3>
    </div>
  );
}

export function CatalogAdminPanel({
  canUpdateAvailability,
}: CatalogAdminPanelProps) {
  const queryClient = useQueryClient();
  const categoriesQuery = useQuery({
    queryKey: ["staff", "catalog", "categories"],
    queryFn: () => fetchStaffApi<AdminCategory[]>("/admin/catalog/categories"),
    retry: false,
  });
  const productsQuery = useQuery({
    queryKey: ["staff", "catalog", "products"],
    queryFn: () => fetchStaffApi<AdminProduct[]>("/admin/catalog/products"),
    retry: false,
  });

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );
  const products = useMemo(
    () => productsQuery.data ?? [],
    [productsQuery.data],
  );

  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [categoryPosition, setCategoryPosition] = useState("0");
  const [categoryDescription, setCategoryDescription] = useState("");

  const [selectedProductId, setSelectedProductId] = useState("");
  const [productCategoryId, setProductCategoryId] = useState("");
  const [productName, setProductName] = useState("");
  const [productSlug, setProductSlug] = useState("");
  const [productPosition, setProductPosition] = useState("0");
  const [productPrice, setProductPrice] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [productImageUrl, setProductImageUrl] = useState("");
  const [productImages, setProductImages] = useState<string[]>([]);
  const [productIsActive, setProductIsActive] = useState(true);
  const [uploadRightsConfirmed, setUploadRightsConfirmed] = useState(false);
  const [uploadNoPersonalData, setUploadNoPersonalData] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupMin, setNewGroupMin] = useState("0");
  const [newGroupMax, setNewGroupMax] = useState("1");
  const [newGroupRequired, setNewGroupRequired] = useState(false);

  const [newOptionByGroup, setNewOptionByGroup] = useState<
    Record<string, { name: string; priceDeltaXof: string; position: string }>
  >({});

  const selectedProduct =
    products.find((product) => product.id === selectedProductId) ?? null;
  const selectedCategory = categories.find(
    (category) => category.id === selectedCategoryId,
  );
  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories],
  );

  useEffect(() => {
    if (!selectedCategory) {
      setCategoryName("");
      setCategorySlug("");
      setCategoryPosition("0");
      setCategoryDescription("");
      return;
    }
    setCategoryName(selectedCategory.name);
    setCategorySlug(selectedCategory.slug);
    setCategoryPosition(String(selectedCategory.position));
    setCategoryDescription(selectedCategory.description ?? "");
  }, [selectedCategory]);

  useEffect(() => {
    if (!selectedProduct) {
      setProductName("");
      setProductSlug("");
      setProductPosition("0");
      setProductPrice("");
      setProductDescription("");
      setProductImageUrl("");
      setProductImages([]);
      setProductIsActive(true);
      setImageUploadError(null);
      return;
    }
    setProductCategoryId(selectedProduct.categoryId);
    setProductName(selectedProduct.name);
    setProductSlug(selectedProduct.slug);
    setProductPosition(String(selectedProduct.position));
    setProductPrice(selectedProduct.basePriceXof);
    setProductDescription(selectedProduct.description ?? "");
    const existingGallery =
      selectedProduct.images && selectedProduct.images.length > 0
        ? selectedProduct.images.map((image) => image.url)
        : selectedProduct.imageUrl
          ? [selectedProduct.imageUrl]
          : [];
    setProductImages(existingGallery);
    setProductImageUrl("");
    setProductIsActive(selectedProduct.isActive);
    setImageUploadError(null);
  }, [selectedProduct]);

  useEffect(() => {
    if (!productCategoryId && activeCategories.length > 0) {
      setProductCategoryId(activeCategories[0].id);
    }
  }, [activeCategories, productCategoryId]);

  async function runAction(
    actionId: string,
    successMessage: string,
    action: () => Promise<unknown>,
  ): Promise<boolean> {
    setPendingAction(actionId);
    setError(null);
    setNotice(null);
    try {
      await action();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["staff", "catalog"] }),
        queryClient.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
      setNotice(successMessage);
      return true;
    } catch (actionError) {
      setError(errorText(actionError));
      return false;
    } finally {
      setPendingAction(null);
    }
  }

  function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = {
      name: categoryName.trim(),
      slug: categorySlug.trim(),
      position: Number(categoryPosition),
      description: categoryDescription.trim() || null,
    };
    void runAction(
      "category",
      selectedCategoryId ? "Catégorie mise à jour." : "Catégorie créée.",
      () =>
        fetchStaffApi(
          selectedCategoryId
            ? `/admin/catalog/categories/${encodeURIComponent(selectedCategoryId)}`
            : "/admin/catalog/categories",
          {
            method: selectedCategoryId ? "PATCH" : "POST",
            body: JSON.stringify(body),
          },
        ),
    ).then((succeeded) => {
      if (succeeded && !selectedCategoryId) {
        setCategoryName("");
        setCategorySlug("");
        setCategoryPosition("0");
        setCategoryDescription("");
      }
    });
  }

  function addImageToGallery(url: string) {
    const trimmed = url.trim();
    if (!trimmed) return;
    setImageUploadError(null);
    setProductImages((current) => {
      if (current.includes(trimmed)) return current;
      if (current.length >= MAX_PRODUCT_IMAGES) {
        setImageUploadError(`Maximum ${MAX_PRODUCT_IMAGES} images par plat.`);
        return current;
      }
      return [...current, trimmed];
    });
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (productImages.length >= MAX_PRODUCT_IMAGES) {
      setImageUploadError(`Maximum ${MAX_PRODUCT_IMAGES} images par plat.`);
      return;
    }
    setImageUploadError(null);
    setIsUploadingImage(true);
    try {
      const result = await uploadCatalogImage(file, {
        rightsConfirmed: uploadRightsConfirmed,
        noPersonalDataConfirmed: uploadNoPersonalData,
      });
      addImageToGallery(result.secureUrl);
      setNotice("Image ajoutée à la galerie. Pensez à enregistrer le produit.");
    } catch (uploadError) {
      setImageUploadError(
        uploadError instanceof Error
          ? uploadError.message
          : "Échec de l’import de l’image.",
      );
    } finally {
      setIsUploadingImage(false);
    }
  }

  function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const gallery = productImages;
    const body = {
      categoryId: productCategoryId,
      name: productName.trim(),
      slug: productSlug.trim(),
      basePriceXof: productPrice,
      position: Number(productPosition),
      description: productDescription.trim() || null,
      imageUrl: gallery[0] ?? null,
      images: gallery,
      ...(selectedProduct && selectedProduct.isActive !== productIsActive
        ? { isActive: productIsActive }
        : {}),
    };
    void runAction(
      "product",
      selectedProductId ? "Produit mis à jour." : "Produit créé.",
      () =>
        fetchStaffApi(
          selectedProductId
            ? `/admin/catalog/products/${encodeURIComponent(selectedProductId)}`
            : "/admin/catalog/products",
          {
            method: selectedProductId ? "PATCH" : "POST",
            body: JSON.stringify(body),
          },
        ),
    ).then((succeeded) => {
      if (succeeded && !selectedProductId) {
        setProductName("");
        setProductSlug("");
        setProductPosition("0");
        setProductPrice("");
        setProductDescription("");
        setProductImageUrl("");
        setProductImages([]);
      }
    });
  }

  function submitOptionGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProduct) return;
    void runAction("group-create", "Groupe d’options créé.", () =>
      fetchStaffApi(
        `/admin/catalog/products/${encodeURIComponent(selectedProduct.id)}/options/groups`,
        {
          method: "POST",
          body: JSON.stringify({
            name: newGroupName.trim(),
            minSelect: Number(newGroupMin),
            maxSelect: Number(newGroupMax),
            position: selectedProduct.optionGroups.length,
            isRequired: newGroupRequired,
          }),
        },
      ),
    ).then((succeeded) => {
      if (!succeeded) return;
      setNewGroupName("");
      setNewGroupMin("0");
      setNewGroupMax("1");
      setNewGroupRequired(false);
    });
  }

  function submitGroup(
    group: AdminOptionGroup,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!selectedProduct) return;
    const form = new FormData(event.currentTarget);
    void runAction(`group:${group.id}`, "Groupe d’options mis à jour.", () =>
      fetchStaffApi(
        `/admin/catalog/products/${encodeURIComponent(selectedProduct.id)}/options/groups/${encodeURIComponent(group.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: String(form.get("name")).trim(),
            minSelect: Number(form.get("minSelect")),
            maxSelect: Number(form.get("maxSelect")),
            position: Number(form.get("position")),
            isRequired: form.get("isRequired") === "on",
          }),
        },
      ),
    );
  }

  function submitNewOption(
    group: AdminOptionGroup,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!selectedProduct) return;
    const draft = newOptionByGroup[group.id] ?? {
      name: "",
      priceDeltaXof: "0",
      position: String(group.options.length),
    };
    void runAction(`option-create:${group.id}`, "Option ajoutée.", () =>
      fetchStaffApi(
        `/admin/catalog/products/${encodeURIComponent(selectedProduct.id)}/options/groups/${encodeURIComponent(group.id)}/options`,
        {
          method: "POST",
          body: JSON.stringify({
            name: draft.name.trim(),
            priceDeltaXof: draft.priceDeltaXof,
            position: Number(draft.position),
          }),
        },
      ),
    ).then((succeeded) => {
      if (!succeeded) return;
      setNewOptionByGroup((current) => ({
        ...current,
        [group.id]: {
          name: "",
          priceDeltaXof: "0",
          position: String(group.options.length + 1),
        },
      }));
    });
  }

  function updateOption(
    group: AdminOptionGroup,
    option: AdminOption,
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!selectedProduct) return;
    void runAction(`option:${option.id}`, "Option mise à jour.", () =>
      fetchStaffApi(
        `/admin/catalog/products/${encodeURIComponent(selectedProduct.id)}/options/groups/${encodeURIComponent(group.id)}/options/${encodeURIComponent(option.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: String(form.get("name")).trim(),
            priceDeltaXof: String(form.get("priceDeltaXof")),
            position: Number(form.get("position")),
            isAvailable: form.get("isAvailable") === "on",
          }),
        },
      ),
    );
  }

  const isPending = Boolean(pendingAction);
  const loadError = categoriesQuery.error ?? productsQuery.error;
  const isLoading = categoriesQuery.isPending || productsQuery.isPending;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-[2rem] border border-white/10 bg-white/[0.05] p-6 shadow-xl backdrop-blur-xl">
        <SectionHeading
          eyebrow="Catalogue · accès réservé"
          title="La carte, à votre façon."
        />
        <button
          type="button"
          onClick={() =>
            void Promise.all([
              categoriesQuery.refetch(),
              productsQuery.refetch(),
            ])
          }
          aria-label="Actualiser le catalogue"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/65 transition hover:bg-white/10"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200/20 bg-red-950/25 p-3 text-xs text-red-100"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200/20 bg-emerald-950/20 p-3 text-xs text-emerald-100"
        >
          {notice}
        </p>
      )}
      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200/20 bg-red-950/25 p-5 text-sm"
        >
          {errorText(loadError)}
        </div>
      )}
      {isLoading ? (
        <div
          role="status"
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-sm text-white/55"
        >
          <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Chargement du
          catalogue…
        </div>
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
            <section className="space-y-5 rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <SectionHeading eyebrow="Organisation" title="Catégories" />
              <div className="space-y-2">
                {categories.map((category) => (
                  <div
                    key={category.id}
                    className={`flex items-center gap-2 rounded-xl border p-3 ${category.id === selectedCategoryId ? "border-[#FFE0B8]/35 bg-[#FFE0B8]/[0.07]" : "border-white/10 bg-black/10"}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId(category.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span className="block truncate text-xs font-bold">
                        {category.name}
                      </span>
                      <span className="mt-1 block truncate text-[10px] text-white/45">
                        {category.slug}
                      </span>
                    </button>
                    <span
                      className={`rounded-full border px-2 py-1 text-[9px] ${category.isActive ? "border-emerald-200/20 text-emerald-100" : "border-white/10 text-white/45"}`}
                    >
                      {category.isActive ? "Publiée" : "Masquée"}
                    </span>
                  </div>
                ))}
                {categories.length === 0 && (
                  <p className="text-xs text-white/50">
                    Aucune catégorie. Créez-en une pour commencer.
                  </p>
                )}
              </div>

              <form
                onSubmit={submitCategory}
                className="space-y-3 border-t border-white/10 pt-5"
              >
                <h4 className="text-xs font-bold text-[#FFE0B8]">
                  {selectedCategory
                    ? "Modifier la catégorie"
                    : "Nouvelle catégorie"}
                </h4>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">Nom</span>
                  <input
                    required
                    maxLength={120}
                    value={categoryName}
                    onChange={(event) => {
                      const nextName = event.target.value;
                      setCategoryName(nextName);
                      if (!selectedCategory)
                        setCategorySlug(slugFromName(nextName));
                    }}
                    className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">
                    Slug · minuscules et tirets
                  </span>
                  <input
                    required
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    maxLength={120}
                    value={categorySlug}
                    onChange={(event) => setCategorySlug(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-white/55">Position</span>
                    <input
                      type="number"
                      min="0"
                      max="2147483647"
                      required
                      value={categoryPosition}
                      onChange={(event) =>
                        setCategoryPosition(event.target.value)
                      }
                      className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                    />
                  </label>
                  {selectedCategory && (
                    <label className="flex items-center gap-2 self-end pb-2 text-xs text-white/75">
                      <input
                        type="checkbox"
                        checked={selectedCategory.isActive}
                        onChange={(event) => {
                          const nextActive = event.target.checked;
                          void runAction(
                            `category-active:${selectedCategory.id}`,
                            "Visibilité de la catégorie mise à jour.",
                            () =>
                              fetchStaffApi(
                                `/admin/catalog/categories/${encodeURIComponent(selectedCategory.id)}`,
                                {
                                  method: "PATCH",
                                  body: JSON.stringify({
                                    isActive: nextActive,
                                  }),
                                },
                              ),
                          );
                        }}
                      />
                      Visible sur le site
                    </label>
                  )}
                </div>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">
                    Description · facultative
                  </span>
                  <textarea
                    maxLength={2000}
                    value={categoryDescription}
                    onChange={(event) =>
                      setCategoryDescription(event.target.value)
                    }
                    rows={2}
                    className="w-full resize-y rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-2 rounded-full bg-[#FFE0B8] px-4 py-2.5 text-[10px] font-extrabold text-[#2E140B] disabled:opacity-50"
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    {selectedCategory ? "Enregistrer" : "Créer la catégorie"}
                  </button>
                  {selectedCategory && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId("")}
                      className="rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold text-white/65"
                    >
                      Nouveau
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="space-y-5 rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <SectionHeading
                  eyebrow={`Carte · ${products.length} produit(s)`}
                  title="Produits"
                />
                <button
                  type="button"
                  onClick={() => setSelectedProductId("")}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-2 text-[10px] font-bold text-white/70 hover:bg-white/5"
                >
                  <Plus className="h-3.5 w-3.5" /> Nouveau
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {products.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => setSelectedProductId(product.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${product.id === selectedProductId ? "border-[#FFE0B8]/35 bg-[#FFE0B8]/[0.07]" : "border-white/10 bg-black/10 hover:bg-white/[0.04]"}`}
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/25">
                      {product.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-white/25">
                          <ImagePlus className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-bold">
                        {product.name}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[9px] text-white/50">
                        {product.category.name}
                        <span>{product.basePriceXof} franc CFA</span>
                        {!product.isActive && (
                          <span className="text-amber-100">Masqué</span>
                        )}
                        {product.isActive && !product.isAvailable && (
                          <span className="text-amber-100">Indisponible</span>
                        )}
                        {!product.imageUrl && (
                          <span className="text-amber-200/75">Sans photo</span>
                        )}
                      </span>
                    </div>
                  </button>
                ))}
                {products.length === 0 && (
                  <p className="text-xs text-white/50">
                    Aucun produit. Sélectionnez une catégorie puis créez le
                    premier article.
                  </p>
                )}
              </div>

              <form
                onSubmit={submitProduct}
                className="space-y-3 border-t border-white/10 pt-5"
              >
                <h4 className="text-xs font-bold text-[#FFE0B8]">
                  {selectedProduct ? "Modifier le produit" : "Nouveau produit"}
                </h4>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">Nom</span>
                  <input
                    required
                    maxLength={120}
                    value={productName}
                    onChange={(event) => {
                      const nextName = event.target.value;
                      setProductName(nextName);
                      if (!selectedProduct)
                        setProductSlug(slugFromName(nextName));
                    }}
                    className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-white/55">Catégorie</span>
                    <select
                      required
                      value={productCategoryId}
                      onChange={(event) =>
                        setProductCategoryId(event.target.value)
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#24171A] px-3 py-2.5 text-xs outline-none"
                      disabled={activeCategories.length === 0}
                    >
                      {activeCategories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-white/55">
                      Prix entier en francs CFA
                    </span>
                    <input
                      required
                      pattern="[0-9]+"
                      inputMode="numeric"
                      value={productPrice}
                      onChange={(event) => setProductPrice(event.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                    />
                  </label>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[10px] text-white/55">Slug</span>
                    <input
                      required
                      pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                      maxLength={120}
                      value={productSlug}
                      onChange={(event) => setProductSlug(event.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] text-white/55">Position</span>
                    <input
                      type="number"
                      min="0"
                      max="2147483647"
                      required
                      value={productPosition}
                      onChange={(event) =>
                        setProductPosition(event.target.value)
                      }
                      className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">
                    Description · facultative
                  </span>
                  <textarea
                    maxLength={2000}
                    value={productDescription}
                    onChange={(event) =>
                      setProductDescription(event.target.value)
                    }
                    rows={2}
                    className="w-full resize-y rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                  />
                </label>

                <div className="space-y-3 rounded-2xl border border-white/10 bg-black/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold tracking-[0.14em] text-[#FFE0B8] uppercase">
                        Galerie du plat · {productImages.length}/{MAX_PRODUCT_IMAGES}
                      </p>
                      <p className="text-[10px] text-white/50">
                        La 1re image sert de couverture dans l’arc du carrousel. Les suivantes s’affichent en sélecteur photo sur le plat actif.
                      </p>
                    </div>
                  </div>

                  {productImages.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {productImages.map((imgUrl, index) => (
                        <div
                          key={`${imgUrl}-${index}`}
                          className={`group relative overflow-hidden rounded-xl border bg-black/30 ${
                            index === 0 ? "border-[#FFE0B8]/60" : "border-white/10"
                          }`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imgUrl}
                            alt={`${productName || "Plat"} ${index + 1}`}
                            className="h-24 w-full object-cover"
                          />
                          {index === 0 && (
                            <span className="absolute left-1.5 top-1.5 rounded-full bg-[#FFE0B8] px-2 py-0.5 text-[8px] font-extrabold text-[#2E140B]">
                              Couverture
                            </span>
                          )}
                          <div className="flex items-center justify-between gap-1 bg-black/65 px-2 py-1 text-[9px]">
                            {index > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setProductImages((current) => {
                                    const next = current.filter((u) => u !== imgUrl);
                                    return [imgUrl, ...next];
                                  })
                                }
                                className="text-[#FFE0B8] hover:underline"
                              >
                                Couverture
                              </button>
                            ) : (
                              <span className="text-white/45">#1</span>
                            )}
                            <button
                              type="button"
                              aria-label={`Retirer l’image ${index + 1}`}
                              onClick={() =>
                                setProductImages((current) =>
                                  current.filter((_, i) => i !== index),
                                )
                              }
                              className="text-red-200/80 hover:text-red-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex h-20 items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 text-[10px] text-white/40">
                      <ImagePlus className="h-4 w-4" /> Aucune image pour ce plat
                    </div>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      maxLength={2048}
                      value={productImageUrl}
                      onChange={(event) => setProductImageUrl(event.target.value)}
                      placeholder="/images/dish-mango.jpg ou URL Cloudinary HTTPS"
                      className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs outline-none focus:border-[#FFE0B8]/40"
                    />
                    <button
                      type="button"
                      disabled={
                        !productImageUrl.trim() ||
                        productImages.length >= MAX_PRODUCT_IMAGES
                      }
                      onClick={() => {
                        addImageToGallery(productImageUrl);
                        setProductImageUrl("");
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 px-3.5 py-2 text-[10px] font-bold text-white/85 hover:bg-white/10 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" /> Ajouter l’URL
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[9px] text-white/45">
                      Ajout rapide (galerie locale)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {LOCAL_GALLERY_IMAGES.map((img) => {
                        const selected = productImages.includes(img.url);
                        return (
                          <button
                            key={img.url}
                            type="button"
                            onClick={() => addImageToGallery(img.url)}
                            className={`flex items-center gap-1.5 rounded-lg border p-1 pr-2 text-[9px] transition ${
                              selected
                                ? "border-[#FFE0B8]/60 bg-[#FFE0B8]/15 text-[#FFE0B8]"
                                : "border-white/10 bg-white/[0.03] text-white/65 hover:bg-white/10"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.url}
                              alt={img.label}
                              className="h-6 w-6 rounded object-cover"
                            />
                            {img.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <div className="flex flex-wrap gap-3 text-[10px] text-white/65">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={uploadRightsConfirmed}
                          onChange={(event) =>
                            setUploadRightsConfirmed(event.target.checked)
                          }
                        />
                        Droits d’utilisation confirmés
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={uploadNoPersonalData}
                          onChange={(event) =>
                            setUploadNoPersonalData(event.target.checked)
                          }
                        />
                        Aucune donnée personnelle visible
                      </label>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-2 text-[10px] font-bold text-white/80 transition hover:bg-white/10">
                      {isUploadingImage ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {isUploadingImage ? "Envoi en cours…" : "Importer une image"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={isUploadingImage}
                        onChange={(event) => void handleImageUpload(event)}
                        className="sr-only"
                      />
                    </label>
                    {imageUploadError && (
                      <p role="alert" className="text-[10px] text-red-200">
                        {imageUploadError}
                      </p>
                    )}
                  </div>
                </div>
                {selectedProduct && (
                  <div className="flex flex-wrap gap-4 text-xs text-white/70">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={productIsActive}
                        onChange={(event) =>
                          setProductIsActive(event.target.checked)
                        }
                      />{" "}
                      Publié au catalogue
                    </label>
                    {canUpdateAvailability && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          void runAction(
                            "availability",
                            "Disponibilité mise à jour.",
                            () =>
                              fetchStaffApi(
                                `/admin/catalog/products/${encodeURIComponent(selectedProduct.id)}/availability`,
                                {
                                  method: "POST",
                                  body: JSON.stringify({
                                    isAvailable: !selectedProduct.isAvailable,
                                  }),
                                },
                              ),
                          )
                        }
                        className="rounded-full border border-white/15 px-3 py-1.5 text-[10px] font-bold hover:bg-white/5"
                      >
                        Marquer comme{" "}
                        {selectedProduct.isAvailable
                          ? "indisponible"
                          : "disponible"}
                      </button>
                    )}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isPending || activeCategories.length === 0}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FFE0B8] px-4 py-2.5 text-[10px] font-extrabold text-[#2E140B] disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {selectedProduct
                    ? "Enregistrer les modifications"
                    : "Créer le produit"}
                </button>
              </form>
            </section>
          </div>

          {selectedProduct && (
            <section className="space-y-5 rounded-[2rem] border border-white/10 bg-white/[0.04] p-5 sm:p-6">
              <div className="space-y-2">
                <SectionHeading
                  eyebrow="Personnalisation · accompagnements, retraits & suppléments"
                  title={`Options · ${selectedProduct.name}`}
                />
                <p className="text-[11px] text-white/55">
                  Définissez ici les accompagnements, suppléments payants ou retraits d’ingrédients (« Sans oignon », etc.). Mettez <strong className="text-white/80">0 franc CFA</strong> pour un choix inclus ou gratuit.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {OPTION_GROUP_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setNewGroupName(preset.name);
                        setNewGroupMin(String(preset.min));
                        setNewGroupMax(String(preset.max));
                        setNewGroupRequired(preset.required);
                      }}
                      className="rounded-full border border-[#FFE0B8]/25 bg-[#FFE0B8]/[0.06] px-3 py-1.5 text-[10px] font-semibold text-[#FFE0B8] transition hover:bg-[#FFE0B8]/15"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={submitOptionGroup}
                className="grid gap-3 rounded-2xl border border-white/10 bg-black/10 p-4 md:grid-cols-[1.4fr_0.6fr_0.6fr_auto_auto] md:items-end"
              >
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">
                    Nouveau groupe d’options
                  </span>
                  <input
                    required
                    maxLength={120}
                    value={newGroupName}
                    onChange={(event) => setNewGroupName(event.target.value)}
                    placeholder="Ex. Accompagnement"
                    className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs outline-none focus:border-[#FFE0B8]/40"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">Minimum</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={newGroupMin}
                    onChange={(event) => setNewGroupMin(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-white/55">Maximum</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={newGroupMax}
                    onChange={(event) => setNewGroupMax(event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs"
                  />
                </label>
                <label className="flex items-center gap-2 pb-2 text-[10px] text-white/65">
                  <input
                    type="checkbox"
                    checked={newGroupRequired}
                    onChange={(event) =>
                      setNewGroupRequired(event.target.checked)
                    }
                  />{" "}
                  Requis
                </label>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-[10px] font-bold hover:bg-white/5 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Ajouter
                </button>
              </form>

              <div className="grid gap-4 lg:grid-cols-2">
                {selectedProduct.optionGroups.map((group) => (
                  <article
                    key={group.id}
                    className="space-y-4 rounded-2xl border border-white/10 bg-black/10 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white/90">
                        {group.name}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[9px] font-semibold ${
                          group.isRequired
                            ? "border-[#FFE0B8]/35 bg-[#FFE0B8]/10 text-[#FFE0B8]"
                            : "border-white/15 bg-white/[0.04] text-white/60"
                        }`}
                      >
                        {formatGroupRule(group)}
                      </span>
                    </div>
                    <form
                      onSubmit={(event) => submitGroup(group, event)}
                      className="grid gap-2 sm:grid-cols-2"
                    >
                      <label className="block space-y-1 sm:col-span-2">
                        <span className="text-[10px] text-white/55">
                          Nom du groupe
                        </span>
                        <input
                          name="name"
                          required
                          maxLength={120}
                          defaultValue={group.name}
                          className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[10px] text-white/55">
                          Minimum
                        </span>
                        <input
                          name="minSelect"
                          type="number"
                          min="0"
                          max="100"
                          required
                          defaultValue={group.minSelect}
                          className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[10px] text-white/55">
                          Maximum
                        </span>
                        <input
                          name="maxSelect"
                          type="number"
                          min="0"
                          max="100"
                          required
                          defaultValue={group.maxSelect}
                          className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[10px] text-white/55">
                          Position
                        </span>
                        <input
                          name="position"
                          type="number"
                          min="0"
                          max="2147483647"
                          required
                          defaultValue={group.position}
                          className="w-full rounded-xl border border-white/10 bg-black/15 px-3 py-2.5 text-xs"
                        />
                      </label>
                      <label className="flex items-center gap-2 self-end pb-2 text-[10px] text-white/65">
                        <input
                          name="isRequired"
                          type="checkbox"
                          defaultChecked={group.isRequired}
                        />{" "}
                        Requis
                      </label>
                      <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 px-3 py-2 text-[10px] font-bold hover:bg-white/5 disabled:opacity-50 sm:col-span-2"
                      >
                        <Save className="h-3 w-3" /> Enregistrer le groupe
                      </button>
                    </form>

                    <div className="space-y-2 border-t border-white/10 pt-3">
                      {group.options.map((option) => (
                        <form
                          key={option.id}
                          onSubmit={(event) =>
                            updateOption(group, option, event)
                          }
                          className="grid gap-2 rounded-xl border border-white/8 bg-white/[0.025] p-3 sm:grid-cols-[1fr_0.55fr_0.4fr_auto] sm:items-end"
                        >
                          <label className="block space-y-1">
                            <span className="text-[9px] text-white/45">
                              Option
                            </span>
                            <input
                              name="name"
                              required
                              maxLength={120}
                              defaultValue={option.name}
                              className="w-full rounded-lg border border-white/10 bg-black/15 px-2.5 py-2 text-[10px]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[9px] text-white/45">
                              Supplément (francs CFA)
                            </span>
                            <input
                              name="priceDeltaXof"
                              required
                              pattern="[0-9]+"
                              inputMode="numeric"
                              defaultValue={option.priceDeltaXof}
                              className="w-full rounded-lg border border-white/10 bg-black/15 px-2.5 py-2 text-[10px]"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[9px] text-white/45">
                              Position
                            </span>
                            <input
                              name="position"
                              type="number"
                              min="0"
                              max="2147483647"
                              required
                              defaultValue={option.position}
                              className="w-full rounded-lg border border-white/10 bg-black/15 px-2.5 py-2 text-[10px]"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 pb-2 text-[9px] text-white/60">
                            <input
                              name="isAvailable"
                              type="checkbox"
                              defaultChecked={option.isAvailable}
                            />{" "}
                            Disponible
                          </label>
                          <button
                            type="submit"
                            disabled={isPending}
                            className="rounded-full border border-white/15 px-3 py-2 text-[9px] font-bold hover:bg-white/5 disabled:opacity-50 sm:col-span-4"
                          >
                            Enregistrer l’option
                          </button>
                        </form>
                      ))}
                      <form
                        onSubmit={(event) => submitNewOption(group, event)}
                        className="grid gap-2 sm:grid-cols-[1fr_0.55fr_0.4fr_auto]"
                      >
                        <input
                          required
                          maxLength={120}
                          value={
                            (
                              newOptionByGroup[group.id] ?? {
                                name: "",
                                priceDeltaXof: "0",
                                position: String(group.options.length),
                              }
                            ).name
                          }
                          onChange={(event) =>
                            setNewOptionByGroup((current) => ({
                              ...current,
                              [group.id]: {
                                ...(current[group.id] ?? {
                                  name: "",
                                  priceDeltaXof: "0",
                                  position: String(group.options.length),
                                }),
                                name: event.target.value,
                              },
                            }))
                          }
                          placeholder="Nouvelle option"
                          className="rounded-lg border border-white/10 bg-black/15 px-2.5 py-2 text-[10px]"
                        />
                        <input
                          required
                          pattern="[0-9]+"
                          inputMode="numeric"
                          value={
                            (
                              newOptionByGroup[group.id] ?? {
                                name: "",
                                priceDeltaXof: "0",
                                position: String(group.options.length),
                              }
                            ).priceDeltaXof
                          }
                          onChange={(event) =>
                            setNewOptionByGroup((current) => ({
                              ...current,
                              [group.id]: {
                                ...(current[group.id] ?? {
                                  name: "",
                                  priceDeltaXof: "0",
                                  position: String(group.options.length),
                                }),
                                priceDeltaXof: event.target.value,
                              },
                            }))
                          }
                          aria-label="Supplément en francs CFA de la nouvelle option"
                          className="rounded-lg border border-white/10 bg-black/15 px-2.5 py-2 text-[10px]"
                        />
                        <input
                          required
                          type="number"
                          min="0"
                          max="2147483647"
                          value={
                            (
                              newOptionByGroup[group.id] ?? {
                                name: "",
                                priceDeltaXof: "0",
                                position: String(group.options.length),
                              }
                            ).position
                          }
                          onChange={(event) =>
                            setNewOptionByGroup((current) => ({
                              ...current,
                              [group.id]: {
                                ...(current[group.id] ?? {
                                  name: "",
                                  priceDeltaXof: "0",
                                  position: String(group.options.length),
                                }),
                                position: event.target.value,
                              },
                            }))
                          }
                          aria-label="Position de la nouvelle option"
                          className="rounded-lg border border-white/10 bg-black/15 px-2.5 py-2 text-[10px]"
                        />
                        <button
                          type="submit"
                          disabled={isPending}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-white/15 px-3 py-2 text-[9px] font-bold hover:bg-white/5 disabled:opacity-50"
                        >
                          <Plus className="h-3 w-3" /> Option
                        </button>
                      </form>
                    </div>
                  </article>
                ))}
                {selectedProduct.optionGroups.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-white/15 p-5 text-xs text-white/50">
                    Aucun groupe d’options pour ce produit.
                  </p>
                )}
              </div>
            </section>
          )}
        </>
      )}
      <p className="flex items-start gap-2 text-[10px] leading-relaxed text-white/40">
        <Tags className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Les fiches archivées sont masquées sans suppression afin de préserver
        l’historique des commandes.
      </p>
    </section>
  );
}
