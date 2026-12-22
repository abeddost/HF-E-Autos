import { formatMileage, type Lead } from "./schema";

function month(value?: string) {
  return value?.replace(/^(\d{4})-(\d{2})$/, "$2/$1");
}

type Row = [string, string | number | null | undefined];
export type LeadSection = { title: string; open?: boolean; rows: [string, string][] };

export function leadSections(lead: Lead): LeadSection[] {
  const d = lead.details;
  const sections: { title: string; open?: boolean; rows: Row[] }[] = [
    { title: "Kontaktwunsch & Einwilligungen", open: true, rows: d ? [
      ["Kontaktart", d.preference], ["Erreichbarkeit", d.availability],
      ["Datenschutzhinweis", lead.privacy ? "Bestätigt" : "Offen"],
      ["E-Mail-Werbung", d.marketing ? "Eingewilligt" : "Keine Einwilligung"],
    ] : [] },
    { title: "Verkauf", open: true, rows: [
      ["Preisvorstellung", lead.price ? lead.price.toLocaleString("de-DE") + " €" : null],
      ["Verkaufszeitpunkt", d?.timing], ["Angemeldet", d?.registered], ["Finanzierung", d?.financing],
      ["Verkaufsberechtigung", d?.authority],
    ] },
    { title: "Fahrzeugdaten", open: true, rows: [
      ["Variante / Motorisierung", d?.variant], ["Erstzulassung", d ? `${d.month}/${lead.year}` : lead.year],
      ["Kilometerstand", formatMileage(lead)], ["Kraftstoffart", d?.fuel],
      ["Getriebe", d?.gearbox], ["Leistung", d && (d.powerBand ?? `${d.power} ${d.unit}`)], ["Karosserieform", d?.body],
      ["Außenfarbe", d?.color], ["Türen", d?.doors], ["FIN", d?.vin],
    ] },
    { title: "Fahrzeugzustand", rows: [
      ["Zustand", lead.condition], ["Fahrbereit", d?.roadworthy], ["Unfallfrei", d?.accidentFree],
      ["Unfallschäden", d ? d.repairs : lead.accident], ["Motorschaden", d?.engineDamage], ["Getriebeschaden", d?.gearboxDamage],
      ["Sonstige technische Mängel", d?.defects], ["Kontrollleuchten aktiv", d?.lights],
      ["Kratzer und Dellen", d?.scratches], ["Rostschäden", d?.rust], ["Hagelschaden", d?.hail],
      ["Nichtraucherfahrzeug", d?.nonSmoker], ["Bekannte Mängel", lead.message],
    ] },
    { title: "Wartung & Historie", rows: [
      ["TÜV / HU", month(d?.hu)], ["Vorbesitzer", d?.previousOwners], ["Scheckheft", d?.serviceBook],
      ["Letzte Inspektion", month(d?.inspection)], ["Letzter Ölwechsel", month(d?.oilChange)],
      ["Schlüssel", d?.keys], ["Bereifung", d?.tires], ["Zusätzlicher Reifensatz", d?.extraTires],
    ] },
    { title: "Ausstattung", rows: [
      ["Ausstattung", d?.equipment.join(", ")], ["Weitere Sonderausstattung", d?.extras],
    ] },
    { title: "Batterie & Laden", rows: [
      ["Batterie", lead.capacity != null ? lead.capacity.toLocaleString("de-DE") + " kWh" : null],
      ["Batteriezustand", lead.soh != null ? lead.soh.toLocaleString("de-DE") + " %" : null],
      ["Elektrische Reichweite", d?.range && d.range + " km"],
      ["Batteriegarantie", d?.warranty], ["Ladekabel", d?.cable], ["Batteriezertifikat", d?.certificate],
    ] },
  ];
  return sections.map(section => ({
    ...section,
    rows: section.rows
      .filter(([, value]) => value != null && value !== "")
      .map(([label, value]): [string, string] => [label, String(value)]),
  })).filter(section => section.rows.length);
}
