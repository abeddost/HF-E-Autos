import { z } from "zod";
import { renderLeadPdf } from "@/lib/ankauf/leadPdf";
import { storedFields, type Lead } from "@/lib/ankauf/schema";
import { adminSession, leadColumns, readLeads, readPhoto } from "@/lib/ankauf/store";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404, headers });
  const session = await adminSession();
  if (!session) return new Response(null, { status: 401, headers });

  let lead: Lead | undefined;
  if (session.db) {
    const { data, error } = await session.db.from("hf_ankauf_leads")
      .select(leadColumns).eq("id", id).maybeSingle();
    if (error) return new Response(null, { status: 502, headers });
    if (data) lead = { ...data, ...storedFields.parse(data) };
  } else {
    lead = readLeads().find(item => item.id === id);
  }
  if (!lead) return new Response(null, { status: 404, headers });

  const pdf = await renderLeadPdf(lead, photoId => readPhoto(session.db, id, photoId));
  return new Response(new Uint8Array(pdf), { headers: {
    ...headers,
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="HF-Ankaufsanfrage-${id.slice(0, 8)}.pdf"`,
  } });
}
