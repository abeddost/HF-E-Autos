import type { Metadata } from "next";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Plus } from "lucide-react";
import "@fontsource-variable/manrope";
import { PurchaseProcess } from "@/components/ankauf/PurchaseProcess";
import { SellerForm } from "@/components/ankauf/SellerForm";
import { site } from "@/lib/site";
import styles from "./sell.module.css";

export const metadata: Metadata = {
  title: "E-Auto verkaufen in Wiesbaden",
  description: "Bieten Sie HF E-Autos Ihr Elektroauto direkt zum Kauf an. Wir bewerten Fahrzeug und Batterie persönlich, kostenlos und unverbindlich.",
  alternates: { canonical: "/auto-verkaufen" },
};

const questions = [
  ["Welche Fahrzeuge kaufen Sie an?", "Wir kaufen Elektroautos und Hybride verschiedener Hersteller an. Falls Ihr Modell in der Liste fehlt, können Sie es im Formular selbst eintragen."],
  ["Muss ich den Batteriezustand kennen?", "Nein. Lassen Sie die Felder für die Kapazität und den State of Health (SoH) einfach frei. Wir können die Batterie in Wiesbaden prüfen."],
  ["Was brauche ich für den Termin?", "Bringen Sie beide Teile der Zulassungsbescheinigung, Ihren Ausweis, alle Schlüssel und die Ladekabel mit. Wartungsnachweise und ein vorhandener Batteriebericht helfen bei der Bewertung."],
  ["Muss ich bei Ihnen ein anderes Fahrzeug kaufen?", "Nein, wir kaufen Ihr E-Auto auch unabhängig von einem Fahrzeugkauf bei uns an."],
];

export default function SellPage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="sell-heading">
        <div className={styles.intro}>
          <Image src="/images/ankauf-abend.webp" alt="" fill priority quality={90} sizes="(max-width: 899px) 100vw, 55vw" />
          <div className={styles.copy}>
            <p className={styles.kicker}>Direktankauf in Wiesbaden</p>
            <h1 id="sell-heading">E-Auto <br />verkaufen.</h1>
            <p className={styles.description}>Wir bewerten Ihr Fahrzeug persönlich, kostenlos und unverbindlich.</p>
          </div>
          <a className={styles.more} href="#ablauf">
            <span><ArrowDown size={18} strokeWidth={1.6} /></span> So funktioniert der Ankauf
          </a>
        </div>
        <SellerForm />
      </section>
      <PurchaseProcess />
      <section className={styles.faq} aria-labelledby="faq-heading">
        <div className={styles.questions}>
          <h2 id="faq-heading">Häufige Fragen</h2>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}<Plus size={21} strokeWidth={1.6} /></summary>
              <p>{answer}</p>
            </details>
          ))}
          <p>Lieber persönlich? <a href={`tel:${site.phone.tel}`}>{site.phone.display} <ArrowUpRight size={17} /></a></p>
        </div>
        <div className={styles.detail}>
          <Image src="/images/ankauf-laden.webp" alt="Ladekabel am Ladeanschluss eines silbernen Elektroautos" fill sizes="(max-width: 899px) 100vw, 48vw" />
        </div>
      </section>
    </div>
  );
}
