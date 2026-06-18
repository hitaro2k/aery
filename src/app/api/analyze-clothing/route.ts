import OpenAI from "openai";
import { NextResponse } from "next/server";
import {
  createFallbackClothingItem,
  type ClothingAnalysisResult,
  type ClothingCategory,
  type DetectedClothingItem,
} from "@/lib/clothingAnalysis";

export const runtime = "nodejs";
export const maxDuration = 30;

type AnalyzeRequest = {
  frontImage: string;
  backImage?: string | null;
};

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const validCategories = new Set<ClothingCategory>([
  "headwear",
  "top",
  "outerwear",
  "bottoms",
  "footwear",
  "accessory",
  "dress",
  "unknown",
]);

function normalizeCategory(category: unknown): ClothingCategory {
  if (typeof category === "string" && validCategories.has(category as ClothingCategory)) {
    return category as ClothingCategory;
  }

  return "unknown";
}

function normalizeItems(value: unknown): DetectedClothingItem[] {
  if (!Array.isArray(value)) return [createFallbackClothingItem()];

  const items = value
    .map((item, index) => {
      if (!item || typeof item !== "object") return null;

      const record = item as Record<string, unknown>;
      const category = normalizeCategory(record.category);
      const label = typeof record.label === "string" ? record.label.trim() : "";
      const description =
        typeof record.description === "string" ? record.description.trim() : undefined;
      const confidence = typeof record.confidence === "number" ? record.confidence : undefined;

      if (!label) return null;

      return {
        id: typeof record.id === "string" ? record.id : `${category}-${index}`,
        label,
        category,
        confidence,
        description,
      };
    })
    .filter(Boolean) as DetectedClothingItem[];

  return items.length > 0 ? items.slice(0, 6) : [createFallbackClothingItem()];
}

function extractJson(text: string) {
  const clean = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return JSON.parse(clean) as Partial<ClothingAnalysisResult>;
}

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY) {
    const fallback = createFallbackClothingItem();
    return NextResponse.json({
      items: [fallback],
      needsSelection: false,
      summary: "OpenAI key is missing; using the uploaded item as one anchor.",
    } satisfies ClothingAnalysisResult);
  }

  try {
    const body = (await req.json()) as AnalyzeRequest;

    if (!body.frontImage?.startsWith("data:image/")) {
      return NextResponse.json({ error: "frontImage is required" }, { status: 400 });
    }

    const content: Array<Record<string, unknown>> = [
      {
        type: "text",
        text:
          "Analyze the clothing in these user-uploaded fashion photos for a virtual try-on app. " +
          "Detect distinct clothing items that are clearly visible and could be chosen as the anchor item for styling. " +
          "Do not include people, faces, heads, hair, body parts, skin, pose, room objects, or background objects. " +
          "If a person is wearing the clothes, treat the person only as a mannequin for garment detection; never describe or select the person as an item. " +
          "If the image shows a full outfit, return separate items such as top, outerwear, bottoms, footwear, headwear, accessories. " +
          "If it shows one isolated garment, return one item. " +
          "Return ONLY JSON with this shape: " +
          '{"items":[{"id":"top-1","label":"Футболка","category":"top","confidence":0.94,"description":"black oversized tee"}],"needsSelection":true,"summary":"short Russian summary"}. ' +
          'Allowed category values: "headwear","top","outerwear","bottoms","footwear","accessory","dress","unknown". ' +
          "Labels must be short Russian UI labels.",
      },
      {
        type: "image_url",
        image_url: { url: body.frontImage, detail: "low" },
      },
    ];

    if (body.backImage?.startsWith("data:image/")) {
      content.push({
        type: "image_url",
        image_url: { url: body.backImage, detail: "low" },
      });
    }

    const response = await openai.chat.completions.create({
      model: process.env.OPENAI_VISION_MODEL ?? "gpt-4.1-mini",
      messages: [
        {
          role: "user",
          content: content as never,
        },
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
      max_tokens: 700,
    });

    const rawText = response.choices[0]?.message?.content;
    if (!rawText) {
      throw new Error("OpenAI returned empty analysis");
    }

    const parsed = extractJson(rawText);
    const items = normalizeItems(parsed.items);
    const needsSelection =
      typeof parsed.needsSelection === "boolean" ? parsed.needsSelection : items.length > 1;

    return NextResponse.json({
      items,
      needsSelection: needsSelection && items.length > 1,
      summary:
        typeof parsed.summary === "string"
          ? parsed.summary
          : items.length > 1
            ? "Aery нашёл несколько вещей."
            : "Aery нашёл одну вещь.",
    } satisfies ClothingAnalysisResult);
  } catch (error) {
    const fallback = createFallbackClothingItem();

    return NextResponse.json({
      items: [fallback],
      needsSelection: false,
      summary:
        error instanceof Error
          ? `Не получилось точно распознать вещи: ${error.message}`
          : "Не получилось точно распознать вещи.",
    } satisfies ClothingAnalysisResult);
  }
}
