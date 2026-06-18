"use client";

import { useEffect, useState, type PointerEvent } from "react";
import {
  Brush,
  ChevronLeft,
  Footprints,
  Maximize2,
  Rotate3D,
  Share2,
  Shirt,
  Sparkles,
  X,
  ZoomIn,
} from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import type { AvatarOption } from "@/components/SelfieScreen";
import type { DetectedClothingItem } from "@/lib/clothingAnalysis";
import type { OutfitProductsResult, ShoppingProduct } from "@/lib/shopping";
import { getCachedTryOnImage, getTryOnCacheKey, setCachedTryOnImage } from "@/lib/tryOnCache";
import { tryOnViewLabels, tryOnViews, type TryOnImages, type TryOnView } from "@/lib/tryOnViews";

type ResultScreenProps = {
  avatar: AvatarOption;
  generatedFits: TryOnImages;
  initialError: string | null;
  onRestart: () => void;
  uploadedItem: string | null;
  selectedClothingItem: DetectedClothingItem | null;
};

const styleOptions = ["Streetwear", "Smart casual", "Old money", "Minimal", "Techwear", "Softlux"];
const occasionOptions = ["Прогулка", "Ресторан", "Тусовка", "Выпускной", "Офис", "Тематическая"];
const celebrityOptions = ["По имени", "Instagram reference"];
type StylingMode = "style" | "occasion" | "celebrity";
const addItemOptions = [
  { label: "Головной убор", value: "headwear: cap, beanie, hat, or subtle hair accessory", icon: <HeadwearIcon /> },
  { label: "Верхний слой", value: "upper layer: jacket, overshirt, hoodie, or knit layer", icon: <Shirt size={16} /> },
  { label: "Низ", value: "bottoms: trousers, wide pants, shorts, denim, or skirt", icon: <BottomsIcon /> },
  { label: "Кроссовки", value: "footwear: sneakers, boots, loafers, or modern shoes", icon: <Footprints size={16} /> },
];

function HeadwearIcon() {
  return (
    <span className="relative block h-4 w-4" aria-hidden="true">
      <span className="absolute left-[3px] top-[3px] h-[7px] w-[9px] rounded-t-full border border-current" />
      <span className="absolute left-[1px] top-[9px] h-[3px] w-[13px] rounded-full border border-current" />
    </span>
  );
}

function BottomsIcon() {
  return (
    <span className="relative block h-4 w-4" aria-hidden="true">
      <span className="absolute left-[4px] top-[2px] h-[3px] w-[8px] rounded-sm border border-current" />
      <span className="absolute left-[3px] top-[5px] h-[9px] w-[4px] rounded-b-sm border border-current" />
      <span className="absolute right-[3px] top-[5px] h-[9px] w-[4px] rounded-b-sm border border-current" />
    </span>
  );
}

function getOutfitDescriptors(style: string) {
  if (style === "Old money") {
    return {
      outerwear: "Масс-маркет аналог: светлый relaxed blazer",
      bottoms: "Масс-маркет аналог: широкие светлые брюки",
      shoes: "Масс-маркет аналог: лоферы или чистые low sneakers",
    };
  }

  if (style === "Techwear") {
    return {
      outerwear: "Масс-маркет аналог: тёмный utility shell layer",
      bottoms: "Масс-маркет аналог: карго с техничными карманами",
      shoes: "Масс-маркет аналог: chunky trail sneakers",
    };
  }

  if (style === "Smart casual") {
    return {
      outerwear: "Масс-маркет аналог: overshirt спокойного цвета",
      bottoms: "Масс-маркет аналог: loose trousers",
      shoes: "Масс-маркет аналог: ретро low sneakers",
    };
  }

  if (style === "Minimal") {
    return {
      outerwear: "Масс-маркет аналог: clean jacket без принта",
      bottoms: "Масс-маркет аналог: прямые wide pants",
      shoes: "Масс-маркет аналог: белые или серые sneakers",
    };
  }

  if (style === "Softlux") {
    return {
      outerwear: "Масс-маркет аналог: мягкий knit / zip layer",
      bottoms: "Масс-маркет аналог: relaxed pants",
      shoes: "Масс-маркет аналог: premium-looking sneakers",
    };
  }

  return {
    outerwear: "Масс-маркет аналог: zip hoodie / work jacket",
    bottoms: "Масс-маркет аналог: loose cargo pants",
    shoes: "Масс-маркет аналог: chunky white sneakers",
  };
}

