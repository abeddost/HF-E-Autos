"use client";

import type { ImageLoaderProps } from "next/image";

// The site's PNG variants are generated at build time. Vehicle photos already
// have responsive renditions on the inventory provider's CDN.
export default function imageLoader({ src, width }: ImageLoaderProps) {
  if (/^\/images\/[^/]+\.png$/.test(src)) {
    return src.replace("/images/", "/optimized/").replace(/\.png$/, `-${width}.webp`);
  }
  if (src.startsWith("https://img.classistatic.de/")) {
    return src.replace(/([?&]rule=)mo-\d+\.jpg(?=&|$)/i, `$1mo-${width}.jpg`);
  }
  if (src.startsWith("https://images.unsplash.com/")) {
    const url = new URL(src);
    url.searchParams.set("w", String(width));
    return url.href;
  }
  return src;
}

// A responsive srcset can select a 640px photo for an 85px tile on 3x screens.
export function vehicleThumbnail(src: string) {
  return imageLoader({ src, width: 240 });
}
