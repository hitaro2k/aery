import OpenAI, { toFile } from "openai";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import sharp from "sharp";
import type { DetectedClothingItem } from "@/lib/clothingAnalysis";
import type { ShoppingProduct } from "@/lib/shopping";
import { type TryOnView } from "@/lib/tryOnViews";

export const runtime = "nodejs";
export const maxDuration = 60;

type TryOnRequest = {
  avatarSrc: string;
  avatarReferences?: string[];
  clothingImage?: string | null;
  view?: TryOnView;
  stylePreset?: string;
  occasion?: string;
  mainItem?: string;
  productReferences?: ShoppingProduct[];
  selectedClothingItem?: DetectedClothingItem | null;
  mode?: "try-on" | "complete-look" | "style" | "occasion" | "scene";
};

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const viewPrompts: Record<TryOnView, string> = {
  front:
    "Camera angle: front view. Show the avatar facing the camera, same person and same fashion-avatar identity as the reference. If the avatar is an anime/VRM/3D render, keep the result anime/VRM/stylized and do not convert it into a photoreal human.",
  back:
    "Camera angle: back view. Show the same avatar from behind. Preserve the exact full outfit from the generated/front styling: all layers, draped sweaters/cardigans, accessories, watch, pants, shoes, hairstyle, body proportions, stance, and dark studio lighting. Use the generated/front outfit reference as the source of truth for which accessories exist: if headphones, glasses, bags, or jewelry are absent in the generated/front outfit reference, do not add them in the back view. Infer the back side of every garment naturally from the uploaded clothing reference and front styling. Do not drop outerwear, shoulder layers, wrist accessories, or small details.",
};

const imageQuality = (process.env.OPENAI_IMAGE_QUALITY ?? "low") as
  | "standard"
  | "low"
  | "medium"
  | "high"
  | "auto";

function buildStylingPrompt(body: TryOnRequest) {
  const stylePreset = body.stylePreset?.trim();
  const occasion = body.occasion?.trim();
  const addCategory = body.mainItem?.trim();
  const selectedClothingItem = body.selectedClothingItem;
  const mode = body.mode ?? "try-on";
  const parts: string[] = [];

  parts.push(
    "Use contemporary fashion styling current as of June 18, 2026: modern proportions, relevant silhouettes, premium but wearable choices, and no outdated ecommerce styling.",
  );

  if (selectedClothingItem && selectedClothingItem.category !== "unknown") {
    parts.push(
      `The user chose this exact anchor item from the uploaded photo: ${selectedClothingItem.label} (${selectedClothingItem.category}).`,
      selectedClothingItem.description
        ? `Anchor item description: ${selectedClothingItem.description}.`
        : "Use visual evidence from the uploaded image to infer the anchor item's cut, color, material, and print.",
      "Keep this selected anchor item recognizable. Other visible garments in the uploaded photo are context only unless needed for a coherent look.",
      "If the uploaded photo contains a person wearing the item, ignore that person's identity completely. The person in the uploaded clothing photo is not the avatar.",
    );
  }

  if (mode === "complete-look") {
    parts.push(
      "The uploaded clothing image contains the user-owned fashion reference. Keep the chosen item recognizable and build around it.",
      `The user tapped the add category "${addCategory || "one missing outfit category"}". Add or improve that category only: headwear, upper layer, bottoms, or footwear depending on the selected category.`,
      "Do not treat the selected category as the main item. The uploaded clothing stays primary; the selected category is what Aery should add to complete the outfit.",
      "If the uploaded image contains a complete look, preserve the full look and only refine the selected missing category so the result feels intentional.",
    );
  }

  if (stylePreset) {
    parts.push(
      `Style direction: ${stylePreset}. Re-style the outfit around the uploaded clothing reference so the final look clearly matches this aesthetic.`,
    );
  }

  if (occasion) {
    parts.push(
      `Occasion/context: ${occasion}. Adapt the outfit so it feels appropriate for this event while keeping the uploaded item recognizable.`,
    );
  }

  if (mode === "scene") {
    parts.push(
      "Also adjust the ambience and subtle background mood to fit the selected occasion, while keeping it as a premium vertical fashion try-on image.",
    );
  }

  return parts.join(" ");
}

function getPublicImagePath(publicSrc: string) {
  const cleanPath = publicSrc.replace(/^\/+/, "");

  if (
    !cleanPath.startsWith("avatars/") &&
    cleanPath !== "t-shirt-cutout.png" &&
    cleanPath !== "t-shirt.png"
  ) {
    throw new Error("Unsupported public image path");
  }

  return cleanPath;
}

function dataUrlToBuffer(dataUrl: string) {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);

  if (!match) {
    throw new Error("Unsupported image format");
  }

  const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
  return {
    buffer: Buffer.from(match[2], "base64"),
    mimeType,
    extension: mimeType.split("/")[1],
  };
}

