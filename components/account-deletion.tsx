"use client";

import Link from "next/link";
import { useLanding } from "@/components/landing-provider";
import { defaultConfig } from "@/lib/landing-api";

/** Adresse à donner à Google Play : suppression du compte sans l'app. */
export function AccountDeletion() {
  const { locale, config } = useLanding();
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  const contact = (config.privacy_contact?.trim() || defaultConfig.privacy_contact || "").replace(/^mailto:/, "");
  const subject = t("Supprimer mon espace Nexo", "Delete my Nexo space");
  const body = t(
    "Bonjour,\n\nJe demande la suppression de mon espace Nexo et des données associées.\n\nMon petit nom dans l’app : \nMon appareil (iPhone, Android…) : \nDate approximative de ma première et de ma dernière utilisation : \n",
    "Hello,\n\nPlease delete my Nexo space and the data linked to it.\n\nMy nickname in the app: \nMy device (iPhone, Android…): \nApproximate dates of my first and last use: \n",
  );
  const href = `mailto:${contact}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const steps = [
    t("Ouvre Nexo, puis les Réglages.", "Open Nexo, then Settings."),
    t("Touche « Tes données ».", "Tap “Your data”."),
    t("Touche « Effacer toutes mes données » et confirme.", "Tap “Erase all my data” and confirm."),
  ];
  return <main className="mx-auto max-w-3xl px-6 py-12 sm:px-10 sm:py-16">
    <Link href="/" className="text-sm text-navy underline underline-offset-4">{t("← Accueil", "← Home")}</Link>
    <h1 className="mt-10 text-4xl font-medium tracking-[-0.05em] text-navy sm:text-5xl">{t("Supprimer ton espace Nexo", "Delete your Nexo space")}</h1>
    <section className="mt-10">
      <h2 className="text-xl font-medium text-navy">{t("Depuis l’app", "From the app")}</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-8 text-muted-foreground">{steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p className="mt-3 text-sm leading-8 text-muted-foreground">{t("C’est immédiat et définitif, sur ton appareil et sur nos serveurs.", "It is immediate and permanent, on your device and on our servers.")}</p>
    </section>
    <section className="mt-9">
      <h2 className="text-xl font-medium text-navy">{t("Sans l’app", "Without the app")}</h2>
      <p className="mt-3 text-sm leading-8 text-muted-foreground">{t("Écris-nous. Comme Nexo ne demande ni e-mail ni mot de passe, ces indications nous aident à retrouver ton espace ; nous pourrons te poser une question pour ne pas supprimer celui de quelqu’un d’autre.", "Write to us. Since Nexo asks for no email or password, these details help us find your space; we may ask a question so we do not delete someone else’s.")}</p>
      <a href={href} className="mt-5 inline-flex min-h-12 items-center rounded-full bg-navy px-6 text-sm text-white">{t("Demander la suppression", "Request deletion")}</a>
      <p className="mt-3 text-sm text-muted-foreground">{contact}</p>
    </section>
    <section className="mt-9">
      <h2 className="text-xl font-medium text-navy">{t("Ce qui est supprimé", "What is deleted")}</h2>
      <p className="mt-3 text-sm leading-8 text-muted-foreground">{t("Ton petit nom, ta langue, tes compagnons, l’identifiant créé par l’app, tes appareils, les traces techniques de tes échanges et tes signalements. Rien n’est gardé dans cet espace après. Ton humeur, ton journal, tes notes vocales, tes conversations et tes rappels sont seulement sur ton appareil : supprimer l’app les efface. Ce que Meta a déjà reçu pour te répondre suit ses propres règles.", "Your nickname, language, companions, the identifier created by the app, your devices, the technical records of your exchanges and your reports. Nothing is kept in that space afterwards. Your moods, journal, voice notes, conversations and reminders are only on your device: deleting the app erases them. What Meta already received to answer you follows its own rules.")}</p>
    </section>
    <Link href="/confidentialite" className="mt-10 inline-block text-sm text-navy underline underline-offset-4">{t("Lire la confidentialité", "Read the privacy policy")}</Link>
  </main>;
}
