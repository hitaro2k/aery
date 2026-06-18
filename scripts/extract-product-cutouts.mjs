import sharp from "sharp";

const src = "C:/Users/workf/AppData/Local/Temp/codex-clipboard-966fecea-a0e5-41d9-a241-13c39620c2e5.png";

const crops = [
  { name: "aery-cap-photo-cutout.png", left: 82, top: 113, width: 166, height: 137, trim: 18, outW: 520, outH: 320 },
  { name: "aery-pants-photo-cutout.png", left: 268, top: 113, width: 166, height: 137, trim: 12, outW: 420, outH: 520 },
];

for (const crop of crops) {
  const base = sharp(src)
    .extract({ left: crop.left, top: crop.top, width: crop.width, height: crop.height })
    .ensureAlpha();
  const { data, info } = await base.raw().toBuffer({ resolveWithObject: true });

  for (let index = 0; index < data.length; index += 4) {
    const red = data[index];
    const green = data[index + 1];
    const blue = data[index + 2];
    const greenScore = green - Math.max(red, blue);

    if (green > 30 && greenScore > 8) {
      data[index + 1] = Math.max(red, blue);
    }

    if (green > 30 && greenScore > 10) {
      const alphaCut = Math.max(0, Math.min(255, (greenScore - 10) * 12));
      data[index + 3] = 255 - alphaCut;
    }

    if (green > 48 && greenScore > 26) {
      data[index + 3] = 0;
    }
  }

  await sharp(data, { raw: info })
    .trim({ background: { r: 0, g: 255, b: 0, alpha: 0 }, threshold: crop.trim })
    .resize({
      width: crop.outW,
      height: crop.outH,
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(`C:/Aery/public/${crop.name}`);
}

console.log("Saved product cutouts");
