import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import pdfMake from "pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import type { Column, Content, TableCell, TDocumentDefinitions } from "pdfmake/interfaces";
import sharp from "sharp";
import { leadSections, type LeadSection } from "./leadSections";
import { photoLabels, type Lead } from "./schema";

pdfMake.setUrlAccessPolicy(() => false);
pdfMake.setLocalAccessPolicy(() => false);
pdfMake.setFonts({ Roboto: {
  normal: Buffer.from(fonts["Roboto-Regular.ttf"] as string, "base64"),
  bold: Buffer.from(fonts["Roboto-Medium.ttf"] as string, "base64"),
} });

const blue = "#1049D8";
const muted = "#52627A";
const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

// Break up long identifiers and unspaced messages before table layout.
function wrap(text: string) {
  return text.replace(/\S{24}(?=\S)/gu, "$&\u200b");
}

function section({ title, rows }: LeadSection): Content {
  const body: TableCell[][] = [[{ text: title, style: "heading", colSpan: 4 }, "", "", ""]];
  let cells: TableCell[] = [];
  for (const [label, value] of rows) {
    const wide = value.length > 23 || value.includes("\n");
    if (wide && cells.length) {
      body.push([...cells, "", ""]);
      cells = [];
    }
    cells.push({ text: label, color: muted }, { text: wrap(value), bold: true, colSpan: wide ? 3 : 1 });
    if (wide) cells.push("", "");
    if (cells.length === 4) {
      body.push(cells);
      cells = [];
    }
  }
  if (cells.length) body.push([...cells, "", ""]);
  return {
    margin: [0, 8, 0, 0],
    table: { widths: [105, "*", 105, "*"], headerRows: 1, keepWithHeaderRows: 1, body },
    layout: {
      hLineWidth: i => i === 0 ? 0 : 0.5,
      hLineColor: () => "#D9E1ED",
      vLineWidth: () => 0,
      paddingLeft: i => i === 0 ? 0 : 5,
      paddingRight: i => i === 3 ? 0 : 5,
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
  };
}

type LoadPhoto = (id: string) => Promise<Uint8Array | null>;

async function photoRows(lead: Lead, load: LoadPhoto): Promise<Content[]> {
  const rows: Content[] = [];
  // Process one row at a time to bound memory and parallel storage requests.
  for (let i = 0; i < lead.photos.length; i += 3) {
    const columns = await Promise.all(lead.photos.slice(i, i + 3).map(async (photo): Promise<Column> => {
      const bytes = await load(photo.id);
      const thumb = bytes && await sharp(bytes, { limitInputPixels: 4000000 })
        .rotate().resize(520, 360, { fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 78 }).toBuffer().catch(() => null);
      const item: Content = thumb
        ? { image: `data:image/jpeg;base64,${thumb.toString("base64")}`, fit: [160, 112] }
        : { text: "Foto nicht verfügbar", color: muted };
      return { width: 162, stack: [item, { text: photoLabels[photo.category], color: muted, fontSize: 8, margin: [0, 4, 0, 0] }] };
    }));
    rows.push({
      unbreakable: true, margin: [0, 12, 0, 0],
      stack: [
        ...(i === 0 ? [{ text: "Fahrzeugfotos", style: "heading", margin: [0, 0, 0, 8] as [number, number, number, number] }] : []),
        { columns, columnGap: 12 },
      ],
    });
  }
  return rows;
}

export async function renderLeadPdf(lead: Lead, load: LoadPhoto) {
  const logo = await readFile(path.join(process.cwd(), "public/logo.png"));
  const contact: LeadSection = {
    title: "Kontakt",
    rows: [
      ["Name", lead.name], ["PLZ / Ort", [lead.zip, lead.details?.city].filter(Boolean).join(" ")],
      ["Telefon", lead.phone || "-"], ["E-Mail", lead.email],
    ],
  };
  const doc: TDocumentDefinitions = {
    pageSize: "A4",
    pageMargins: [42, 75, 42, 52],
    info: { title: "Ankaufsanfrage", author: "HF E-Autos" },
    defaultStyle: { font: "Roboto", fontSize: 9, color: "#101D36", lineHeight: 1.12 },
    styles: { heading: { color: blue, bold: true, fontSize: 11 } },
    images: { logo },
    header: {
      margin: [42, 30, 42, 0],
      columns: [
        { image: "logo", width: 128 },
        { text: "ANKAUFSANFRAGE", alignment: "right", color: blue, characterSpacing: 1.4, bold: true, margin: [0, 5, 0, 0] },
      ],
    },
    footer: (page, total) => ({
      margin: [42, 18, 42, 0], color: muted, fontSize: 8,
      columns: [
        { text: `Vertraulich   /   ${lead.id}`, width: "*" },
        { text: `Seite ${page} von ${total}`, alignment: "right", width: "auto" },
      ],
    }),
    content: [
      { text: wrap(`${lead.make} ${lead.model}`), fontSize: 21, bold: true },
      { text: `Eingang am ${date.format(new Date(lead.created_at))} Uhr     /     ${lead.status}`, color: muted, margin: [0, 3, 0, 4] },
      section(contact),
      ...leadSections(lead).map(section),
      ...(lead.notes ? [{ text: "Interne Notizen", style: "heading", margin: [0, 13, 0, 5] as [number, number, number, number] }, { text: wrap(lead.notes) }] : []),
      ...await photoRows(lead, load),
    ],
  };
  return pdfMake.createPdf(doc).getBuffer();
}
