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

const shirtBuffer = await readFile("public/t-shirt-cutout.png");
const shirtFile = await toFile(shirtBuffer, "aery-shirt.png", { type: "image/png" });

const result = await openai.images.edit({
  model,
  image: [shirtFile],
  prompt: [
    "Use case: ui-mockup / fashion product animation sprite.",
    "Asset type: Aery landing hero animation sprite.",
    "Primary request: create one clean horizontal sprite sheet with four equal vertical panels, showing the same adult male fashion model as an AI try-on sequence.",
    "Panel 1: base model wearing a simple fitted white tank top and black boxer/brief shorts, barefoot or minimal invisible footwear, neutral pose.",
    "Panel 2: same model, same pose, now wearing the exact black Aery t-shirt from the reference over the base outfit; keep the white circular Aery logo centered and readable.",
    "Panel 3: same model, same pose, wearing the Aery t-shirt plus loose black cargo pants.",
    "Panel 4: same model, same pose, wearing the Aery t-shirt, black cargo pants, a black cap with a small white Aery logo, and subtle silver chain accessory.",
    "Style/medium: premium clean fashion-tech product render, realistic editorial lighting.",
    "Composition/framing: full body centered in every panel, face visible, plain off-white/light gray studio canvas background, no hard black rectangles, no UI, no labels.",
    "Lighting/mood: soft studio light, clean startup landing page look, realistic fabric folds.",
    "Constraints: preserve the same person, face, body, pose, height, camera angle, and background across all four panels. The panels should align perfectly for CSS sprite animation.",
    "Avoid: no text, no watermark, no extra models, no distorted hands, no cropped head or feet, no ecommerce grid.",
  ].join("\n"),
  size: "1536x1024",
  quality,
  input_fidelity: "high",
  output_format: "png",
  n: 1,
});

const b64 = result.data?.[0]?.b64_json;
if (!b64) throw new Error("No hero sprite returned");

await writeFile(join("public", "look-hero-sprite.png"), Buffer.from(b64, "base64"));
console.log("saved public/look-hero-sprite.png");
