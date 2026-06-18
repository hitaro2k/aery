"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, Footprints, Loader2, Shirt, Sparkles } from "lucide-react";
import {
  clothingCategoryLabels,
  createFallbackClothingItem,
  type ClothingAnalysisResult,
  type ClothingCategory,
  type DetectedClothingItem,
} from "@/lib/clothingAnalysis";

type ItemReviewScreenProps = {
  frontImage: string | null;
  backImage: string | null;
  onBack: () => void;
  onConfirm: (item: DetectedClothingItem) => void;
};

function CategoryIcon({ category }: { category: ClothingCategory }) {
  if (category === "footwear") return <Footprints size={17} />;
  if (category === "headwear") return <HeadwearIcon />;
  return <Shirt size={17} />;
}

function HeadwearIcon() {
  return (
    <span className="relative block h-[17px] w-[17px]" aria-hidden="true">
      <span className="absolute left-[3px] top-[3px] h-[7px] w-[10px] rounded-t-full border border-current" />
      <span className="absolute left-[1px] top-[9px] h-[3px] w-[15px] rounded-full border border-current" />
    </span>
  );
}

export function ItemReviewScreen({ frontImage, backImage, onBack, onConfirm }: ItemReviewScreenProps) {
  const [items, setItems] = useState<DetectedClothingItem[]>([]);
  const [summary, setSummary] = useState("Aery смотрит, что именно на фото.");
  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  useEffect(() => {
    if (!frontImage) {
      onConfirm(createFallbackClothingItem());
      return;
    }

    let cancelled = false;

    async function analyze() {
      setIsAnalyzing(true);

      try {
        const response = await fetch("/api/analyze-clothing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            frontImage,
            backImage,
          }),
        });
        const data = (await response.json()) as ClothingAnalysisResult;
        if (cancelled) return;

        const detectedItems = data.items?.length ? data.items : [createFallbackClothingItem()];
        setItems(detectedItems);
        setSelectedItemId(detectedItems[0]?.id ?? null);
        setSummary(data.summary ?? "Aery распознал вещи на фото.");

      } catch {
        if (!cancelled) {
          const fallback = createFallbackClothingItem();
          setItems([fallback]);
          setSelectedItemId(fallback.id);
          setSummary("Aery не смог точно разделить вещи. Выбери загруженную вещь как якорь.");
        }
      } finally {
        if (!cancelled) setIsAnalyzing(false);
      }
    }

    void analyze();

    return () => {
      cancelled = true;
    };
  }, [backImage, frontImage, onConfirm]);

  const selectedItem = items.find((item) => item.id === selectedItemId) ?? null;

  return (
    <section className="relative flex min-h-dvh flex-col overflow-hidden bg-[#030303] px-5 pb-7 pt-5 md:min-h-full">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.12),transparent_28%),linear-gradient(180deg,#070707,#11100e_46%,#030303)]" />
        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black via-black/84 to-transparent" />
      </div>

      <div className="relative z-10 mb-5 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex size-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 backdrop-blur-xl transition hover:bg-white hover:text-black"
          aria-label="Назад"
        >
          <ChevronLeft size={20} />
        </button>
        <div className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-white/66 backdrop-blur-xl">
          item check
        </div>
      </div>

      <div className="relative z-10 overflow-hidden rounded-[30px] border border-white/12 bg-white/[0.055] p-3 shadow-[0_24px_80px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
        <div className="relative h-[292px] overflow-hidden rounded-[24px] bg-black">
          {frontImage ? (
            <>
              <img
                src={frontImage}
                alt="Загруженное фото"
                className="absolute inset-0 size-full scale-110 object-cover opacity-28 blur-2xl"
              />
              <img src={frontImage} alt="Загруженное фото" className="relative z-10 size-full object-contain" />
            </>
          ) : null}
          <div className="absolute inset-0 z-20 bg-gradient-to-t from-black/56 via-transparent to-black/12" />
          <div className="absolute left-4 top-4 z-30 flex items-center gap-2 rounded-full border border-white/10 bg-black/42 px-3 py-2 text-xs font-semibold text-white/76 backdrop-blur-xl">
            {isAnalyzing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {isAnalyzing ? "Анализируем" : "Aery распознал"}
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-4">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/36">Выбери якорь</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Что стилизуем?</h1>
        <p className="mt-2 text-sm leading-5 text-white/56">
          {isAnalyzing
            ? "Если на фото несколько вещей, Aery спросит, вокруг какой собирать fit."
            : summary}
        </p>
      </div>

      <div className="relative z-10 mt-4 grid grid-cols-3 gap-2">
        {isAnalyzing ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="aspect-square animate-pulse rounded-[24px] border border-white/8 bg-white/[0.045]"
              style={{ animationDelay: `${index * 120}ms` }}
            />
          ))
        ) : (
          items.map((item) => {
            const isSelected = item.id === selectedItemId;

            return (
              <button
                key={item.id}
                onClick={() => setSelectedItemId(item.id)}
                className={`flex aspect-square min-w-0 flex-col justify-between rounded-[24px] border p-3 text-left backdrop-blur-xl transition ${
                  isSelected
                    ? "border-white/48 bg-white text-black"
                    : "border-white/10 bg-white/[0.06] text-white/78 hover:bg-white/[0.11]"
                }`}
              >
                <span
                  className={`grid size-10 place-items-center rounded-2xl ${
                    isSelected ? "bg-black text-white" : "bg-white/[0.08] text-white/72"
                  }`}
                >
                  <CategoryIcon category={item.category} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className={`mt-1 line-clamp-2 block text-[11px] leading-4 ${isSelected ? "text-black/56" : "text-white/42"}`}>
                    {clothingCategoryLabels[item.category]}
                    {item.description ? ` · ${item.description}` : ""}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>

      {!isAnalyzing ? (
        <button
          onClick={() => selectedItem && onConfirm(selectedItem)}
          disabled={!selectedItem}
          className="relative z-10 mt-5 min-h-14 rounded-full bg-white px-6 text-sm font-semibold text-black shadow-[0_18px_60px_rgba(255,255,255,0.16)] transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:bg-white/18 disabled:text-white/36"
        >
          Продолжить с этой вещью
        </button>
      ) : null}
    </section>
  );
}
