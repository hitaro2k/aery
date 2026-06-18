import type { TryOnView } from "@/lib/tryOnViews";

type CacheInput = {
  avatarSrc: string;
  avatarReferences?: string[];
  clothingImage: string | null;
  view: TryOnView;
  stylePreset?: string;
  occasion?: string;
  mainItem?: string;
  productReferences?: string[];
  selectedClothingItem?: string;
  mode?: string;
};

const memoryCache = new Map<string, string>();

async function sha256(value: string) {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return btoa(value).replace(/[^a-zA-Z0-9]/g, "").slice(0, 96);
  }

  const bytes = new TextEncoder().encode(value);
  const hashBuffer = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function getTryOnCacheKey({
  avatarSrc,
  avatarReferences = [],
  clothingImage,
  view,
  stylePreset = "base",
  occasion = "none",
  mainItem = "item",
  productReferences = [],
  selectedClothingItem = "auto",
  mode = "try-on",
}: CacheInput) {
  const hash = await sha256(
    `${mode}:${view}:${stylePreset}:${occasion}:${mainItem}:${productReferences.join("|")}:${selectedClothingItem}:${avatarSrc}:${avatarReferences.join("|")}:${clothingImage ?? "aery-demo-item"}`,
  );
  return `aery-try-on:${hash}`;
}

export function getCachedTryOnImage(key: string) {
  const memoryValue = memoryCache.get(key);
  if (memoryValue) return memoryValue;

  if (typeof window === "undefined") return null;

  try {
    const storedValue = window.localStorage.getItem(key);
    if (storedValue) {
      memoryCache.set(key, storedValue);
    }
    return storedValue;
  } catch {
    return null;
  }
}

export function setCachedTryOnImage(key: string, image: string) {
  memoryCache.set(key, image);

  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(key, image);
  } catch {
    // Large generated images can exceed localStorage quota; memory cache still prevents
    // duplicate requests during the active app session.
  }
}
