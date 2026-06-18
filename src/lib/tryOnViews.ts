export const tryOnViews = ["front", "back"] as const;

export type TryOnView = (typeof tryOnViews)[number];

export type TryOnImages = Partial<Record<TryOnView, string>>;

export const tryOnViewLabels: Record<TryOnView, string> = {
  front: "Front",
  back: "Back",
};
