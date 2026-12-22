import { z } from "zod";

export const statuses = ["Neu", "Kontaktiert", "Angebot erstellt", "Gekauft", "Abgesagt"] as const;
export const equipment = [
  "Klimaanlage", "Klimaautomatik", "Sitzheizung", "Lederausstattung", "Navigationssystem",
  "Einparkhilfe vorne", "Einparkhilfe hinten", "Rückfahrkamera", "360°-Kamera", "Tempomat",
  "Abstandstempomat", "Xenon-Scheinwerfer", "LED-Scheinwerfer", "Panoramadach", "Schiebedach",
  "Anhängerkupplung", "Leichtmetallfelgen", "Apple CarPlay / Android Auto", "Bluetooth",
  "Keyless Go", "Elektrische Sitze", "Elektrische Heckklappe",
] as const;
export const photoLabels = {
  front: "Frontansicht", rear: "Heckansicht", left: "Linke Seitenansicht", right: "Rechte Seitenansicht",
  interior: "Innenraum", dashboard: "Armaturenbrett / Kilometerstand", engine: "Motorraum",
  damage: "Beschädigungen", other: "Weitere Fotos",
};
export const maxPhotos = 16;
export const photo = z.object({ id: z.uuid(), category: z.enum(Object.keys(photoLabels) as (keyof typeof photoLabels)[]) });
export type Photo = z.infer<typeof photo>;
export const photoBucket = "hf-ankauf-fotos";

const yesNo = ["Ja", "Nein"] as const;
const optionalAnswers = ["Ja", "Nein", "Unbekannt"] as const;
const choices = {
  fuel: ["Elektro", "Plug-in-Hybrid (Benzin)", "Plug-in-Hybrid (Diesel)", "Hybrid (Benzin)", "Hybrid (Diesel)"],
  gearbox: ["Automatik", "Schaltgetriebe", "Halbautomatik", "Direktantrieb"],
  body: ["Limousine", "Kombi", "Kleinwagen", "Kompaktwagen", "SUV / Geländewagen", "Coupé", "Cabrio / Roadster", "Van / Bus", "Transporter", "Pick-up", "Sonstige"],
  doors: ["2", "3", "4", "5", "6 oder mehr"],
  condition: ["Sehr gut", "Gut", "Gebrauchsspuren", "Beschädigt", "Nicht fahrbereit"],
  roadworthy: yesNo, accidentFree: [...yesNo, "Unbekannt"],
  repairs: ["Repariert", "Unrepariert", "Teilweise repariert", "Unbekannt"],
  engineDamage: yesNo, gearboxDamage: yesNo,
  defects: optionalAnswers, lights: optionalAnswers, scratches: optionalAnswers, rust: optionalAnswers,
  hail: optionalAnswers, nonSmoker: optionalAnswers, serviceBook: optionalAnswers,
  tires: ["Sommerreifen", "Winterreifen", "Ganzjahresreifen"], extraTires: optionalAnswers,
  warranty: optionalAnswers, cable: optionalAnswers, certificate: optionalAnswers,
  timing: ["Sofort", "Innerhalb von 2 Wochen", "Innerhalb eines Monats", "In 1–3 Monaten", "Später", "Flexibel"],
  registered: optionalAnswers,
  financing: ["Weder finanziert noch geleast", "Finanziert", "Geleast"],
  authority: ["Halter und verkaufsberechtigt", "Verkaufsberechtigt mit Vollmacht", "Verkaufsberechtigung noch zu klären"],
  preference: ["Telefon", "E-Mail", "WhatsApp"],
} as const;
export { choices };

const text = (max: number) => z.string().trim().max(max, `Maximal ${max} Zeichen.`);
const short = text(80).min(1, "Bitte ausfüllen.");
const number = (min: number, max: number, decimal = false) => z.string().trim()
  .regex(decimal ? /^\d{1,7}([.,]\d{1,2})?$/ : /^\d{1,7}$/, "Bitte eine gültige Zahl eingeben.")
  .refine(value => Number(value.replace(",", ".")) >= min && Number(value.replace(",", ".")) <= max,
    `Bitte einen Wert zwischen ${min} und ${max} eingeben.`);
