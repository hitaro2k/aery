export type OutfitProductCategory = "outerwear" | "bottoms" | "shoes" | "accessory";

export type ShoppingProduct = {
  id: string;
  category: OutfitProductCategory;
  query: string;
  title: string;
  source?: string;
  price?: string;
  image?: string;
  link?: string;
  productId?: string;
};

export type OutfitProductsResult = {
  products: ShoppingProduct[];
  provider: "serpapi" | "fallback";
  error?: string;
};