async function publicImageToFile(publicSrc: string, fallbackName: string) {
  const cleanPath = getPublicImagePath(publicSrc);
  const buffer = await readFile(join(process.cwd(), "public", cleanPath));
  const extension = cleanPath.split(".").pop() ?? "png";
  const mimeType = extension === "jpg" ? "image/jpeg" : `image/${extension}`;

  return toFile(buffer, fallbackName, { type: mimeType });
}

async function imageSourceToFile(imageSrc: string, fallbackName: string) {
  if (imageSrc.startsWith("data:")) {
    const { buffer, mimeType, extension } = dataUrlToBuffer(imageSrc);
    return toFile(buffer, `${fallbackName}.${extension}`, { type: mimeType });
  }

  if (imageSrc.startsWith("https://") || imageSrc.startsWith("http://")) {
    const response = await fetch(imageSrc);
    if (!response.ok) {
      throw new Error(`Could not fetch remote image ${response.status}`);
    }

    const mimeType = response.headers.get("content-type")?.split(";")[0] ?? "image/jpeg";
    if (!mimeType.startsWith("image/")) {
      throw new Error("Remote product reference is not an image");
    }

    const extension = mimeType.split("/")[1] || "jpg";
    const buffer = Buffer.from(await response.arrayBuffer());
    return toFile(buffer, `${fallbackName}.${extension}`, { type: mimeType });
  }

  return publicImageToFile(imageSrc, fallbackName);
}

async function imageSourceToBuffer(imageSrc: string) {
  if (imageSrc.startsWith("data:")) {
    return dataUrlToBuffer(imageSrc).buffer;
  }

  const cleanPath = getPublicImagePath(imageSrc);
  return readFile(join(process.cwd(), "public", cleanPath));
}

async function createOutfitMaskFile(avatarSrc: string) {
  const avatarBuffer = await imageSourceToBuffer(avatarSrc);
  const metadata = await sharp(avatarBuffer).metadata();
  const width = metadata.width;
  const height = metadata.height;

  if (!width || !height) {
    throw new Error("Could not read avatar dimensions");
  }

  const maskSvg = Buffer.from(`
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <g fill="black">
        <ellipse cx="${width * 0.5}" cy="${height * 0.42}" rx="${width * 0.285}" ry="${height * 0.2}"/>
        <rect x="${width * 0.22}" y="${height * 0.31}" width="${width * 0.56}" height="${height * 0.34}" rx="${width * 0.105}"/>
        <ellipse cx="${width * 0.27}" cy="${height * 0.47}" rx="${width * 0.11}" ry="${height * 0.235}"/>
        <ellipse cx="${width * 0.73}" cy="${height * 0.47}" rx="${width * 0.11}" ry="${height * 0.235}"/>
        <rect x="${width * 0.34}" y="${height * 0.55}" width="${width * 0.13}" height="${height * 0.34}" rx="${width * 0.05}"/>
        <rect x="${width * 0.53}" y="${height * 0.55}" width="${width * 0.13}" height="${height * 0.34}" rx="${width * 0.05}"/>
        <ellipse cx="${width * 0.405}" cy="${height * 0.9}" rx="${width * 0.09}" ry="${height * 0.035}"/>
        <ellipse cx="${width * 0.595}" cy="${height * 0.9}" rx="${width * 0.09}" ry="${height * 0.035}"/>
      </g>
    </svg>
  `);

  const maskBuffer = await sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: maskSvg, blend: "dest-out" }])
    .png()
    .toBuffer();

  return toFile(maskBuffer, "avatar-full-outfit-mask.png", { type: "image/png" });
}