const optional = <T extends z.ZodType>(schema: T) => z.union([z.literal(""), schema]);
const answer = optional(z.enum(optionalAnswers));
const monthPattern = /^(19[5-9]\d|20\d\d)-(0[1-9]|1[0-2])$/;
const monthDate = z.string().regex(monthPattern, "Bitte Monat und Jahr eingeben.");
export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}
const historyDate = optional(monthDate.refine(value => value <= currentMonth(), "Das Datum liegt in der Zukunft."));

const km = (distance: number) => distance.toLocaleString("de-DE");
export const mileageBands = Array.from({ length: 51 }, (_, index) =>
  index === 50 ? "Ab 500.000 km" : `${km(index * 10000)} – ${km((index + 1) * 10000)} km`
);
export function formatMileage(lead: Pick<Lead, "mileage" | "details">) {
  return lead.details ? mileageBands[lead.mileage / 10000] : `${km(lead.mileage)} km`;
}
const vehicle = z.object({
  make: short, model: short, mileage: z.enum(mileageBands),
  month: z.string().regex(/^(0[1-9]|1[0-2])$/), year: number(1990, new Date().getFullYear()),
});

// Use a single choice for both units. Round the upper bounds once so
// consecutive bands cover every integer kW value without overlapping.
const powerBands = Array.from({ length: 13 }, (_, index) => {
  const lower = index * 50;
  const upper = lower + 50;
  const kw = (ps: number) => Math.round(ps * 0.73549875);
  const label = index === 0 ? "Bis 50 PS (bis 37 kW)"
    : index === 12 ? `Über 600 PS (über ${kw(lower)} kW)`
    : `${lower + 1}–${upper} PS (${kw(lower) + 1}–${kw(upper)} kW)`;
  return { label, minPS: String(lower + 1) };
});
export const powerOptions = powerBands.map(band => band.label);

const drive = z.object({
  fuel: z.enum(choices.fuel), gearbox: z.enum(choices.gearbox),
  power: z.enum(powerOptions), body: z.enum(choices.body),
  variant: text(120), color: text(60), doors: optional(z.enum(choices.doors)),
  vin: optional(text(17).toUpperCase().regex(/^[A-HJ-NPR-Z0-9]{17}$/, "Bitte die 17-stellige FIN ohne I, O und Q eingeben.")),
});
const condition = z.object({
  condition: z.enum(choices.condition), roadworthy: z.enum(yesNo), accidentFree: z.enum(choices.accidentFree),
  repairs: optional(z.enum(choices.repairs)), engineDamage: z.enum(yesNo), gearboxDamage: z.enum(yesNo),
  defects: answer, lights: answer, scratches: answer, rust: answer, hail: answer, nonSmoker: answer, message: text(1500),
});
const history = z.object({
  hu: z.union([monthDate, z.literal("Abgelaufen"), z.literal("Keine HU")]),
  previousOwners: number(0, 99), serviceBook: answer, inspection: historyDate, oilChange: historyDate,
  keys: optional(number(0, 20)), tires: optional(z.enum(choices.tires)), extraTires: answer,
});
const features = z.object({
  equipment: z.array(z.enum(equipment)).max(equipment.length).refine(items => new Set(items).size === items.length),
  extras: text(1200),
});
const battery = z.object({
  capacity: optional(number(0.1, 500, true)), soh: optional(number(0, 100, true)),
  range: optional(number(0, 3000)), warranty: answer, cable: answer, certificate: answer,
});
const sale = z.object({
  price: z.string().trim()
    .regex(/^(?:[0-9]{1,7}|[0-9]{1,3}(?:\.[0-9]{3}){1,2})?$/, "Bitte geben Sie den Preis in ganzen Euro ein.")
    .transform(value => value.replaceAll(".", ""))
    .refine(value => !value || (Number(value) > 0 && Number(value) <= 5000000), "Bitte einen Preis von 1 bis 5.000.000 € eingeben."), timing: z.enum(choices.timing), registered: answer,
  financing: z.enum(choices.financing), authority: z.enum(choices.authority),
});
const photos = z.object({
  photos: z.array(photo).max(maxPhotos).refine(items => new Set(items.map(item => item.id)).size === items.length),
});
const contact = z.object({
  firstName: short, lastName: short, zip: z.string().regex(/^\d{5}$/, "Bitte eine fünfstellige PLZ eingeben."),
  email: text(254).email("Bitte eine gültige E-Mail-Adresse eingeben."),
  phone: text(35).refine(value => /^\+?[\d ()./-]+$/.test(value) && value.replace(/\D/g, "").length >= 6, "Bitte die Telefonnummer prüfen."),
  city: text(100), preference: optional(z.enum(choices.preference)), availability: text(160),
  privacy: z.boolean().refine(Boolean, "Bitte bestätigen Sie den Datenschutzhinweis."), marketing: z.boolean(),
});

