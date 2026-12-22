"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { adminSession, beginSession, endSession, readLeads, writeLeads } from "@/lib/ankauf/store";
import { leadUpdate, statuses, storedFields, type Lead } from "@/lib/ankauf/schema";

export async function login(_: string, form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  try {
    if (!password || !(await beginSession(email, password))) {
      return "Anmeldung fehlgeschlagen. Prüfen Sie Ihre Zugangsdaten und Ihre Berechtigung.";
    }
  } catch {
    return "Anmeldung derzeit nicht möglich.";
  }
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin");
}

const filters = z.object({
  query: z.string().trim().max(120),
  status: z.union([z.literal(""), z.enum(statuses)]),
  page: z.number().int().min(0).max(100000),
});

export async function listLeads(input: unknown) {
  const session = await adminSession();
  if (!session) return null;
  const { query, status, page } = filters.parse(input);
  const size = 25;
  const start = page * size;
  if (!session.db) {
    const matches = readLeads().filter(l =>
      (!status || l.status === status) &&
      [l.make, l.model, l.name, l.email, l.phone, l.zip].join(" ").toLowerCase().includes(query.toLowerCase())
    );
    return { leads: matches.slice(start, start + size), count: matches.length, size };
  }
  let request = session.db.from("hf_ankauf_leads")
    .select("id,created_at,make,model,year,mileage,capacity,soh,condition,accident,price,message,name,zip,email,phone,privacy,details,photos,status,notes,revision", { count: "exact" })
    .order("created_at", { ascending: false }).order("id").range(start, start + size - 1);
  if (status) request = request.eq("status", status);
  if (query) request = request.ilike("search_text", `%${query.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error, count } = await request;
  if (error) throw new Error("Anfragen konnten nicht geladen werden.");
  return { leads: (data as Lead[]).map(row => ({ ...row, ...storedFields.parse(row) })), count: count ?? 0, size };
}

export async function updateLead(input: unknown) {
  const session = await adminSession();
  if (!session) return "expired";
  const { id, status, notes, revision } = leadUpdate.parse(input);
  const changes = { status, notes, revision: revision + 1 };
  if (!session.db) {
    const leads = readLeads();
    const lead = leads.find(item => item.id === id && item.revision === revision);
    if (!lead) return "conflict";
    Object.assign(lead, changes);
    writeLeads(leads);
  } else {
    const { data, error } = await session.db.from("hf_ankauf_leads")
      .update(changes).eq("id", id).eq("revision", revision).select("id").maybeSingle();
    if (error) throw new Error("Speichern fehlgeschlagen.");
    if (!data) return "conflict";
  }
  return "saved";
}
