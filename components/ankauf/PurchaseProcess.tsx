"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./process.module.css";

const stages = [
  ["Fahrzeug beschreiben", "Geben Sie Modell, Erstzulassung und Kilometerstand an. Wenn Sie möchten, ergänzen Sie Fotos und Angaben zur Batterie."],
  ["Einschätzung erhalten", "Wir prüfen Ihre Angaben und melden uns persönlich mit einer ersten Preiseinschätzung bei Ihnen."],
  ["Termin vereinbaren", "Gemeinsam finden wir einen Termin in Wiesbaden. Dort sehen wir uns Ihr Fahrzeug an und prüfen die Batterie."],
  ["Angebot prüfen und verkaufen", "Nach dem Fahrzeugcheck nennen wir Ihnen unseren Kaufpreis. Wenn Sie einverstanden sind, schließen wir den Kaufvertrag ab."],
];

export function PurchaseProcess() {
  const svg = useRef<SVGSVGElement>(null);
  const road = useRef<SVGPathElement>(null);
  const car = useRef<SVGGElement>(null);
  const [active, setActive] = useState(1);

  useEffect(() => {
    const path = road.current!;
    const length = path.getTotalLength();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function draw() {
      frame = 0;
      const rect = svg.current!.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const ratio = reduced.matches ? 0.39 : Math.min(.9, Math.max(.11, (window.innerHeight * .55 - rect.top) / rect.height));
      const position = path.getPointAtLength(length * ratio);
      const ahead = path.getPointAtLength(length * ratio + 2);
      // Counteract the narrow road on mobile so the car and trees stay in proportion.
      const scale = (rect.width / 260) / (rect.height / 780);
      svg.current!.style.setProperty("--aspect", String(scale));
      const angle = Math.atan2((position.x - ahead.x) * scale, ahead.y - position.y) * 180 / Math.PI;
      car.current!.setAttribute("transform", `translate(${position.x} ${position.y}) scale(1 ${scale}) rotate(${angle}) translate(-23 0)`);
      setActive(reduced.matches ? 3 : Math.min(3, Math.floor(ratio * 4)));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    draw();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduced.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section id="ablauf" className={styles.process} aria-labelledby="process-title">
      <div className={styles.intro}>
        <h2 id="process-title">So funktioniert <br />der Ankauf</h2>
        <p>Vom ersten Kontakt bis zur Übergabe Ihres E-Autos in vier Schritten.</p>
      </div>
      <div className={styles.illustration} aria-hidden="true">
        <svg ref={svg} viewBox="0 0 260 780" preserveAspectRatio="none" fill="none">
          <defs>
            <linearGradient id="hf-paint">
              <stop stopColor="#727e8b" /><stop offset=".14" stopColor="#f9fafb" />
              <stop offset=".57" stopColor="#e0e5e9" /><stop offset=".8" stopColor="#fff" /><stop offset="1" stopColor="#8793a1" />
            </linearGradient>
            <linearGradient id="hf-glass" x1="0" x2="1" y1="0" y2="1">
              <stop stopColor="#0d1925" /><stop offset=".49" stopColor="#3c5269" /><stop offset=".63" stopColor="#192838" /><stop offset="1" stopColor="#101a22" />
            </linearGradient>
            <radialGradient id="hf-leaves" cx=".28" cy=".2" r=".85">
              <stop stopColor="#d0d89d" /><stop offset=".49" stopColor="#a2af73" /><stop offset="1" stopColor="#536241" />
            </radialGradient>
            <pattern id="hf-grit" width="9" height="10" patternUnits="userSpaceOnUse">
              <rect width="9" height="10" fill="#343a44" />
              <circle cx="2" cy="3" r=".65" fill="#242a32" /><circle cx="7" cy="8" r=".65" fill="#434a52" />
            </pattern>
            <g id="hf-tree" style={{ transform: "scaleY(var(--aspect, 1))" }}>
              <ellipse cx="8" cy="9" rx="22" ry="24" fill="#414c32" opacity=".14" />
              <path d="M-21 -6Q-23 -16 -12 -18Q-6 -26 2 -22Q13 -25 17 -16Q24 -10 21 -3Q27 8 18 13Q16 22 6 21Q-4 28 -12 20Q-22 20 -21 10Q-28 1 -21 -6Z" fill="url(#hf-leaves)" />
              <path d="M-17 1Q-16 -14 -3 -14L-8 -10L6 -13L-4 -5L1 -6L-7 -1L-11 -5Z" fill="#fff" opacity=".22" />
            </g>
            <path id="hf-road" ref={road} d="M167 -10 C167 97 88 165 88 294 S176 460 176 575 S112 728 112 790" />
          </defs>
          <use href="#hf-road" stroke="#ebebe7" strokeWidth="114" />
          <use href="#hf-road" stroke="#bcbfba" strokeWidth="106" />
          <use href="#hf-road" stroke="url(#hf-grit)" strokeWidth="101" />
          <use href="#hf-road" stroke="#f6f5ee" strokeWidth="93" />
          <use href="#hf-road" stroke="url(#hf-grit)" strokeWidth="90" />
          <use href="#hf-road" stroke="#faf9ef" strokeWidth="2.4" strokeDasharray="19 21" />
          <use href="#hf-tree" transform="translate(60 81) scale(1.02)" />
          <use href="#hf-tree" transform="translate(50 114) scale(.71)" />
          <use href="#hf-tree" transform="translate(188 233) scale(1.02)" />
          <use href="#hf-tree" transform="translate(203 268) scale(.82)" />
          <use href="#hf-tree" transform="translate(174 273) scale(.54)" />
          <use href="#hf-tree" transform="translate(54 449) scale(1.07)" />
          <use href="#hf-tree" transform="translate(65 482) scale(.7)" />
          <use href="#hf-tree" transform="translate(230 680) scale(.8)" />
          <use href="#hf-tree" transform="translate(211 709) scale(.67)" />
          <g ref={car} transform="translate(65 294)">
            <rect x="-15" y="-35" width="35" height="76" rx="11" fill="#0b1018" opacity=".55" />
            <rect x="-18" y="-26" width="36" height="49" rx="5" fill="#080e18" />
            <path d="M-16 -30 Q-16 -37 0 -37Q16 -37 16 -30L17 25Q16 37 0 38Q-16 37 -17 25Z" fill="url(#hf-paint)" stroke="#8495a4" />
            <path d="M-14 -30L-6 -32M14 -30L6 -32" stroke="#df492c" strokeWidth="2" strokeLinecap="round" />
            <path d="M-14 -24Q0 -29 14 -24L11 -13Q0 -15 -11 -13Z M-11 5Q0 3 11 5L14 17Q0 14 -14 17Z" fill="url(#hf-glass)" />
            <rect x="-10" y="-12" width="20" height="15" rx="2" fill="url(#hf-glass)" />
            <path d="M-15 -21L-12 -10V4L-15 14Z M15 -21L12 -10V4L15 14Z" fill="#182739" />
            <path d="M-15 8L-19 10M15 8L19 10" stroke="#f1f3f5" strokeWidth="3" strokeLinecap="round" />
            <path d="M-15 24Q-14 32 -6 32L-11 30Z M15 24Q14 32 6 32L11 30Z" fill="#293d50" />
            <path d="M-13 30L-8 32M13 30L8 32" stroke="#ecfbff" strokeWidth="1.5" />
            <path d="M-6 35Q0 36 6 35" stroke="#434e58" />
          </g>
        </svg>
      </div>
      <ol className={styles.list}>
        {stages.map(([title, copy], i) => (
          <li key={title}>
            <span data-active={active >= i}>{i + 1}</span>
            <div><h3>{title}</h3><p>{copy}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}
