"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CarFront, ChevronRight, FileDown, LoaderCircle, Inbox as InboxIcon, LockKeyhole, LogOut, Mail, Phone, RefreshCw, Search, X } from "lucide-react";
import { formatMileage, statuses, type Lead } from "@/lib/ankauf/schema";
import { LeadDetails } from "./LeadDetails";
import { listLeads, login, logout, updateLead } from "./actions";

const control = "min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-base outline-blue-600 sm:text-sm";
const primary = "flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#114ee5] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const secondary = "flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50";
const label = "grid gap-2 text-sm font-medium";
const errorText = "text-sm text-red-700";
const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

export function Login({ local, configured }: { local: boolean; configured: boolean }) {
  const [error, submit, pending] = useActionState(login, "");
  return (
    <form action={submit} className="mx-auto mt-10 grid max-w-md gap-5 rounded-3xl border border-slate-200 bg-white p-7 shadow-lg shadow-slate-200/50 sm:mt-20 sm:p-10">
      <div className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><LockKeyhole size={23} /></div>
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Admin-Anmeldung</h1>
        <p className="mt-2 text-sm text-slate-500">{local ? "Lokaler Testbetrieb" : "HF E-Autos · Ankaufsanfragen"}</p>
      </div>
      {!local && <label className={label}>E-Mail-Adresse<input className={control} name="email" type="email" autoComplete="username" required /></label>}
      <label className={label}>Passwort<input className={control} name="password" type="password" autoComplete="current-password" required /></label>
      {(!configured || error) && <p className={errorText} role="alert">{!configured ? "Die Anmeldung ist noch nicht eingerichtet." : error}</p>}
      <button className={primary} disabled={pending || !configured}>{pending ? "Anmeldung läuft …" : "Anmelden"}</button>
    </form>
  );
}

type Page = NonNullable<Awaited<ReturnType<typeof listLeads>>>;
const colors = {
  "Neu": "bg-blue-50 text-blue-700",
  "Kontaktiert": "bg-amber-50 text-amber-800",
  "Angebot erstellt": "bg-violet-50 text-violet-800",
  "Gekauft": "bg-green-50 text-green-800",
  "Abgesagt": "bg-slate-100 text-slate-600",
};

function PdfButton({ lead, onError, disabled }: { lead: Lead; onError: (message: string) => void; disabled: boolean }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    onError("");
    try {
      const response = await fetch(`/admin/leads/${lead.id}/pdf`, { cache: "no-store" });
      if (response.status === 401) return onError("Sitzung abgelaufen. Bitte melden Sie sich erneut an.");
      if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `HF-Ankaufsanfrage-${lead.id.slice(0, 8)}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      onError("PDF konnte nicht erstellt werden. Bitte versuchen Sie es erneut.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" disabled={disabled || busy} onClick={download} aria-busy={busy}
      aria-label={`PDF herunterladen für ${lead.make} ${lead.model}, ${lead.name}`}
      title="PDF mit gespeicherten Angaben und internen Notizen herunterladen"
      className="flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-100 bg-blue-50 px-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50">
      {busy ? <LoaderCircle size={17} className="animate-spin" /> : <FileDown size={17} />} PDF
    </button>
  );
}

export function Inbox({ initial, local }: { initial: Page; local: boolean }) {
  const [result, setResult] = useState(initial);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ query: "", status: "", page: 0 });
  const [active, setActive] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const { count, leads, size } = result;

  async function load(next: typeof filters, afterSave = false) {
    setLoading(true);
    setSaved(afterSave);
    setError("");
    try {
      let page = await listLeads(next);
      if (page && !page.leads.length && next.page > 0) {
        next = { ...next, page: next.page - 1 };
        page = await listLeads(next);
      }
      if (!page) return window.location.reload();
      setResult(page);
      setFilters(next);
    } catch {
      setError("Die Liste konnte nicht aktualisiert werden. Bitte versuchen Sie es erneut.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="mb-1 text-sm font-medium text-blue-700">{local ? "Lokaler Testbetrieb" : "HF E-Autos · Admin"}</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ankaufsanfragen</h1>
        </div>
        <form action={logout}><button className={secondary}><LogOut size={16} /> Abmelden</button></form>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <form onSubmit={event => { event.preventDefault(); void load({ ...filters, query, page: 0 }); }}>
          <fieldset disabled={loading} className="flex flex-wrap gap-3 p-5">
            <label className="relative flex min-w-0 grow basis-64 items-center">
              <Search size={18} className="absolute left-3 text-slate-400" />
              <input aria-label="Suche" type="search" value={query} onChange={event => setQuery(event.target.value)} maxLength={120}
                placeholder="Fahrzeug, Name, E-Mail, Telefon oder PLZ" className={control + " w-full pl-10!"} />
            </label>
            <select className={control + " grow sm:grow-0"} aria-label="Status filtern" value={filters.status}
              onChange={event => void load({ status: event.target.value, query, page: 0 })}>
              <option value="">Alle Status</option>
              {statuses.map(status => <option key={status}>{status}</option>)}
            </select>
            <button className={primary}>Suchen</button>
            <button type="button" className={secondary} aria-label="Aktualisieren" onClick={() => void load({ ...filters, query })}>
              <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
            </button>
          </fieldset>
        </form>
        {error && <p className={errorText + " px-5 pb-4"} role="alert">{error}</p>}
        {saved && <p role="status" className="px-5 pb-4 text-sm text-green-700">Änderungen gespeichert.</p>}
        <div className="hidden grid-cols-[2fr_2fr_1.2fr_1.2fr_20px] gap-4 border-y border-slate-200 bg-slate-50 py-3 pr-[120px] pl-6 text-xs font-medium text-slate-500 md:grid">
          <span>Fahrzeug</span><span>Kontakt</span><span>Eingang</span><span>Status</span>
        </div>
        {leads.map(lead => (
          <div key={lead.id} className="relative flex items-center border-b border-slate-100 md:pr-6">
            <button type="button" disabled={loading} onClick={() => { setActive(lead); setSaved(false); }}
              className="grid min-w-0 flex-1 cursor-pointer grid-cols-2 items-center gap-3 px-5 py-5 text-left text-sm wrap-anywhere hover:bg-blue-50/50 md:grid-cols-[2fr_2fr_1.2fr_1.2fr_20px] md:gap-4 md:px-6">
              <span className="max-md:col-span-2 max-md:pr-20"><strong>{lead.make} {lead.model}</strong><span className="mt-1 block text-slate-500">{lead.year} · {formatMileage(lead)}</span></span>
              <span className="max-md:col-span-2">{lead.name}<span className="mt-1 block text-slate-500">{lead.email}</span></span>
              <span className="text-slate-500">{date.format(new Date(lead.created_at))}</span>
              <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${colors[lead.status]}`}>{lead.status}</span>
              <ChevronRight className="hidden text-slate-400 md:block" size={18} />
            </button>
            <div className="max-md:absolute max-md:top-5 max-md:right-4">
              <PdfButton lead={lead} onError={setError} disabled={loading} />
            </div>
          </div>
        ))}
        {!leads.length && (
          <div className="grid justify-items-center gap-3 px-5 py-20 text-center">
            <InboxIcon className="text-slate-400" size={36} />
            <p>{filters.status || filters.query ? "Keine passenden Anfragen gefunden." : "Noch keine Ankaufsanfragen eingegangen."}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 text-sm text-slate-500">
          {count > 0 ? `${1 + filters.page * size}–${filters.page * size + leads.length} von ${count}` : "0 Anfragen"}
          {count > size && <div className="flex gap-2">
            <button className={secondary} disabled={loading || !filters.page} onClick={() => void load({ ...filters, page: filters.page - 1 })}>Zurück</button>
            <button className={secondary} disabled={loading || (filters.page + 1) * size >= count} onClick={() => void load({ ...filters, page: filters.page + 1 })}>Weiter</button>
          </div>}
        </div>
      </div>
      {active && <Details lead={active} close={() => setActive(null)} saved={() => { setActive(null); void load(filters, true); }} />}
    </div>
  );
}