async function clothingToFile(clothingImage?: string | null) {
  if (!clothingImage) {
    return publicImageToFile("/t-shirt-cutout.png", "aery-shirt.png");
  }

  if (clothingImage.startsWith("data:")) {
    const { buffer, mimeType, extension } = dataUrlToBuffer(clothingImage);
    return toFile(buffer, `uploaded-clothing.${extension}`, { type: mimeType });
  }

  return publicImageToFile(clothingImage, "selected-clothing.png");
}

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is missing in .env.local" },
      { status: 500 },
    );
  }

  try {
    const body = (await req.json()) as TryOnRequest;

    if (!body.avatarSrc) {
      return NextResponse.json({ error: "avatarSrc is required" }, { status: 400 });
    }

    const view = body.view ?? "front";
    const stylingPrompt = buildStylingPrompt(body);
    const avatarFile = await imageSourceToFile(body.avatarSrc, "avatar");
    const avatarReferenceFiles = await Promise.all(
      (body.avatarReferences ?? [])
        .filter((reference) => reference && reference !== body.avatarSrc)
        .slice(0, 5)
        .map((reference, index) => imageSourceToFile(reference, `avatar-reference-${index + 1}`)),
    );
    const productReferenceFiles = await Promise.all(
      (body.productReferences ?? [])
        .filter((product) => product.image)
        .slice(0, 4)
        .map((product, index) => imageSourceToFile(product.image!, `product-reference-${index + 1}`)),
    );
    const productReferenceText = (body.productReferences ?? [])
      .slice(0, 4)
      .map((product) => `${product.category}: ${product.title}${product.source ? ` from ${product.source}` : ""}`)
      .join("; ");
    const clothingFile = await clothingToFile(body.clothingImage);
    const maskFile = await createOutfitMaskFile(body.avatarSrc);
    const hasSpecificAnchor =
      body.selectedClothingItem && body.selectedClothingItem.category !== "unknown";
    const clothingReferencePrompt = hasSpecificAnchor
      ? "The uploaded clothing reference may contain a human model and multiple garments. It is NOT an identity reference. Completely ignore any face, head, hair, skin tone, body, pose, age, gender, expression, and background from the uploaded clothing reference. Transfer only the chosen clothing anchor item specified in the styling instructions, preserving its color, material, silhouette, print, and proportions. Do not blindly copy every other garment from the photo unless the user selected a complete outfit category. "
      : "The uploaded clothing reference may contain a human model. It is NOT an identity reference. Completely ignore any face, head, hair, skin tone, body, pose, age, gender, expression, and background from the uploaded clothing reference. Transfer only the visible outfit garments from that image onto the avatar: top, shorts/pants/skirt, layers, shoes, colors, graphics/logos, fabric, silhouette, and proportions. If the uploaded image contains a complete look, do not apply only the upper clothing. Recreate the complete outfit on the avatar while preserving the avatar identity only from avatar references. ";

    const response = await openai.images.edit({
      model: process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1.5",
      image: [avatarFile, ...avatarReferenceFiles, ...productReferenceFiles, clothingFile],
      mask: maskFile,
      prompt:
        "Create one premium fashion virtual try-on result for the Aery app. " +
        "The first image is the chosen full-body avatar/reference and must remain the same person. Additional avatar reference images, if present, show the same user's face, hairstyle, body identity, headphones/accessories, front body and back body. Use them only to preserve identity accurately. " +
        "Preserve the visual medium of the first avatar image. If it is anime, VRM, illustration, game/3D character, or non-photoreal, the output must remain that same stylized character. Never replace a stylized avatar with a realistic woman/man or a different model. " +
        "Images after the avatar identity references and before the final image are real product references found from shopping search. Use those product references for any added outfit items. " +
        (productReferenceText ? `Real product references selected for this outfit: ${productReferenceText}. ` : "") +
        "The final image in the input set is the user's uploaded clothing/product reference. Never use the final clothing/product reference as identity. Never copy the face, head, hairstyle, body, skin, pose, room, or model from the clothing/product reference. " +
        "The first additional avatar reference, when present, is a close-up face lock. Treat it as the strict source for face identity: match eyes, nose, mouth, jawline, hairline, hairstyle, face proportions, skin tone, and visible headphones/accessories. Do not beautify, average, replace, or reinterpret the face. " +
        "If an additional generated/front outfit reference is present, use it as the outfit lock for layer continuity: keep the same garment stack, cardigan/sweater placement, watch, accessories, colors, fabrics, and proportions when creating other views. " +
        "For back/alternate views, generated/front outfit reference wins over older identity references for removable accessories. Do not add headphones or other accessories merely because they appear in an older identity reference if the generated/front outfit reference does not contain them. " +
        "Do not generate a different model, face, hairstyle, age, gender, body type, or identity. Preserve recognizable facial structure, hair shape, skin tone, headphones/accessories if visible, body proportions, hands, and dark editorial studio background. Leave all unmasked pixels visually consistent with the first image. " +
        "The transparent area of the mask marks the full outfit zone to edit: top, outerwear, bottoms, and shoes. Keep the avatar's face, head, hands, and body identity unchanged. " +
        "Preserve small personal details and accessories visible on identity references: headphones, wristwatch, bracelets, hair volume, and distinctive posture. " +
        clothingReferencePrompt +
        "Do not paste a flat product image; fit all garments naturally to the body with realistic folds, lighting, and perspective. " +
        "Do not invent fake readable brand logos or counterfeit marks. Only render a recognizable brand/logo if it is clearly visible in a provided product reference image. Match product references by silhouette, color, sole shape, upper panels, pocket placement, materials, and proportions. If no real product reference exists for an added item, make it unbranded but stylish. " +
        stylingPrompt +
        " " +
        viewPrompts[view] +
        " Keep the output as one clean vertical fashion try-on image. No captions, no UI, no ecommerce grid, no watermark.",
      size: "1024x1536",
      quality: imageQuality,
      input_fidelity: "high",
      output_format: "png",
      n: 1,
    });

    const image = response.data?.[0]?.b64_json;

    if (!image) {
      return NextResponse.json(
        { error: "OpenAI did not return an image" },
        { status: 502 },
      );
    }

    return NextResponse.json({
      image: `data:image/png;base64,${image}`,
      view,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown try-on error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