export function ResultScreen({
  avatar,
  generatedFits,
  initialError,
  onRestart,
  uploadedItem,
  selectedClothingItem,
}: ResultScreenProps) {
  const [currentFits, setCurrentFits] = useState<TryOnImages>(generatedFits);
  const [selectedView, setSelectedView] = useState<TryOnView>("front");
  const [isTryingOn, setIsTryingOn] = useState(false);
  const [tryOnError, setTryOnError] = useState<string | null>(initialError);
  const [selectedStyle, setSelectedStyle] = useState(styleOptions[0]);
  const [selectedOccasion, setSelectedOccasion] = useState(occasionOptions[0]);
  const [stylingMode, setStylingMode] = useState<StylingMode>("style");
  const [celebrityReference, setCelebrityReference] = useState("");
  const [selectedAddItem, setSelectedAddItem] = useState(addItemOptions[0]);
  const [isFullScreenOpen, setIsFullScreenOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [outfitProducts, setOutfitProducts] = useState<ShoppingProduct[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [openMenu, setOpenMenu] = useState<"style" | "occasion" | "celebrity" | "addItem" | null>(null);
  const clothingPreview = uploadedItem ?? "/t-shirt-cutout.png";
  const currentImage = currentFits[selectedView] ?? currentFits.front ?? avatar.src;
  const outfitDescriptors = getOutfitDescriptors(selectedStyle);
  const productsByCategory = Object.fromEntries(
    outfitProducts.map((product) => [product.category, product]),
  ) as Partial<Record<ShoppingProduct["category"], ShoppingProduct>>;
  const outfitItems = [
    {
      name: selectedClothingItem?.label ?? "Футболка",
      brand: "Твоя вещь",
      source: "Wardrobe item",
      note: "Сохранена",
      image: clothingPreview,
      link: undefined,
    },
    {
      name: selectedStyle === "Old money" ? "Relaxed blazer" : "Верхний слой",
      brand: productsByCategory.outerwear?.title ?? outfitDescriptors.outerwear,
      source: productsByCategory.outerwear?.source ?? "Fallback",
      note: selectedStyle,
      image: productsByCategory.outerwear?.image,
      link: productsByCategory.outerwear?.link,
    },
    {
      name: selectedStyle === "Old money" ? "Wide cream trousers" : "Низ",
      brand: productsByCategory.bottoms?.title ?? outfitDescriptors.bottoms,
      source: productsByCategory.bottoms?.source ?? "Fallback",
      note: selectedOccasion,
      image: productsByCategory.bottoms?.image,
      link: productsByCategory.bottoms?.link,
    },
    {
      name: "Обувь",
      brand: productsByCategory.shoes?.title ?? outfitDescriptors.shoes,
      source: productsByCategory.shoes?.source ?? "Fallback",
      note: "Похожие",
      image: productsByCategory.shoes?.image,
      link: productsByCategory.shoes?.link,
    },
  ];

  useEffect(() => {
    setCurrentFits(generatedFits);
    setTryOnError(initialError);
  }, [generatedFits, initialError]);

  useEffect(() => {
    if (!isFullScreenOpen) {
      setIsImageZoomed(false);
      setZoomOrigin({ x: 50, y: 50 });
    }
  }, [isFullScreenOpen]);

  useEffect(() => {
    if (!isDetailsOpen || outfitProducts.length > 0 || isLoadingProducts) return;
    void loadOutfitProducts();
  }, [isDetailsOpen]);

  function zoomIntoPoint(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({
      x: Math.min(100, Math.max(0, x)),
      y: Math.min(100, Math.max(0, y)),
    });
    setIsImageZoomed(true);
  }

  async function loadOutfitProducts(stylePreset = selectedStyle, occasion = selectedOccasion) {
    setIsLoadingProducts(true);
    setProductsError(null);

    try {
      const response = await fetch("/api/outfit-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stylePreset,
          occasion,
          selectedItemLabel: selectedClothingItem?.label,
        }),
      });
      const data = (await response.json()) as OutfitProductsResult;

      setOutfitProducts(data.products ?? []);
      if (data.error) setProductsError(data.error);

      return data.products ?? [];
    } catch (error) {
      setProductsError(error instanceof Error ? error.message : "Shopping search failed");
      return [];
    } finally {
      setIsLoadingProducts(false);
    }
  }

  async function handleTryOn({
    view = selectedView,
    stylePreset = selectedStyle,
    occasion = selectedOccasion,
    mainItem = selectedAddItem.value,
    mode = "try-on",
  }: {
    view?: TryOnView;
    stylePreset?: string;
    occasion?: string;
    mainItem?: string;
    mode?: "try-on" | "complete-look" | "style" | "occasion" | "scene";
  } = {}) {
    const productReferences = await loadOutfitProducts(stylePreset, occasion);
    const cacheKey = await getTryOnCacheKey({
      avatarSrc: avatar.src,
      avatarReferences: avatar.references,
      clothingImage: uploadedItem,
      selectedClothingItem: selectedClothingItem?.id,
      view,
      stylePreset,
      occasion,
      mainItem,
      productReferences: productReferences.map((product) => product.id),
      mode,
    });
    const cachedImage = getCachedTryOnImage(cacheKey);

    if (cachedImage) {
      setCurrentFits((fits) => ({ ...fits, [view]: cachedImage }));
      setSelectedView(view);
      return;
    }

    setIsTryingOn(true);
    setTryOnError(null);

    try {
      const response = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          avatarSrc: avatar.src,
          avatarReferences: avatar.references,
          clothingImage: uploadedItem,
          productReferences,
          selectedClothingItem,
          view,
          stylePreset,
          occasion,
          mainItem,
          mode,
        }),
      });

      const data = (await response.json()) as {
        image?: string;
        error?: string;
      };

      if (!response.ok || !data.image) {
        throw new Error(data.error ?? "Не получилось примерить вещь");
      }

      setCachedTryOnImage(cacheKey, data.image);
      setCurrentFits((fits) => ({ ...fits, [view]: data.image }));
      setSelectedView(view);
    } catch (error) {
      setTryOnError(error instanceof Error ? error.message : "Ошибка примерки");
    } finally {
      setIsTryingOn(false);
    }
  }

  function selectView(view: TryOnView) {
    setSelectedView(view);

    if (!currentFits[view]) {
      void handleTryOn({ view });
    }
  }

  function toggleFrontBack() {
    selectView(selectedView === "front" ? "back" : "front");
  }

  function regenerateWithStyle(style: string) {
    setSelectedStyle(style);
    setOpenMenu(null);
    setSelectedView("front");
    setCurrentFits({});
    setOutfitProducts([]);
    void handleTryOn({ view: "front", stylePreset: style, mode: "style" });
  }

  function regenerateForOccasion(occasion: string) {
    setSelectedOccasion(occasion);
    setOpenMenu(null);
    setSelectedView("front");
    setCurrentFits({});
    setOutfitProducts([]);
    void handleTryOn({ view: "front", occasion, mode: "occasion" });
  }

  function completeLookWithCategory(item: (typeof addItemOptions)[number]) {
    setSelectedAddItem(item);
    setOpenMenu(null);
    setSelectedView("front");
    setCurrentFits({});
    setOutfitProducts([]);
    void handleTryOn({
      view: "front",
      mainItem: item.value,
      stylePreset: selectedStyle,
      occasion: selectedOccasion,
      mode: "complete-look",
    });
  }

  function generateScene() {
    setSelectedView("front");
    setCurrentFits({});
    setOutfitProducts([]);
    void handleTryOn({
      view: "front",
      stylePreset: selectedStyle,
      occasion: selectedOccasion,
      mainItem: selectedAddItem.value,
      mode: "scene",
    });
  }

  function regenerateByCelebrity(reference: string) {
    const cleanReference = reference.trim();
    if (!cleanReference) return;

    setOpenMenu(null);
    setSelectedView("front");
    setCurrentFits({});
    setOutfitProducts([]);
    void handleTryOn({
      view: "front",
      stylePreset: `celebrity-inspired aesthetic: ${cleanReference}`,
      occasion: selectedOccasion,
      mainItem: selectedAddItem.value,
      mode: "style",
    });
  }

  return (
    <section className="min-h-dvh px-5 pb-7 pt-5 md:min-h-full">
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={onRestart}
          className="flex size-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 backdrop-blur-xl transition hover:bg-white hover:text-black"
          aria-label="Вернуться домой"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <p className="text-xs text-white/42">Aery собрал fit</p>
          <h1 className="text-lg font-semibold">Готово</h1>
        </div>
        <button
          className="flex size-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/72 backdrop-blur-xl transition hover:bg-white hover:text-black"
          aria-label="Поделиться"
        >
          <Share2 size={18} />
        </button>
      </div>

      <div className="relative overflow-hidden rounded-[34px] border border-white/12 bg-white/[0.07] p-3 shadow-[0_24px_80px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
        <div className="relative h-[405px] overflow-hidden rounded-[28px] bg-[radial-gradient(circle_at_50%_10%,rgba(255,255,255,0.82),rgba(172,178,182,0.58)_34%,rgba(48,50,52,0.86)_86%)]">
          <div className="absolute inset-x-0 top-0 h-32 bg-white/18 blur-3xl" />

          <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-2xl border border-white/14 bg-black/34 p-2 pr-3 backdrop-blur-xl">
            <div className="h-10 w-10 overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 via-slate-500 to-black">
              <img src={clothingPreview} alt="Загруженная вещь" className="size-full object-cover" />
            </div>
            <div className="pr-1">
              <p className="text-[9px] uppercase tracking-[0.14em] text-white/42">Вещь</p>
              <p className="text-[11px] font-medium text-white/74">
                {selectedClothingItem?.label ?? "загружена"}
              </p>
            </div>
          </div>

          <div className="absolute right-4 top-4 z-10 rounded-full border border-blue-100/18 bg-black/38 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xl">
            Aery Score 8.7
          </div>

          <div className="absolute left-4 top-4 z-10 grid grid-cols-2 rounded-full border border-white/10 bg-black/34 p-1 text-[11px] font-semibold backdrop-blur-xl">
            {tryOnViews.map((view) => (
              <button
                key={view}
                onClick={() => selectView(view)}
                className={`min-h-8 rounded-full px-4 transition ${
                  selectedView === view
                    ? "bg-white text-black"
                    : "text-white/54 hover:bg-white/10 hover:text-white"
                }`}
              >
                {tryOnViewLabels[view]}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsFullScreenOpen(true)}
            className="absolute bottom-4 right-4 z-10 flex size-12 items-center justify-center rounded-full border border-white/14 bg-black/46 text-white/82 backdrop-blur-xl transition hover:bg-white hover:text-black"
            aria-label="На весь экран"
          >
            <Maximize2 size={18} />
          </button>

          <div className="absolute inset-x-0 bottom-0 top-0">
            <img
              src={currentImage}
              alt={`${avatar.name} fit`}
              className={`size-full object-cover object-top opacity-95 transition duration-500 ${
                isTryingOn ? "scale-[1.01] blur-[1px]" : ""
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/34 via-transparent to-black/8" />
          </div>

          {isTryingOn ? (
            <div className="absolute inset-0 z-20 grid place-items-center bg-black/28 backdrop-blur-[2px]">
              <div className="rounded-[24px] border border-white/14 bg-black/52 px-5 py-4 text-center shadow-[0_20px_70px_rgba(0,0,0,0.4)] backdrop-blur-2xl">
                <div className="mx-auto mb-3 size-8 animate-[aerySpin_1.6s_linear_infinite] rounded-full border border-white/18 border-t-white" />
                <p className="text-sm font-semibold text-white">Примеряем вещь…</p>
                <p className="mt-1 max-w-[210px] text-xs leading-5 text-white/54">
                  Aery меняет одежду на аватаре, это может занять немного времени.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {tryOnError ? (
        <div className="mt-3 rounded-2xl border border-red-300/15 bg-red-400/10 px-4 py-3 text-sm leading-5 text-red-100/82">
          {tryOnError}
        </div>
      ) : null}

      <div className="mt-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.18em] text-white/36">AI стилизация</p>
        <div className="grid grid-cols-3 gap-2 rounded-[22px] border border-white/10 bg-white/[0.045] p-1">
          {[
            { key: "style" as const, label: "Стиль" },
            { key: "occasion" as const, label: "Событие" },
            { key: "celebrity" as const, label: "Кумир" },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => {
                setStylingMode(item.key);
                setOpenMenu(null);
              }}
              className={`min-h-10 rounded-[18px] text-xs font-semibold transition ${
                stylingMode === item.key ? "bg-white text-black" : "text-white/54 hover:bg-white/8 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative mt-2">
          {stylingMode === "style" ? (
            <>
              <button
                onClick={() => setOpenMenu(openMenu === "style" ? null : "style")}
                className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.055] px-3 text-left text-sm font-semibold text-white/78 backdrop-blur-xl transition hover:bg-white/[0.11]"
              >
                <span>{selectedStyle}</span>
                <Sparkles size={15} className="text-white/44" />
              </button>
              {openMenu === "style" ? (
                <div className="absolute bottom-[calc(100%+8px)] left-0 right-0 z-30 rounded-2xl border border-white/10 bg-black/82 p-2 shadow-[0_20px_60px_rgba(0,0,0,0.48)] backdrop-blur-2xl">
                  {styleOptions.map((style) => (
                    <button
                      key={style}
                      onClick={() => regenerateWithStyle(style)}
                      className="min-h-9 w-full rounded-xl px-3 text-left text-sm text-white/72 transition hover:bg-white/10 hover:text-white"
                    >
                      {style}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {stylingMode === "occasion" ? (
            <>
              <button
                onClick={() => setOpenMenu(openMenu === "occasion" ? null : "occasion")}
                className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.055] px-3 text-left text-sm font-semibold text-white/78 backdrop-blur-xl transition hover:bg-white/[0.11]"
              >
                <span>{selectedOccasion}</span>
                <Sparkles size={15} className="text-white/44" />
              </button>
              {openMenu === "occasion" ? (
                <div className="absolute bottom-[calc(100%+8px)] left-0 right-0 z-30 rounded-2xl border border-white/10 bg-black/82 p-2 shadow-[0_20px_60px_rgba(0,0,0,0.48)] backdrop-blur-2xl">
                  {occasionOptions.map((occasion) => (
                    <button
                      key={occasion}
                      onClick={() => regenerateForOccasion(occasion)}
                      className="min-h-9 w-full rounded-xl px-3 text-left text-sm text-white/72 transition hover:bg-white/10 hover:text-white"
                    >
                      {occasion}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          {stylingMode === "celebrity" ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-2 backdrop-blur-xl">
              <div className="mb-2 grid grid-cols-2 gap-2">
                {celebrityOptions.map((option) => (
                  <button
                    key={option}
                    onClick={() => setCelebrityReference(option === "Instagram reference" ? "Instagram reference: " : "")}
                    className="min-h-9 rounded-xl bg-white/[0.055] px-2 text-xs font-semibold text-white/62 transition hover:bg-white/10 hover:text-white"
                  >
                    {option}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={celebrityReference}
                  onChange={(event) => setCelebrityReference(event.target.value)}
                  placeholder="Имя или Instagram reference"
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none placeholder:text-white/30"
                />
                <button
                  onClick={() => regenerateByCelebrity(celebrityReference)}
                  className="min-h-11 rounded-xl bg-white px-3 text-xs font-bold text-black transition active:scale-[0.98]"
                >
                  OK
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="relative">
          <ActionButton
            icon={<Shirt size={16} />}
            onClick={() => setOpenMenu(openMenu === "addItem" ? null : "addItem")}
            disabled={isTryingOn}
            className={`w-full ${isTryingOn ? "opacity-70" : ""}`}
          >
            Дополнить лук
          </ActionButton>
          {openMenu === "addItem" ? (
            <div className="absolute bottom-[calc(100%+8px)] left-0 right-0 z-40 rounded-2xl border border-white/10 bg-black/86 p-2 shadow-[0_20px_60px_rgba(0,0,0,0.48)] backdrop-blur-2xl">
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/36">
                Что добавить
              </p>
              {addItemOptions.map((item) => (
                <button
                  key={item.value}
                  onClick={() => completeLookWithCategory(item)}
                  className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-white/72 transition hover:bg-white/10 hover:text-white"
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <ActionButton
          icon={<Rotate3D size={16} />}
          onClick={toggleFrontBack}
          disabled={isTryingOn}
          className={`w-full ${isTryingOn ? "opacity-70" : ""}`}
        >
          {isTryingOn ? "Генерим..." : "Перед / зад"}
        </ActionButton>

        <ActionButton
          icon={<Brush size={16} />}
          onClick={generateScene}
          disabled={isTryingOn}
          className={`w-full ${isTryingOn ? "opacity-70" : ""}`}
        >
          Антураж
        </ActionButton>

        <ActionButton
          icon={<Sparkles size={16} />}
          onClick={() => setIsDetailsOpen(true)}
          className="w-full"
        >
          Что надето
        </ActionButton>
      </div>

      {isDetailsOpen ? (
        <div className="fixed inset-0 z-50 flex items-end bg-black/58 p-4 backdrop-blur-sm">
          <div className="w-full rounded-[30px] border border-white/12 bg-[#080808] p-5 shadow-[0_24px_90px_rgba(0,0,0,0.58)]">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-white/36">Outfit map</p>
                <h2 className="mt-1 text-xl font-semibold">Что надето</h2>
                <p className="mt-2 text-sm leading-5 text-white/48">
                  {isLoadingProducts
                    ? "Ищем реальные вещи через Google Shopping..."
                    : productsError
                      ? "Поиск не сработал, поэтому показываем fallback-описание."
                      : "Это реальные Google Shopping matches. Если товара нет, показываем fallback без выдуманных брендов."}
                </p>
              </div>
              <button
                onClick={() => setIsDetailsOpen(false)}
                className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/72 transition hover:bg-white hover:text-black"
                aria-label="Закрыть"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2">
              {outfitItems.map((item) => (
                <div
                  key={`${item.name}-${item.note}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.045] p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image ? (
                      <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-white/8">
                        <img src={item.image} alt="" className="size-full object-cover" />
                      </div>
                    ) : null}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{item.name}</p>
                      <p className="mt-1 line-clamp-2 text-xs font-medium text-white/62">{item.brand}</p>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-white/34">{item.source}</p>
                    </div>
                  </div>
                  <span className="rounded-full border border-white/10 bg-black/28 px-3 py-1 text-[11px] font-semibold text-white/54">
                    {item.note}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {isFullScreenOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black p-0">
          <img
            src={currentImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover opacity-100"
          />
          <img
            src={currentImage}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full scale-110 object-cover opacity-55 blur-2xl"
          />
          <div className="absolute inset-0 bg-black/12" />
          <button
            onClick={() => setIsFullScreenOpen(false)}
            className="absolute right-4 top-4 z-20 flex size-11 items-center justify-center rounded-full border border-white/12 bg-black/32 text-white/82 shadow-[0_12px_40px_rgba(0,0,0,0.3)] backdrop-blur-xl transition hover:bg-white hover:text-black"
            aria-label="Закрыть"
          >
            <X size={20} />
          </button>
          <button
            onClick={() => setIsImageZoomed((zoomed) => !zoomed)}
            className={`absolute bottom-5 right-4 z-20 flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold shadow-[0_12px_40px_rgba(0,0,0,0.28)] backdrop-blur-xl transition ${
              isImageZoomed
                ? "border-white/70 bg-white text-black"
                : "border-white/12 bg-black/32 text-white/82 hover:bg-white hover:text-black"
            }`}
          >
            <ZoomIn size={16} />
            {isImageZoomed ? "1x" : "Zoom 200%"}
          </button>
          <div
            className={`relative h-full w-full max-w-[560px] touch-none overflow-hidden ${isImageZoomed ? "cursor-zoom-out" : "cursor-zoom-in"}`}
            onPointerDown={zoomIntoPoint}
          >
            <img
              src={currentImage}
              alt={`${avatar.name} fit full screen`}
              className="relative z-10 size-full object-contain object-center transition-transform duration-500 ease-out"
              style={{
                transform: isImageZoomed ? "scale(2)" : "scale(1)",
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
              }}
            />
            <div className="absolute left-4 top-4 z-20 rounded-full border border-white/12 bg-black/42 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xl">
              Aery Score 8.7
            </div>
            {!isImageZoomed ? (
              <div className="pointer-events-none absolute bottom-20 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/10 bg-black/34 px-4 py-2 text-xs font-medium text-white/70 backdrop-blur-xl">
                Тапни по детали, чтобы приблизить
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
