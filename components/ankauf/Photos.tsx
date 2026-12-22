"use client";

import Image from "next/image";
import { Camera, X } from "lucide-react";
import { useState } from "react";
import { maxPhotos, photoLabels, type Photo } from "@/lib/ankauf/schema";
import styles from "./form.module.css";

export type Selection = Photo & { image: Blob; preview: string };

async function prepare(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error("Bitte JPG, PNG oder WebP mit höchstens 12 MB auswählen.");
  }
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error();
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.87, 0.72, 0.54, 0.38]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= 850000) return blob;
  }
  throw new Error("Bitte wählen Sie ein kleineres Foto.");
}

export function Photos({ items, change, busy, setBusy }: {
  items: Selection[]; change: (items: Selection[]) => void; busy: boolean; setBusy: (busy: boolean) => void;
}) {
  const [error, setError] = useState("");
  async function add(category: Photo["category"], files: File[]) {
    setError("");
    if (items.length + files.length > maxPhotos) {
      setError(`Sie können insgesamt bis zu ${maxPhotos} Fotos auswählen.`);
      return;
    }
    setBusy(true);
    const next = [...items];
    try {
      for (const file of files) {
        const image = await prepare(file);
        next.push({ category, id: crypto.randomUUID(), image, preview: URL.createObjectURL(image) });
      }
    } catch (err) {
      setError(err instanceof Error && !(err instanceof DOMException) && err.message || "Das Foto konnte nicht verarbeitet werden.");
    } finally {
      change(next);
      setBusy(false);
    }
  }
  return (
    <>
      <p className={styles.help}>Bis zu {maxPhotos} Bilder mit je 12 MB (JPG, PNG, WebP). Bitte verdecken Sie Kennzeichen und Gesichter. Die Fotos werden erst beim Absenden übertragen.</p>
      <div className={styles.photoGrid}>
        {(Object.keys(photoLabels) as Photo["category"][]).map(category => {
          const label = photoLabels[category];
          const count = items.filter(item => item.category === category).length;
          return (
            <label key={category} className={styles.photo} data-selected={!!count}>
              <Camera size={19} /><span>{label}{count ? ` (${count})` : ""}</span>
              <input aria-label={label} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || items.length === maxPhotos}
                onChange={event => {
                  const files = Array.from(event.target.files ?? []);
                  event.target.value = "";
                  if (files.length) void add(category, files);
                }} />
            </label>
          );
        })}
      </div>
      {busy && <p role="status">Fotos werden vorbereitet …</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {items.length > 0 && <div className={styles.thumbs}>
        {items.map(item => (
          <figure key={item.id}>
            <Image src={item.preview} unoptimized alt={photoLabels[item.category]} width={160} height={110} />
            <button type="button" disabled={busy} aria-label={`${photoLabels[item.category]} entfernen`} onClick={() => {
              URL.revokeObjectURL(item.preview);
              change(items.filter(other => item.id !== other.id));
              setError("");
            }}><X size={15} /></button>
            <figcaption>{photoLabels[item.category]}</figcaption>
          </figure>
        ))}
      </div>}
    </>
  );
}
