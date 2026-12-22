"use client";

import Image from "next/image";
import { useState } from "react";
import { leadSections, type LeadSection } from "@/lib/ankauf/leadSections";
import { photoLabels, type Lead, type Photo } from "@/lib/ankauf/schema";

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

function Section({ title, rows, open = false }: LeadSection) {
  return (
    <details open={open} className="border-t border-slate-200 py-3">
      <summary className="cursor-pointer text-sm font-semibold">{title}</summary>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        {rows.map(([name, value]) => (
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
  return (
    <>
      {leadSections(lead).map(section => <Section key={section.title} {...section} />)}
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
