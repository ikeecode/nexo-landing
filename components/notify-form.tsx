"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { errorMessage, POLICY_VERSION, postJson, type Locale } from "@/lib/landing-api";
import { makeSignupSchema } from "@/lib/signup-schema";

const subscribe = () => () => {};
type Problem = { field: "email" | "consent" | "send"; text: string };

// Same endpoint, schema and consent as SignupForm; email only. Phone and notes stay on /decouvrir.
export function NotifyForm({ locale }: { locale: Locale }) {
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [status, setStatus] = useState<"idle" | "sending" | "registered">("idle");
  const [problem, setProblem] = useState<Problem | null>(null);
  const request = useRef<AbortController | null>(null);
  const done = useRef<HTMLParagraphElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (status === "registered") done.current?.focus(); }, [status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = makeSignupSchema(locale).safeParse({ email: data.get("email"), phone: "", note: "", consent: data.get("consent") === "on" });
    const email = String(data.get("email") ?? "").trim();
    if (!result.success || !email) {
      const issue = email ? result.error?.issues.find(item => item.path[0] === "email") : { message: t("Écris ton adresse e-mail.", "Enter your email address.") };
      const field = issue ? "email" : "consent";
      setProblem({ field, text: issue?.message ?? t("Coche la case pour qu’on puisse t’écrire.", "Tick the box so we can write to you.") });
      (form.elements.namedItem(field) as HTMLInputElement).focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setProblem(null);
    setStatus("sending");
    try {
      const response = await postJson("waitlist", { email: result.data.email, locale, consent: true, policy_version: POLICY_VERSION }, 201, controller.signal);
      const body = await response.json() as { status?: unknown } | null;
      if (body?.status !== "registered") throw new Error("Invalid response");
      if (!controller.signal.aborted) setStatus("registered");
    } catch (error) {
      if (!controller.signal.aborted) { setStatus("idle"); setProblem({ field: "send", text: errorMessage(error, locale) }); }
    } finally { request.current = null; }
  }

  if (status === "registered") return <p ref={done} tabIndex={-1} role="status" className="notify-done">{t("Merci. On te fera signe dès que Nexo sera disponible.", "Thank you. We’ll let you know as soon as Nexo is available.")}</p>;
  return <form className="notify" noValidate onSubmit={submit} aria-busy={status === "sending"}>
    <fieldset disabled={!ready || status === "sending"}>
      <label htmlFor="notify-email">{t("Ton adresse e-mail", "Your email address")}</label>
      <input id="notify-email" name="email" type="email" autoComplete="email" maxLength={254} aria-invalid={problem?.field === "email"} aria-describedby="notify-problem" />
      <label className="notify-consent"><input name="consent" type="checkbox" aria-invalid={problem?.field === "consent"} aria-describedby="notify-problem" /><span>{t("J’accepte que Nexo m’écrive au sujet du lancement. Je peux changer d’avis.", "Nexo may write to me about the launch. I can change my mind.")}</span></label>
      <button type="submit" className="home-button">{status === "sending" ? t("Envoi…", "Sending…") : t("Me prévenir", "Let me know")}</button>
    </fieldset>
    <p id="notify-problem" role="alert" className="notify-problem">{problem?.text}</p>
    <p className="notify-other"><Link href="/decouvrir#inscription">{t("Plutôt par téléphone", "By phone instead")}</Link></p>
  </form>;
}
