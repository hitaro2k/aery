export type ClothingCategory =
  | "headwear"
  | "top"
  | "outerwear"
  | "bottoms"
  | "footwear"
  | "accessory"
  | "dress"
  | "unknown";

export type DetectedClothingItem = {
  id: string;
  label: string;
  category: ClothingCategory;
  confidence?: number;
  description?: string;
};

export type ClothingAnalysisResult = {
  items: DetectedClothingItem[];
  needsSelection: boolean;
  summary?: string;
};

export const clothingCategoryLabels: Record<ClothingCategory, string> = {
  headwear: "Головной убор",
  top: "Верх",
  outerwear: "Верхний слой",
  bottoms: "Низ",
  footwear: "Обувь",
  accessory: "Аксессуар",
  dress: "Платье / цельный лук",
  unknown: "Вещь",
};

export function createFallbackClothingItem(): DetectedClothingItem {
  return {
    id: "uploaded-item",
    label: "Загруженная вещь",
    category: "unknown",
    description: "Aery будет стилизовать вещь, которую ты загрузил.",
  };
}
