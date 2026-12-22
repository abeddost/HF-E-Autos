import { mkdir, readdir } from "node:fs/promises";
import sharp from "sharp";

// Keep the originals in public so existing links still work. Only the generated
// WebPs are used on the site, with no request-time resizing.
export async function buildImages(widths: number[]) {
  const output = "public/optimized";
  await mkdir(output, { recursive: true });
  for (const name of await readdir("public/images")) {
    if (!name.endsWith(".png")) continue;
    const source = sharp(`public/images/${name}`);
    await Promise.all(widths.map(width =>
      source.clone().resize({ width, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toFile(`${output}/${name.slice(0, -4)}-${width}.webp`)
    ));
  }
  for (const name of ["logo", "logo-white"]) {
    await sharp(`public/${name}.png`).resize({ width: 720, withoutEnlargement: true })
      .webp({ lossless: true }).toFile(`${output}/${name}.webp`);
  }
}