function registrationValid(value: z.infer<typeof vehicle>) {
  return `${value.year}-${value.month}` <= currentMonth();
}
const dateError = { path: ["month"], message: "Die Erstzulassung liegt in der Zukunft." };
export const steps = [
  ["Fahrzeugdaten", vehicle.refine(registrationValid, dateError)],
  ["Fahrzeugdetails", z.object({ ...drive.shape, ...history.shape, ...battery.shape, ...features.shape })],
  ["Zustand & Verkauf", z.object({ ...condition.shape, ...sale.shape, ...photos.shape })],
  ["Kontaktdaten", contact],
] as const;

const answers = z.object({
  ...vehicle.shape, ...drive.shape, ...condition.shape, ...history.shape, ...features.shape,
  ...battery.shape, ...sale.shape, ...photos.shape, ...contact.shape,
  id: z.uuid(), website: z.literal(""),
});
export const submission = answers.refine(registrationValid, dateError);

// The JSON columns contain public submissions. Validate before rendering in the inbox.
const storedDetails = answers.omit({
  id: true, website: true, photos: true, make: true, model: true, year: true, mileage: true,
  condition: true, message: true, capacity: true, soh: true, price: true,
  phone: true, email: true, zip: true, privacy: true,
}).extend({
  power: number(1, 5000, true),
  unit: z.enum(["PS", "kW"]),
  powerBand: z.enum(powerOptions).optional(),
});
export const storedFields = z.object({
  details: storedDetails.nullable().catch(null),
  photos: photos.shape.photos.catch([]),
});
export type Answers = Omit<z.infer<typeof submission>, "id" | "website" | "photos">;
export type Field = Exclude<keyof Answers, "equipment" | "privacy" | "marketing">;
export const leadUpdate = z.object({
  id: z.uuid(), status: z.enum(statuses), notes: text(5000), revision: z.number().int().positive(),
});

function numeric(value: string) {
  return value === "" ? null : Number(value.replace(",", "."));
}

// Keep the original indexed columns and add the extended questionnaire as JSON.
export function toLead(input: z.infer<typeof submission>) {
  const { id, website, photos, make, model, year, mileage, condition, message,
    capacity, soh, price, phone, email, zip, privacy, power, ...rest } = input;
  // Existing leads have exact power + unit. For ranges the database keeps
  // the lower bound for sorting and the full label for display.
  const band = powerBands.find(item => item.label === power);
  if (!band) throw new Error("Invalid power band");
  const details = { ...rest, power: band.minPS, unit: "PS" as const, powerBand: band.label };
  if (website) throw new Error("Invalid input");
  if (details.fuel === "Elektro") details.oilChange = "";
  if (details.accidentFree !== "Nein") details.repairs = "";
  const accident = details.accidentFree === "Ja" ? "Unfallfrei" : details.accidentFree === "Unbekannt"
    ? "Unbekannt" : details.repairs === "Repariert" ? "Vorschaden repariert" : "Unfallschaden vorhanden";
  return {
    id, make, model, year: Number(year), mileage: mileageBands.indexOf(mileage) * 10000, condition, accident, message,
    capacity: numeric(capacity), soh: numeric(soh), price: numeric(price),
    name: `${details.firstName} ${details.lastName}`, phone, email, zip, privacy, details, photos,
  };
}
export type Lead = Omit<ReturnType<typeof toLead>, "details" | "photos"> & {
  details: z.infer<typeof storedDetails> | null;
  photos: Photo[];
  created_at: string;
} & z.infer<typeof leadUpdate>;
