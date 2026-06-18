import { NextResponse } from "next/server";
import type {
  OutfitProductCategory,
  OutfitProductsResult,
  ShoppingProduct,
} from "@/lib/shopping";

export const runtime = "nodejs";
export const maxDuration = 30;

type OutfitProductsRequest = {
  stylePreset?: string;
  occasion?: string;
  selectedItemLabel?: string;
};

type SerpShoppingResult = {
  title?: string;
  source?: string;
  price?: string;
  extracted_price?: number;
  thumbnail?: string;
  product_link?: string;
  link?: string;
  product_id?: string;
};

const cache = new Map<string, OutfitProductsResult>();

function queryPlan(stylePreset = "Streetwear", occasion = "Прогулка") {
  const style = stylePreset.toLowerCase();
  const event = occasion.toLowerCase();

  if (style.includes("old money")) {
    return [
      ["outerwear", "Massimo Dutti relaxed beige blazer men"] as const,
      ["bottoms", "COS wide pleated trousers beige men"] as const,
      ["shoes", "Maison Margiela Replica white sneakers men"] as const,
    ];
  }

  if (style.includes("techwear")) {
    return [
      ["outerwear", "Nike ACG black shell jacket men"] as const,
      ["bottoms", "black technical cargo pants men"] as const,
      ["shoes", "Salomon XT-6 black sneakers"] as const,
    ];
  }

  if (style.includes("minimal")) {
    return [
      ["outerwear", "Uniqlo U clean black jacket men"] as const,
      ["bottoms", "COS black wide leg trousers men"] as const,
      ["shoes", "Adidas Samba black white sneakers"] as const,
    ];
  }

  if (style.includes("softlux")) {
    return [
      ["outerwear", "Ami Paris black cardigan men"] as const,
      ["bottoms", "Represent relaxed black pants men"] as const,
      ["shoes", "New Balance 990 grey sneakers"] as const,
    ];
  }

  if (style.includes("smart")) {
    return [
      ["outerwear", "Arket overshirt black men"] as const,
      ["bottoms", "Levi's 568 loose trousers black men"] as const,
      ["shoes", "New Balance 1906R white silver sneakers"] as const,
    ];
  }

  const partyBias = event.includes("тусов") ? "black" : "";

  return [
    ["outerwear", `Stussy black zip hoodie men ${partyBias}`.trim()] as const,
    ["bottoms", "Carhartt WIP loose cargo pants black men"] as const,
    ["shoes", "ASICS GEL-NYC white black sneakers"] as const,
  ];
}

function fallbackProduct(category: OutfitProductCategory, query: string): ShoppingProduct {
  const labels: Record<OutfitProductCategory, string> = {
    outerwear: "Масс-маркет аналог: верхний слой",
    bottoms: "Масс-маркет аналог: низ",
    shoes: "Масс-маркет аналог: обувь",
    accessory: "Масс-маркет аналог: аксессуар",
  };

  return {
    id: `fallback-${category}`,
    category,
    query,
    title: labels[category],
    source: "Fallback",
  };
}

async function searchSerpApi(category: OutfitProductCategory, query: string) {
  const apiKey = process.env.SERPAPI_KEY;

  if (!apiKey) {
    return fallbackProduct(category, query);
  }

  const params = new URLSearchParams({
    engine: "google_shopping",
    q: query,
    api_key: apiKey,
    gl: "us",
    hl: "en",
    num: "8",
  });

  const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
    next: { revalidate: 60 * 60 * 12 },
  });

  if (!response.ok) {
    throw new Error(`SerpAPI ${response.status}`);
  }

  const data = (await response.json()) as {
    shopping_results?: SerpShoppingResult[];
  };

  const result = data.shopping_results?.find((item) => item.title && item.thumbnail);

  if (!result?.title) {
    return fallbackProduct(category, query);
  }

  return {
    id: result.product_id ?? `${category}-${Buffer.from(result.title).toString("base64url").slice(0, 18)}`,
    category,
    query,
    title: result.title,
    source: result.source,
    price: result.price,
    image: result.thumbnail,
    link: result.product_link ?? result.link,
    productId: result.product_id,
  } satisfies ShoppingProduct;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as OutfitProductsRequest;
    const plan = queryPlan(body.stylePreset, body.occasion);
    const cacheKey = JSON.stringify(plan);
    const cached = cache.get(cacheKey);

    if (cached) {
      return NextResponse.json(cached);
    }

    const products = await Promise.all(
      plan.map(([category, query]) => searchSerpApi(category, query)),
    );
    const result = {
      products,
      provider: process.env.SERPAPI_KEY ? "serpapi" : "fallback",
    } satisfies OutfitProductsResult;

    cache.set(cacheKey, result);
    return NextResponse.json(result);
  } catch (error) {
    const plan = queryPlan();
    return NextResponse.json(
      {
        products: plan.map(([category, query]) => fallbackProduct(category, query)),
        provider: "fallback",
        error: error instanceof Error ? error.message : "Shopping search failed",
      } satisfies OutfitProductsResult,
      { status: 200 },
    );
  }
}

