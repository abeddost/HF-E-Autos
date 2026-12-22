"use client";

import Image from "next/image";
import { useState } from "react";
import { formatMileage, photoLabels, type Lead, type Photo } from "@/lib/ankauf/schema";

function Thumbnail({ leadId, item }: { leadId: string; item: Photo }) {
  const [unavailable, setUnavailable] = useState(false);
  const url = `/admin/fotos/${leadId}/${item.id}`;
  return (
    <a target="_blank" rel="noopener" className="text-xs text-blue-700" href={url}>
      {unavailable ? <span className="mb-1 grid aspect-[4/3] place-items-center rounded-lg bg-slate-100 p-2 text-slate-500">Foto fehlt</span>
        : <Image src={url} alt={photoLabels[item.category]} unoptimized width={200} height={150}
            className="mb-1 aspect-[4/3] w-full rounded-lg object-cover" onError={() => setUnavailable(true)} />}
      {photoLabels[item.category]}
    </a>
  );
}

function month(value?: string) {
  return value?.replace(/^(\d{4})-(\d{2})$/, "$2/$1");
}

function Section({ title, rows, open = false }: {
  title: string; rows: [string, string | number | null | undefined][]; open?: boolean;
}) {
  const answers = rows.filter(([, value]) => value != null && value !== "");
  if (!answers.length) return null;
  return (
    <details open={open} className="border-t border-slate-200 py-3">
      <summary className="cursor-pointer text-sm font-semibold">{title}</summary>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        {answers.map(([name, value]) => (
          <div key={name} className={String(value).length > 32 ? "col-span-2" : ""}>
            <dt className="text-xs text-slate-500">{name}</dt>
            <dd className="whitespace-pre-wrap wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function LeadDetails({ lead }: { lead: Lead }) {
  const d = lead.details;
  return (
    <>
      {d && <Section title="Kontaktwunsch & Einwilligungen" open rows={[
        ["Kontaktart", d.preference], ["Erreichbarkeit", d.availability],
        ["Datenschutzhinweis", lead.privacy ? "Bestätigt" : "Offen"],
        ["E-Mail-Werbung", d.marketing ? "Eingewilligt" : "Keine Einwilligung"],
      ]} />}
      <Section title="Verkauf" open rows={[
        ["Preisvorstellung", lead.price ? lead.price.toLocaleString("de-DE") + " €" : null],
        ["Verkaufszeitpunkt", d?.timing], ["Angemeldet", d?.registered], ["Finanzierung", d?.financing],
        ["Verkaufsberechtigung", d?.authority],
      ]} />
      <Section title="Fahrzeugdaten" open rows={[
        ["Variante / Motorisierung", d?.variant], ["Erstzulassung", d ? `${d.month}/${lead.year}` : lead.year],
        ["Kilometerstand", formatMileage(lead)], ["Kraftstoffart", d?.fuel],
        ["Getriebe", d?.gearbox], ["Leistung", d && `${d.power} ${d.unit}`], ["Karosserieform", d?.body],
        ["Außenfarbe", d?.color], ["Türen", d?.doors], ["FIN", d?.vin],
      ]} />
      <Section title="Fahrzeugzustand" rows={[
        ["Zustand", lead.condition], ["Fahrbereit", d?.roadworthy], ["Unfallfrei", d?.accidentFree],
        ["Unfallschäden", d ? d.repairs : lead.accident], ["Motorschaden", d?.engineDamage], ["Getriebeschaden", d?.gearboxDamage],
        ["Sonstige technische Mängel", d?.defects], ["Kontrollleuchten aktiv", d?.lights],
        ["Kratzer und Dellen", d?.scratches], ["Rostschäden", d?.rust], ["Hagelschaden", d?.hail],
        ["Nichtraucherfahrzeug", d?.nonSmoker], ["Bekannte Mängel", lead.message],
      ]} />
      <Section title="Wartung & Historie" rows={[
        ["TÜV / HU", month(d?.hu)], ["Vorbesitzer", d?.previousOwners], ["Scheckheft", d?.serviceBook],
        ["Letzte Inspektion", month(d?.inspection)], ["Letzter Ölwechsel", month(d?.oilChange)],
        ["Schlüssel", d?.keys], ["Bereifung", d?.tires], ["Zusätzlicher Reifensatz", d?.extraTires],
      ]} />
      <Section title="Ausstattung" rows={[
        ["Ausstattung", d?.equipment.join(", ")], ["Weitere Sonderausstattung", d?.extras],
      ]} />
      <Section title="Batterie & Laden" rows={[
        ["Batterie", lead.capacity != null ? lead.capacity.toLocaleString("de-DE") + " kWh" : null],
        ["Batteriezustand", lead.soh != null ? lead.soh.toLocaleString("de-DE") + " %" : null],
        ["Elektrische Reichweite", d?.range && d.range + " km"],
        ["Batteriegarantie", d?.warranty], ["Ladekabel", d?.cable], ["Batteriezertifikat", d?.certificate],
      ]} />
      {lead.photos?.length > 0 && (
        <div className="border-t border-slate-200 pt-4">
          <h3 className="mb-3 text-sm font-semibold">Fahrzeugfotos ({lead.photos.length})</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {lead.photos.map(item => <Thumbnail key={item.id} leadId={lead.id} item={item} />)}
          </div>
        </div>
      )}
    </>
  );
}
