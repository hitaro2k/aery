"use client";

import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import type { AvatarOption } from "@/components/SelfieScreen";
import type { DetectedClothingItem } from "@/lib/clothingAnalysis";
import type { OutfitProductsResult, ShoppingProduct } from "@/lib/shopping";
import { getCachedTryOnImage, getTryOnCacheKey, setCachedTryOnImage } from "@/lib/tryOnCache";
import { tryOnViewLabels, type TryOnImages, type TryOnView } from "@/lib/tryOnViews";

type ProcessingScreenProps = {
  avatar: AvatarOption;
  uploadedItem: string | null;
  selectedClothingItem: DetectedClothingItem | null;
  onComplete: (result: { images: TryOnImages; error: string | null }) => void;
};

const steps = [
  "Анализируем вещь",
  "Подбираем силуэт",
  "Собираем полный образ",
  "Генерируем Front + Back",
];

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function ProcessingScreen({
  avatar,
  uploadedItem,
  selectedClothingItem,
  onComplete,
}: ProcessingScreenProps) {
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;

    startedRef.current = true;
    let cancelled = false;

    async function loadOutfitProducts() {
      const response = await fetch("/api/outfit-products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stylePreset: "Streetwear",
          occasion: "Прогулка",
          selectedItemLabel: selectedClothingItem?.label,
        }),
      });
      const data = (await response.json()) as OutfitProductsResult;
      return data.products ?? [];
    }

    async function generateView(
      view: TryOnView,
      productReferences: ShoppingProduct[],
      extraAvatarReferences: string[] = [],
    ) {
      const avatarReferences = [...(avatar.references ?? []), ...extraAvatarReferences];
      const cacheKey = await getTryOnCacheKey({
        avatarSrc: avatar.src,
        avatarReferences,
        clothingImage: uploadedItem,
        selectedClothingItem: selectedClothingItem?.id,
        view,
        stylePreset: "Streetwear",
        productReferences: productReferences.map((product) => product.id),
        mainItem: view === "back" && extraAvatarReferences.length ? "back-with-front-reference-v2" : undefined,
      });
      const cachedImage = getCachedTryOnImage(cacheKey);

      if (cachedImage) {
        return [view, cachedImage] as const;
      }

      const response = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          avatarSrc: avatar.src,
          avatarReferences,
          clothingImage: uploadedItem,
          productReferences,
          selectedClothingItem,
          view,
          stylePreset: "Streetwear",
        }),
      });

      const data = (await response.json()) as {
        image?: string;
        error?: string;
      };

      if (!response.ok || !data.image) {
        throw new Error(`${tryOnViewLabels[view]}: ${data.error ?? "не получилось"}`);
      }

      setCachedTryOnImage(cacheKey, data.image);
      return [view, data.image] as const;
    }

    async function generateFit() {
      try {
        const productReferences = await loadOutfitProducts();
        if (cancelled) return;

        const views: Array<readonly [TryOnView, string]> = [];
        const [front] = await Promise.all([generateView("front", productReferences), delay(1200)]);
        views.push(front);

        if (cancelled) return;

        const [back] = await Promise.all([generateView("back", productReferences, [front[1]]), delay(1200)]);
        views.push(back);

        if (cancelled) return;

        onComplete({
          images: Object.fromEntries(views) as TryOnImages,
          error: null,
        });
      } catch (error) {
        if (cancelled) return;

        onComplete({
          images: {},
          error: error instanceof Error ? error.message : "Ошибка примерки",
        });
      }
    }

    void generateFit();

    return () => {
      cancelled = true;
    };
  }, [avatar.references, avatar.src, onComplete, selectedClothingItem, uploadedItem]);

  return (
    <section className="flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center md:min-h-full">
      <div className="relative mb-10 grid size-32 place-items-center">
        <div className="absolute inset-0 rounded-full bg-blue-300/16 blur-3xl" />
        <div className="absolute size-28 animate-[aeryPulse_2.4s_ease-in-out_infinite] rounded-full border border-blue-100/18" />
        <div className="absolute size-20 animate-[aerySpin_5s_linear_infinite] rounded-full border border-transparent border-t-blue-100/70" />
        <div className="relative grid size-16 place-items-center rounded-full bg-white text-black shadow-[0_0_40px_rgba(104,181,255,0.22)]">
          <Sparkles size={24} />
        </div>
      </div>

      <h1 className="text-3xl font-semibold tracking-tight">Собираем твой fit…</h1>
      <div className="mt-9 w-full max-w-[320px] space-y-3">
        {steps.map((step, index) => (
          <div
            key={step}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.055] px-4 py-3 text-left text-sm text-white/72 backdrop-blur-xl"
            style={{ animation: `aeryStep 2.4s ease-in-out ${index * 0.22}s infinite` }}
          >
            <span className="size-2 rounded-full bg-blue-200 shadow-[0_0_18px_rgba(145,203,255,0.65)]" />
            {step}
          </div>
        ))}
      </div>
    </section>
  );
}
