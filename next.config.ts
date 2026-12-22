import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { buildImages } from "./scripts/buildImages";

// Use only sizes supported by the mobile.de photo service.
const deviceSizes = [640, 1024, 1600];
const imageSizes = [240];

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfmake"],
  images: {
    loader: "custom",
    loaderFile: "./lib/imageLoader.ts",
    deviceSizes,
    imageSizes,
    remotePatterns: [
      { protocol: "https", hostname: "**.mobile.de" },
      { protocol: "https", hostname: "**.classistatic.de" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/fahrzeuge", destination: "/unsere-angebote", permanent: true },
      { source: "/angebote", destination: "/unsere-angebote", permanent: true },
    ];
  },
};

export default async function config(phase: string) {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    await buildImages([...imageSizes, ...deviceSizes]);
  }
  return nextConfig;
}
