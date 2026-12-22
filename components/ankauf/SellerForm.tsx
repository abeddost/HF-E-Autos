"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, ArrowUpRight } from "lucide-react";
import { models } from "@/lib/ankauf/models";
import { choices, currentMonth, equipment, mileageBands, powerOptions, steps, type Field } from "@/lib/ankauf/schema";
import { submitLead, uploadPhoto } from "@/app/auto-verkaufen/actions";
import { site } from "@/lib/site";
import { HuPicker } from "./HuPicker";
import { Photos, type Selection } from "./Photos";
import styles from "./form.module.css";

const popular = [
  ["Tesla", "tesla"], ["Volkswagen", "volkswagen"], ["BMW", "bmw"],
  ["Mercedes-Benz", "mercedes"], ["Audi", "audi"],
];
const otherMake = "Andere Marke";
const otherModel = "Anderes Modell";
const currentYear = new Date().getFullYear();
const years = Array.from({ length: currentYear - 1989 }, (_, i) => String(currentYear - i));
const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const initial = {
  make: "", model: "", customMake: "", customModel: "", year: "", month: "", variant: "",
  mileage: "", fuel: "", gearbox: "", power: "", body: "", color: "", doors: "", vin: "",
  condition: "", roadworthy: "", accidentFree: "", repairs: "", engineDamage: "", gearboxDamage: "",
  defects: "", lights: "", scratches: "", rust: "", hail: "", nonSmoker: "", message: "",
  hu: "", previousOwners: "", serviceBook: "", inspection: "", oilChange: "", keys: "", tires: "", extraTires: "",
  equipment: [] as string[], extras: "", capacity: "", soh: "", range: "", warranty: "", cable: "", certificate: "",
  price: "", timing: "", registered: "", financing: "", authority: "",
  firstName: "", lastName: "", zip: "", phone: "", email: "", city: "", preference: "", availability: "",
  privacy: false, marketing: false, website: "",
};
type TextField = Field | "customMake" | "customModel";
type Errors = Record<string, string>;
type Result = "saved" | "local";

