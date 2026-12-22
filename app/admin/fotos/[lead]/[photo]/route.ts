import { z } from "zod";
import { adminSession, readPhoto } from "@/lib/ankauf/store";

export async function GET(_: Request, { params }: { params: Promise<{ lead: string; photo: string }> }) {
  const { lead, photo } = await params;
  if (!z.uuid().safeParse(lead).success || !z.uuid().safeParse(photo).success) return new Response(null, { status: 404 });
  const session = await adminSession();
  if (!session) return new Response(null, { status: 401 });
  const image = await readPhoto(session.db, lead, photo);
  if (!image) return new Response(null, { status: 404 });
  return new Response(image, { headers: {
    "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'; sandbox",
  } });
}
