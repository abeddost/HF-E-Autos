"use server";

import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { z } from "zod";
import { photoBucket, submission, toLead } from "@/lib/ankauf/schema";
import { local, readLeads, supabase, writeLeads } from "@/lib/ankauf/store";

export async function submitLead(input: unknown) {
  const parsed = submission.safeParse(input);
  if (!parsed.success) return "Bitte prüfen Sie Ihre Angaben und versuchen Sie es erneut.";
  const lead = toLead(parsed.data);
  const unavailable = "Die Online-Anfrage ist derzeit nicht verfügbar. Bitte rufen Sie uns an.";
  try {
    if (local) {
      const leads = readLeads();
      if (!leads.some(item => item.id === lead.id)) {
        writeLeads([{ ...lead, created_at: new Date().toISOString(), status: "Neu", notes: "", revision: 1 }, ...leads]);
      }
      return "local";
    }
    const { error } = await supabase().from("hf_ankauf_leads").insert(lead);
    // Retrying a request after a lost response reuses the same UUID.
    if (error && error.code !== "23505") return unavailable;
    return "saved";
  } catch {
    return unavailable;
  }
}

// Each image has its own request so a full set fits serverless request limits.
export async function uploadPhoto(leadId: string, photoId: string, data: FormData) {
  if (!z.uuid().safeParse(leadId).success || !z.uuid().safeParse(photoId).success) return false;
  const file = data.get("image");
  if (!(file instanceof File) || file.type !== "image/jpeg" || file.size > 850000) return false;
  try {
    const source = sharp(await file.arrayBuffer(), { limitInputPixels: 4000000 });
    if ((await source.metadata()).format !== "jpeg") return false;
    const jpeg = await source.rotate().jpeg({ quality: 87 }).toBuffer();
    const path = `${leadId}/${photoId}.jpg`;
    if (local) {
      const lead = readLeads().find(item => item.id === leadId);
      if (!lead?.photos?.some(item => item.id === photoId)) return false;
      await mkdir(`.ankauf/${leadId}`, { recursive: true, mode: 0o700 });
      await writeFile(`.ankauf/${path}`, jpeg, { flag: "wx", mode: 0o600 });
      return true;
    }
    const { error } = await supabase().storage.from(photoBucket).upload(path, jpeg, {
      contentType: "image/jpeg", upsert: false, cacheControl: "0",
    });
    return !error || error.name === "Duplicate" || ("statusCode" in error && String(error.statusCode) === "409");
  } catch (error) {
    return local && (error as NodeJS.ErrnoException).code === "EEXIST";
  }
}
