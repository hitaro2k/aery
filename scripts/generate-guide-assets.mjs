import OpenAI, { toFile } from "openai";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const env = Object.fromEntries(
  (await readFile(".env.local", "utf8"))
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")];
    }),
);

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY ?? process.env.OPENAI_API_KEY });
const model = env.OPENAI_IMAGE_MODEL ?? process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-1.5";
const quality = env.OPENAI_IMAGE_QUALITY ?? process.env.OPENAI_IMAGE_QUALITY ?? "low";

async function saveBase64Image(result, outputPath) {
  const b64 = result.data?.[0]?.b64_json;
  if (!b64) throw new Error(`No image returned for ${outputPath}`);
  await writeFile(outputPath, Buffer.from(b64, "base64"));
}

async function generate(prompt, outputName, size = "1024x1024") {
  const result = await openai.images.generate({
    model,
    prompt,
    size,
    quality,
    output_format: "png",
    n: 1,
  });
  await saveBase64Image(result, join("public", outputName));
  console.log(`saved public/${outputName}`);
}

async function editWithReferences(prompt, references, outputName, size = "1024x1024") {
  const image = await Promise.all(
    references.map(async ({ path, name }) => {
      const buffer = await readFile(path);
      return toFile(buffer, name, { type: "image/png" });
    }),
  );

  const result = await openai.images.edit({
    model,
    image,
    prompt,
    size,
    quality,
    input_fidelity: "high",
    output_format: "png",
    n: 1,
  });
  await saveBase64Image(result, join("public", outputName));
  console.log(`saved public/${outputName}`);
}

await editWithReferences(
  [
    "Use case: product-mockup.",
    "Asset type: Aery guide section photo.",
    "Primary request: create a realistic lifestyle photo of the exact black Aery t-shirt from the reference, lying naturally on a dark bed or dark sofa in a real bedroom/studio setting.",
    "Keep the white circular Aery logo visible and centered on the shirt.",
    "Style/medium: premium editorial product photography, natural fabric folds, soft window light, fashion-tech mood.",
    "Composition/framing: square image, shirt is the clear subject, slightly angled top-down view, enough surrounding real environment to explain what the user should photograph.",
    "Lighting/mood: dark but readable, soft highlights, no harsh neon.",
    "Avoid: no person, no ecommerce catalog white background, no extra logos, no text, no watermark.",
  ].join("\n"),
  [{ path: "public/t-shirt.png", name: "aery-shirt.png" }],
  "guide-shirt-lifestyle.png",
);

await editWithReferences(
  [
    "Use case: product-mockup.",
    "Asset type: Aery pseudo-360 demonstration sprite.",
    "Primary request: create one wide horizontal sprite with four equal panels of the same fashion avatar wearing the black Aery t-shirt, black cargo pants, and black/white sneakers.",
    "Panels from left to right: front view, left three-quarter view, back view, right three-quarter view.",
    "Preserve the same person, same outfit, same dark editorial studio lighting in every panel.",
    "The black t-shirt must keep the white circular Aery logo visible on the front view; infer a clean plain back view for the back panel.",
    "Composition/framing: full body visible in every panel, face visible in front/side panels, each panel centered, no UI.",
    "Lighting/mood: premium dark fashion studio, seamless background, no hard black rectangle borders between panels.",
    "Avoid: no text, no watermark, no random extra accessories, no different people.",
  ].join("\n"),
  [
    { path: "public/guide-complete-shoes.png", name: "aery-fit.png" },
    { path: "public/t-shirt-cutout.png", name: "aery-shirt-cutout.png" },
  ],
  "guide-spin-sprite.png",
  "1536x1024",
);

await generate(
  [
    "Use case: photorealistic-natural.",
    "Asset type: Aery style preset card.",
    "Primary request: a stylish young man in premium black streetwear, oversized hoodie or tee, cargo pants, sneakers, urban editorial look.",
    "Scene/backdrop: night city sidewalk with soft blurred lights, not ecommerce.",
    "Composition/framing: portrait crop, face and full upper outfit visible, fashion editorial.",
    "Lighting/mood: dark premium, subtle blue highlights, realistic.",
    "Avoid: no text, no logos, no watermark, no distorted face.",
  ].join("\n"),
  "guide-style-streetwear.png",
);

await generate(
  [
    "Use case: photorealistic-natural.",
    "Asset type: Aery style preset card.",
    "Primary request: a stylish young man in old money style, tailored dark coat or blazer, fine knit, relaxed elegant trousers, quiet luxury styling.",
    "Scene/backdrop: elegant stone street or warm minimal interior, premium but understated.",
    "Composition/framing: portrait crop, face and outfit visible, editorial fashion magazine mood.",
    "Lighting/mood: soft natural light, muted colors, expensive calm.",
    "Avoid: no flashy streetwear, no beachwear, no text, no logos, no watermark.",
  ].join("\n"),
  "guide-style-oldmoney.png",
);

await generate(
  [
    "Use case: photorealistic-natural.",
    "Asset type: Aery style preset card.",
    "Primary request: a stylish young man in black techwear, layered utility jacket, cargo details, tactical-but-premium silhouette.",
    "Scene/backdrop: modern concrete/metal city environment, rain-soft reflections, dark futuristic fashion mood.",
    "Composition/framing: portrait crop, face and outfit visible, editorial not cosplay.",
    "Lighting/mood: dark premium, subtle cool highlights.",
    "Avoid: no sci-fi armor, no text, no logos, no watermark, no mask covering face.",
  ].join("\n"),
  "guide-style-techwear.png",
);