function Details({ lead, close, saved }: { lead: Lead; close: () => void; saved: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [pdfError, setPdfError] = useState("");
  useEffect(() => { dialog.current?.showModal(); }, []);

  async function save(form: FormData) {
    setPending(true);
    try {
      const result = await updateLead({ id: lead.id, revision: lead.revision, status: form.get("status"), notes: form.get("notes") });
      if (result === "saved") return saved();
      setError(result === "expired" ? "Sitzung abgelaufen. Bitte melden Sie sich erneut an."
        : "Die Anfrage wurde inzwischen geändert. Bitte aktualisieren Sie die Liste.");
    } catch {
      setError("Fehler beim Speichern. Bitte versuchen Sie es erneut.");
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} onCancel={event => { if (pending) event.preventDefault(); else close(); }}
      aria-labelledby="lead-title" className="m-auto max-h-[92dvh] w-[94vw] max-w-2xl rounded-3xl p-6 text-[#101d36] shadow-xl backdrop:bg-slate-950/45 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500"><CarFront size={17} />{date.format(new Date(lead.created_at))}</div>
          <h2 id="lead-title" className="mt-2 text-2xl font-semibold wrap-anywhere">{lead.make} {lead.model}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <PdfButton lead={lead} onError={setPdfError} disabled={pending} />
          <button className={secondary} type="button" onClick={close} disabled={pending} aria-label="Schließen"><X size={17} /></button>
        </div>
      </div>
      {pdfError && <p role="alert" className={errorText + " mt-3"}>{pdfError}</p>}
      <div className="my-5 grid gap-2 rounded-xl bg-blue-50 p-4 text-sm wrap-anywhere">
        <strong>{lead.name} · {lead.zip} {lead.details?.city}</strong>
        <a href={`mailto:${lead.email}`} className="flex items-center gap-2 text-blue-700"><Mail size={15} />{lead.email}</a>
        {lead.phone && <a href={`tel:${lead.phone}`} className="flex items-center gap-2 text-blue-700"><Phone size={15} />{lead.phone}</a>}
      </div>
      <LeadDetails lead={lead} />
      <form className="mt-5 grid gap-4 border-t border-slate-200 pt-5" onSubmit={event => {
        event.preventDefault(); void save(new FormData(event.currentTarget));
      }}>
        <label className={label}>Status<select className={control} name="status" defaultValue={lead.status}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
        <label className={label}>Interne Notizen<textarea name="notes" className={control} defaultValue={lead.notes} rows={3} maxLength={5000} /></label>
        {error && <p role="alert" className={errorText}>{error}</p>}
        <button className={primary} disabled={pending}>{pending ? "Wird gespeichert …" : "Änderungen speichern"}</button>
      </form>
    </dialog>
  );
}
