import { useRef, useState } from "react";
import { CalendarDays, Pencil } from "lucide-react";
import { currentMonth } from "@/lib/ankauf/schema";
import styles from "./form.module.css";

const months = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const statuses = ["Abgelaufen", "Keine HU"];

export function HuPicker({ value, onChange, invalid }: {
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
}) {
  const today = currentMonth();
  const years = Array.from({ length: 4 }, (_, i) => String(Number(today.slice(0, 4)) + i));
  const [year, setYear] = useState("");
  const group = useRef<HTMLDivElement>(null);
  const selected = statuses.includes(value) ? value : value.replace(/^(\d{4})-(\d{2})$/, "$2 / $1");

  function choose(date: string) {
    onChange(date);
    setYear("");
    requestAnimationFrame(() => group.current?.querySelector("button")?.focus({ preventScroll: true }));
  }

  return (
    <div ref={group} className={styles.hu} role="group" aria-labelledby="hu-label" data-invalid={invalid} aria-describedby={invalid ? "hu-error" : undefined} tabIndex={-1}>
      <span id="hu-label">TÜV / HU gültig bis *</span>
      {value ? (
        <button type="button" className={styles.huSelected} onClick={() => {
          const editYear = years.includes(value.slice(0, 4)) ? value.slice(0, 4) : "";
          setYear(editYear);
          onChange("");
          requestAnimationFrame(() => group.current?.querySelector<HTMLButtonElement>(
            editYear ? "[aria-pressed=true]" : "button"
          )?.focus());
        }}>
          <CalendarDays size={18} /> {selected} <span>Ändern</span> <Pencil size={14} />
        </button>
      ) : (
        <>
          <div className={styles.years} role="group" aria-label="HU-Jahr">
            {years.map(item => (
              <button type="button" key={item} aria-pressed={year === item}
                onClick={() => setYear(item)}>{item}</button>
            ))}
          </div>
          {year && (
            <div className={styles.months} role="group" aria-label={`HU-Monat in ${year}`}>
              {months.map((month, index) => {
                const date = `${year}-${String(index + 1).padStart(2, "0")}`;
                return <button type="button" key={date} disabled={date < today}
                  onClick={() => choose(date)}>{month}</button>;
              })}
            </div>
          )}
          <div className={styles.statuses}>
            {statuses.map(status => <button key={status} type="button" onClick={() => choose(status)}>{status}</button>)}
          </div>
          {invalid && <span id="hu-error" className={styles.error} role="alert">{year ? "Bitte den Monat auswählen." : "Bitte Jahr oder HU-Status auswählen."}</span>}
        </>
      )}
    </div>
  );
}
