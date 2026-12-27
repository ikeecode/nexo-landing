"use client";

import { useEffect, useRef } from "react";
import type { Locale } from "@/lib/landing-api";
import "./help-sheet.css";

// Only the lines the app lists without a "to verify" note. Everyone else is sent to the directory.
const lines = [
  { fr: "France", en: "France", number: "3114" },
  { fr: "Canada, États-Unis", en: "Canada, United States", number: "988" },
  { fr: "Royaume-Uni, Irlande", en: "United Kingdom, Ireland", number: "116 123" },
];

export function HelpSheet({ locale, open, onClose }: { locale: Locale; open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  return <dialog ref={dialog} className="help-sheet" aria-labelledby="help-title" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="help-sheet-body">
      <h2 id="help-title">{t("Parle à quelqu’un, maintenant.", "Talk to someone, right now.")}</h2>
      <p>{t("Nexo n’est pas un service d’urgence. Au bout de ces numéros, il y a des personnes, jour et nuit, gratuitement.", "Nexo is not an emergency service. These numbers reach real people, day and night, free of charge.")}</p>
      <ul>
        {lines.map(line => <li key={line.number}><a href={`tel:${line.number.replace(/\s/g, "")}`}><strong>{line.number}</strong><span>{line[locale]}</span></a></li>)}
        <li><a href="https://findahelpline.com" rel="noreferrer"><strong>{t("Ailleurs", "Elsewhere")}</strong><span>findahelpline.com</span></a></li>
      </ul>
      <p>{t("Si tu es en danger immédiat, appelle les urgences de ton pays. Dans l’Union européenne, c’est le 112.", "If you are in immediate danger, call your country’s emergency number. In the European Union, it is 112.")}</p>
      <button type="button" onClick={onClose}>{t("Fermer", "Close")}</button>
    </div>
  </dialog>;
}