export function SellerForm() {
  const [values, setValues] = useState(initial);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [photos, setPhotos] = useState<Selection[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [sending, setSending] = useState("");
  const [complete, setComplete] = useState<Result | null>(null);
  const [partial, setPartial] = useState<{ result: Result; pending: Selection[] } | null>(null);
  const requestId = useRef("");
  const card = useRef<HTMLDivElement>(null);
  const manualMake = values.make === otherMake;
  const manualModel = manualMake || values.model === otherModel;
  const make = manualMake ? values.customMake : values.make;
  const model = manualModel ? values.customModel : values.model;
  const finalStep = step === steps.length - 1;
  const [customDrive, setCustomDrive] = useState(false);
  const [customCondition, setCustomCondition] = useState(false);
  const immobile = values.condition === "Nicht fahrbereit";

  function patch(changes: Partial<typeof initial>) {
    setValues(previous => ({ ...previous, ...changes }));
    setErrors(previous => {
      const remaining = { ...previous };
      for (const key of Object.keys(changes)) {
        delete remaining[key === "customMake" ? "make" : key === "customModel" ? "model" : key];
      }
      return remaining;
    });
  }

  function change<K extends keyof typeof initial>(field: K, value: (typeof initial)[K]) {
    if (field === "condition" && value === "Nicht fahrbereit") {
      setCustomCondition(true);
      patch({ condition: value, roadworthy: "Nein" });
      return;
    }
    patch({
      [field]: value,
      ...(field === "make" && value !== values.make && { model: "", customModel: "" }),
      ...(field === "accidentFree" && value !== "Nein" && { repairs: "" }),
      ...(field === "fuel" && value === "Elektro" && { oilChange: "" }),
      ...(field === "condition" && immobile && { roadworthy: "" }),
    });
  }

  function show(index: number) {
    setStep(index);
    setErrors({});
    requestAnimationFrame(() => {
      card.current?.focus({ preventScroll: true });
      if (card.current && (window.innerWidth < 900 || card.current.getBoundingClientRect().top < 76)) {
        card.current.scrollIntoView({ block: "start" });
      }
    });
  }

  function reset() {
    photos.forEach(item => URL.revokeObjectURL(item.preview));
    setPhotos([]);
    setComplete(null);
    setPartial(null);
    setCustomCondition(false);
    setCustomDrive(false);
    setValues(initial);
    requestId.current = "";
    show(0);
  }

  async function sendImages(result: Result, items: Selection[]) {
    const pending: Selection[] = [];
    for (const [index, item] of items.entries()) {
      setSending(`Foto ${index + 1} von ${items.length} …`);
      const body = new FormData();
      body.set("image", item.image, "photo.jpg");
      const uploaded = await uploadPhoto(requestId.current, item.id, body).catch(() => false);
      if (!uploaded) pending.push(item);
    }
    setSending("");
    if (pending.length) setPartial({ result, pending });
    else {
      setPartial(null);
      setComplete(result);
    }
    show(0);
  }

  async function next(event: FormEvent) {
    event.preventDefault();
    if (sending || preparing) return;
    const details = { ...values, make, model, photos: photos.map(({ id, category }) => ({ id, category })) };
    const result = steps[step][1].safeParse(details);
    if (!result.success) {
      const issues: Errors = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        const value = details[key as keyof typeof details];
        issues[key] ??= typeof value === "string" && !value.trim() ? "Bitte ausfüllen."
          : issue.code === "invalid_union" ? "Bitte Eingabe prüfen." : issue.message;
      }
      setErrors(issues);
      requestAnimationFrame(() => {
        const first = card.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]');
        let section = first?.closest("details");
        while (section) {
          section.open = true;
          section = section.parentElement?.closest("details");
        }
        first?.focus();
      });
      return;
    }
    if (!finalStep) return show(step + 1);
    setSending("Wird gesendet …");
    setErrors({});
    try {
      requestId.current ||= crypto.randomUUID();
      const response = await submitLead({ ...details, id: requestId.current });
      if (response === "local" || response === "saved") await sendImages(response, photos);
      else setErrors({ form: response });
    } catch {
      setErrors({ form: "Die Übertragung ist fehlgeschlagen. Bitte versuchen Sie es erneut." });
    } finally {
      setSending("");
    }
  }

  function error(field: string) {
    return errors[field] && <span className={styles.error} role="alert">{errors[field]}</span>;
  }

  function input(field: TextField, label: string, attrs: InputHTMLAttributes<HTMLInputElement> = {}, unit?: string) {
    const key = field === "customMake" ? "make" : field === "customModel" ? "model" : field;
    return (
      <label className={styles.field}>
        {label}
        <span className={styles.control}>
          <input name={field} {...attrs} value={values[field]} aria-invalid={!!errors[key]} aria-required={label.endsWith("*")}
            onChange={event => change(field, event.target.value)} />
          {unit && <span>{unit}</span>}
        </span>
        {error(key)}
      </label>
    );
  }

  function select(field: Field, label: string, options: readonly string[], placeholder = "Bitte auswählen", disabled = false) {
    const brand = field === "make";
    const custom = brand ? manualMake : field === "model" && manualModel;
    return (
      <label className={styles.field}>
        <span className={brand || ["month", "year"].includes(field) ? "sr-only" : ""}>{label}</span>
        <span className={styles.control}>
          <select name={field} value={values[field]} disabled={disabled}
            aria-invalid={!custom && !!errors[field]} aria-required={label.endsWith("*")}
            onChange={event => change(field, event.target.value)}
            className={values[field] ? "" : styles.placeholder}>
            <option value="">{placeholder}</option>
            {options.map(option => <option key={option}>{option}</option>)}
          </select>
          <ChevronDown size={18} />
        </span>
        {!custom && error(field)}
      </label>
    );
  }

  function radio(field: keyof typeof choices, label: string) {
    const required = label.endsWith("*");
    return (
      <fieldset className={styles.radio}>
        <legend>{label}</legend>
        <div role="radiogroup" aria-label={label} aria-invalid={!!errors[field]} aria-required={required} tabIndex={-1}>
          {choices[field].map(item => (
            <label key={item}>
              <input type="radio" name={field} value={item} checked={values[field] === item}
                required={required}
                onChange={() => change(field, item)} />
              <span>{item}</span>
            </label>
          ))}
        </div>
        {error(field)}
      </fieldset>
    );
  }

  function shortcut(label: string, yes: string, other: string, custom: boolean,
    quickAnswers: Partial<Record<Field, string>>, setCustom: (custom: boolean) => void) {
    const keys = Object.keys(quickAnswers) as Field[];
    const selected = !custom && keys.every(key => values[key] === quickAnswers[key]);
    const invalid = !custom && keys.some(key => errors[key]);
    return (
      <div className={styles.radio} role="group" aria-label={label} data-invalid={invalid} aria-describedby={invalid ? "shortcut-error" : undefined} tabIndex={-1}>
        {label}
        <div>
          <button type="button" aria-pressed={selected} onClick={() => {
            setCustom(false);
            patch(quickAnswers);
          }}>{yes}</button>
          <button type="button" aria-pressed={custom} onClick={() => {
            if (custom) return;
            setCustom(true);
            patch(Object.fromEntries(keys.map(key => [key, ""])));
          }}>{other}</button>
        </div>
        {invalid && <span id="shortcut-error" className={styles.error} role="alert">Bitte auswählen.</span>}
      </div>
    );
  }

  function textarea(field: "message" | "extras", label: string) {
    return (
      <label className={styles.field}>{label}
        <textarea name={field} rows={3} maxLength={field === "message" ? 1500 : 1200}
          value={values[field]} onChange={event => change(field, event.target.value)} />
      </label>
    );
  }

  return (
    <div className={styles.card} ref={card} tabIndex={-1} aria-label="Ankaufsanfrage">
      {partial ? (
        <div role="status" className="grid gap-5 py-5">
          <h2>{partial.result === "local" ? "Testanfrage gespeichert" : "Anfrage eingegangen"}</h2>
          <p>Bei {partial.pending.length} von {photos.length} Fotos ist die Übertragung fehlgeschlagen. Ihre Angaben sind gespeichert.</p>
          <button type="button" className={styles.primary} disabled={!!sending}
            onClick={() => void sendImages(partial.result, partial.pending)}>{sending || "Fotos erneut senden"}</button>
          <button type="button" disabled={!!sending} onClick={reset}>Ohne die fehlenden Fotos abschließen</button>
        </div>
      ) : complete ? (
        <div role="status" className="py-12 text-center">
          <div className="mx-auto mb-6 grid size-16 place-items-center rounded-full bg-blue-50 text-blue-700"><Check size={36} /></div>
          <h2>{complete === "local" ? "Testanfrage gespeichert" : "Vielen Dank!"}</h2>
          <p className="my-5 leading-relaxed text-slate-600">
            {complete === "local" ? "Ihre Anfrage ist nur lokal im Testbetrieb gespeichert. Sie wurde nicht an den Händler übermittelt."
              : `Wir haben Ihre Anfrage zu Ihrem ${make} ${model} erhalten und melden uns persönlich bei Ihnen.`}
          </p>
          <button type="button" className={styles.primary} onClick={reset}>Weiteres E-Auto anbieten <ArrowRight size={20} /></button>
        </div>
      ) : (
        <form onSubmit={next} noValidate>
          <div className={styles.meta} aria-live="polite">
            <h2 data-long={steps[step][0].length > 18}>{steps[step][0]}</h2>
            <span className={styles.counter}>
              <span className="sr-only">Schritt </span>
              <strong>{String(step + 1).padStart(2, "0")}</strong>
              <span aria-hidden>/</span><span className="sr-only"> von </span>
              {String(steps.length).padStart(2, "0")}
            </span>
          </div>
          <div className={styles.progress} aria-hidden>
            <span style={{ transform: `scaleX(${(step + 1) / steps.length})` }} />
          </div>
          <fieldset disabled={!!sending} className={styles.fields} key={step}>
            {step === 0 && <>
              <div>
                <span>Marke *</span>
                <div className={styles.brands}>
                  {popular.map(([name, slug]) => (
                    <button type="button" aria-label={name} title={name} key={slug}
                      onClick={() => change("make", name)} aria-pressed={values.make === name}>
                      <Image src={`/marken/${slug}.svg`} alt="" width={slug === "audi" ? 48 : 32} height={32} />
                      <span>{slug === "mercedes" ? "Mercedes" : name}</span>
                    </button>
                  ))}
                </div>
                {select("make", "Marke *", [...Object.keys(models), otherMake], "Alle Marken anzeigen")}
              </div>
              {manualMake && input("customMake", "Markenname *", { maxLength: 80 })}
              {!manualMake && select("model", "Modell *", [...(models[values.make] ?? []), otherModel], "Modell auswählen", !values.make)}
              {manualModel && input("customModel", "Modellbezeichnung *", { maxLength: 80 })}
              <fieldset>
                <legend className="mb-2">Erstzulassung *</legend>
                <div className={styles.pair}>
                  {select("month", "Monat *", months, "Monat")}
                  {select("year", "Jahr *", years, "Jahr")}
                </div>
              </fieldset>
              {select("mileage", "Kilometerstand *", mileageBands, "Kilometerbereich auswählen")}
            </>}
            {step === 1 && <>
              {select("power", "Leistung *", powerOptions, "PS / kW auswählen")}
              {shortcut("Antrieb *", "Elektro · Automatik", "Andere Kombination", customDrive,
                { fuel: "Elektro", gearbox: "Automatik", oilChange: "" }, setCustomDrive)}
              {customDrive && <div className={styles.drive}>
                {select("fuel", "Kraftstoffart *", choices.fuel, "Antrieb")}
                {select("gearbox", "Getriebe *", choices.gearbox, "Getriebe")}
              </div>}
              <div className={styles.pair}>
                {select("body", "Karosserieform *", choices.body, "Auswählen")}
                {input("previousOwners", "Vorbesitzer *", { inputMode: "numeric", maxLength: 2, placeholder: "0 bei Erstbesitz" })}
              </div>
              <HuPicker value={values.hu} invalid={!!errors.hu} onChange={value => change("hu", value)} />
              <details className={styles.extra}>
                <summary>Batterie, Ausstattung & weitere Daten</summary>
                <details className={styles.extra}>
                  <summary>Batterie & Laden</summary>
                  {input("capacity", "Batteriekapazität", { inputMode: "decimal", placeholder: "z. B. 77" }, "kWh")}
                  {input("soh", "Batteriezustand (SoH)", { inputMode: "decimal", placeholder: "z. B. 95" }, "%")}
                  <p className={styles.hint}>Der State of Health zeigt die verbleibende Kapazität im Vergleich zur neuen Batterie.</p>
                  {input("range", "Elektrische Reichweite", { inputMode: "numeric" }, "km")}
                  {radio("warranty", "Batteriegarantie")}
                  {radio("cable", "Ladekabel vorhanden")}
                  {radio("certificate", "Batteriezertifikat vorhanden")}
                </details>
                <details className={styles.extra}>
                  <summary>Ausstattung</summary>
                  <div className={styles.equipment}>
                    {equipment.map(item => (
                      <label key={item}>
                        <input type="checkbox" name="equipment" value={item} checked={values.equipment.includes(item)}
                          onChange={event => change("equipment", event.target.checked
                            ? [...values.equipment, item] : values.equipment.filter(entry => entry !== item))} />
                        {item}
                      </label>
                    ))}
                  </div>
                  {textarea("extras", "Weitere Sonderausstattung")}
                </details>
                <details className={styles.extra}>
                  <summary>Wartung, Schlüssel & Bereifung</summary>
                  {radio("serviceBook", "Scheckheft vorhanden")}
                  {input("inspection", "Letzte Inspektion", { type: "month", max: currentMonth() })}
                  {values.fuel !== "Elektro" && input("oilChange", "Letzter Ölwechsel", { type: "month", max: currentMonth() })}
                  {input("keys", "Anzahl der Fahrzeugschlüssel", { inputMode: "numeric", maxLength: 2 })}
                  {select("tires", "Bereifung", choices.tires)}
                  {radio("extraTires", "Zusätzlicher Reifensatz vorhanden")}
                </details>
                <details className={styles.extra}>
                  <summary>Variante, Farbe, Türen & FIN</summary>
                  {input("variant", "Variante / Motorisierung", { maxLength: 120, placeholder: "z. B. Long Range AWD" })}
                  <div className={styles.pair}>
                    {input("color", "Außenfarbe", { maxLength: 60 })}
                    {select("doors", "Anzahl der Türen", choices.doors, "Türen")}
                  </div>
                  {input("vin", "Fahrzeugidentifikationsnummer (FIN)", { maxLength: 17, autoCapitalize: "characters" })}
                </details>
              </details>
            </>}
            {step === 2 && <>
              {select("condition", "Allgemeiner Zustand *", choices.condition)}
              {!immobile && shortcut("Fahrbereit, unfallfrei und ohne Motor- oder Getriebeschaden? *",
                "Ja, trifft zu", "Einzeln angeben", customCondition,
                { roadworthy: "Ja", accidentFree: "Ja", engineDamage: "Nein", gearboxDamage: "Nein", repairs: "" },
                setCustomCondition)}
              {customCondition && <>
                {!immobile && radio("roadworthy", "Fahrbereit *")}
                {radio("accidentFree", "Unfallfrei *")}
                {values.accidentFree === "Nein" && select("repairs", "Unfallschäden", choices.repairs)}
                {radio("engineDamage", "Motorschaden *")}
                {radio("gearboxDamage", "Getriebeschaden *")}
              </>}
              <div className={styles.pair}>
                {select("timing", "Verkauf ab *", choices.timing, "Zeitpunkt")}
                {input("price", "Wunschpreis", { inputMode: "numeric", autoComplete: "off", placeholder: "Ganze Euro" }, "€")}
              </div>
              {select("financing", "Finanziert oder geleast? *", choices.financing)}
              {select("authority", "Verkaufsberechtigung *", choices.authority)}
              <div>
                <details className={styles.extra}>
                  <summary>Fahrzeugfotos {photos.length ? `(${photos.length})` : "hinzufügen"}</summary>
                  <Photos items={photos} change={setPhotos} busy={preparing} setBusy={setPreparing} />
                </details>
                <details className={styles.extra}>
                  <summary>Mängel & weitere Angaben</summary>
                  {textarea("message", "Beschreibung bekannter Mängel")}
                    {radio("defects", "Sonstige technische Mängel")}
                    {radio("lights", "Kontrollleuchten aktiv")}
                    {radio("scratches", "Kratzer und Dellen")}
                    {radio("rust", "Rostschäden")}
                    {radio("hail", "Hagelschaden")}
                    {radio("nonSmoker", "Nichtraucherfahrzeug")}
                  {radio("registered", "Fahrzeug angemeldet")}
                </details>
              </div>
            </>}
            {step === 3 && <>
              <p className={styles.summary}>{make} {model} · {values.month}/{values.year} · {values.mileage} · {photos.length} {photos.length === 1 ? "Foto" : "Fotos"}</p>
              <div className={styles.pair}>
                {input("firstName", "Vorname *", { autoComplete: "given-name", maxLength: 80 })}
                {input("lastName", "Nachname *", { autoComplete: "family-name", maxLength: 80 })}
              </div>
              {input("phone", "Telefonnummer *", { autoComplete: "tel", type: "tel", maxLength: 35 })}
              {input("email", "E-Mail-Adresse *", { autoComplete: "email", type: "email", maxLength: 254 })}
              <div className={styles.pair}>
                {input("zip", "Postleitzahl *", { autoComplete: "postal-code", inputMode: "numeric", maxLength: 5 })}
                {input("city", "Ort", { autoComplete: "address-level2", maxLength: 100 })}
              </div>
              <details className={styles.extra}>
                <summary>Kontaktwunsch & Erreichbarkeit</summary>
                {select("preference", "Bevorzugte Kontaktart", choices.preference)}
                {input("availability", "Bevorzugte Erreichbarkeit", { maxLength: 160, placeholder: "z. B. werktags ab 16 Uhr" })}
              </details>
              <label className={styles.consent}>
                <input type="checkbox" name="privacy" aria-required checked={values.privacy} aria-invalid={!!errors.privacy}
                  onChange={event => change("privacy", event.target.checked)} />
                <span>Ich habe die <a href="/datenschutz" target="_blank" rel="noopener" className="underline">Datenschutzerklärung</a> gelesen und möchte zu meiner Anfrage kontaktiert werden. *{error("privacy")}</span>
              </label>
              <label className={styles.consent}>
                <input type="checkbox" name="marketing" checked={values.marketing} onChange={event => change("marketing", event.target.checked)} />
                <span>Ich möchte per E-Mail Angebote von HF E-Autos erhalten. Ich kann diese Einwilligung jederzeit widerrufen. (Optional)</span>
              </label>
              <input name="website" type="text" tabIndex={-1} hidden autoComplete="off" value={values.website} onChange={e => change("website", e.target.value)} />
            </>}
          </fieldset>
          {errors.form && <p className={styles.error} role="alert">{errors.form} <a className="underline" href={`tel:${site.phone.tel}`}>{site.phone.display}</a></p>}
          <div className={styles.buttons}>
            {step > 0 && <button className={styles.back} type="button" aria-label="Zurück" disabled={!!sending || preparing} onClick={() => show(step - 1)}><ArrowLeft size={20} /></button>}
            <button type="submit" className={styles.primary} disabled={!!sending || preparing}>
              {sending || (finalStep ? "Anfrage senden" : "Weiter")} <ArrowRight size={20} />
            </button>
          </div>
          <div className={styles.foot}>
            <span>* Pflichtfelder</span>
            <a href="/datenschutz" target="_blank" rel="noopener">Datenschutz <ArrowUpRight size={14} /></a>
          </div>
        </form>
      )}
    </div>
  );
}
