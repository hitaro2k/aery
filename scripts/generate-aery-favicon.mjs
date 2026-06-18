import sharp from "sharp";

const input = "C:/Aery/public/aery_logo.png";
const outputs = [
  { path: "C:/Aery/src/app/icon.png", size: 256 },
  { path: "C:/Aery/public/favicon.png", size: 256 },
  { path: "C:/Aery/src/app/apple-icon.png", size: 180 },
];

const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

for (let index = 0; index < data.length; index += 4) {
  const red = data[index];
  const green = data[index + 1];
  const blue = data[index + 2];
  const brightness = (red + green + blue) / 3;

  if (brightness < 96) {
    data[index + 3] = 0;
    continue;
  }

  const alpha = Math.max(0, Math.min(255, (brightness - 96) * 3.2));
  data[index] = 255;
  data[index + 1] = 255;
  data[index + 2] = 255;
  data[index + 3] = alpha;
}

for (const output of outputs) {
  await sharp(data, { raw: info })
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 12 })
    .resize(output.size, output.size, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(output.path);
}

console.log("Aery favicon generated");
