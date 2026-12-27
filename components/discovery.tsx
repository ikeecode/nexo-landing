import Link from "next/link";
import { DiscoveryRoadmap } from "@/components/discovery-roadmap";
import { NightWatch, Plush } from "@/components/plush";
import { SignupForm } from "@/components/signup-form";
import "./discovery.css";

const DUO = ["jump-1", "jump-2", "jump-3", "jump-4", "jump-5"];
const KEEPER = ["ciel-listen", "ciel-rest", "ciel-think", "ciel-welcome"];
const CURIOUS = ["noir-listen", "noir-think", "noir-welcome"];
const POSES = { talk: ["ciel-listen", "ciel-speak", "ciel-celebrate"], write: ["noir-listen", "noir-think", "noir-celebrate"], breathe: ["ciel-inhale", "ciel-exhale", "ciel-rest"] };

/** Each world rises over the one before like a hill, in the colour it carries. */
function Hill({ turned = false }: { turned?: boolean }) {
  return <svg className="hill" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d={turned ? "M0 74C260 8 520 2 760 46C1010 92 1240 98 1440 30V121H0Z" : "M0 30C230 96 470 104 720 58C960 14 1200 4 1440 66V121H0Z"} /></svg>;
}

export function Discovery({ locale }: { locale: "fr" | "en" }) {
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  const features = [
    { id: "talk", title: t("Parler", "Talk"), description: t("Pas besoin de trouver les mots parfaits. Exprime-toi naturellement.", "You don’t need the perfect words. Speak naturally."), note: t("Dans la démo web, selon la disponibilité du service.", "In the web demo, subject to service availability.") },
    { id: "write", title: t("Écrire", "Write"), description: t("Un mot ou quelques lignes, dans un journal à toi.", "A word or a few lines, in a journal of your own."), note: t("Dans l’application, en préparation.", "In the app, in preparation.") },
    { id: "breathe", title: t("Souffler", "Breathe"), description: t("Une respiration, une ambiance. Une pause, un moment à toi.", "A breath, a soundscape. A pause, a moment of your own."), note: t("Dans la démo web.", "In the web demo.") },
  ] as const;
  const questions = [
    { title: t("Qu’est-ce que Nexo, exactement ?", "What exactly is Nexo?"), answer: t("Nexo prépare un compagnon de bien-être réunissant un chat avec une IA, un journal personnel, des exercices et des espaces de détente. Il est conçu pour t’accompagner dans tes moments du quotidien, sans diagnostic ni promesse de résultat. Cette page présente le projet : elle n’ouvre pas de conversation réelle et ne crée pas de journal. La démo web est accessible via « Essayer Nexo » ; l’application est en préparation.", "Nexo is developing a wellbeing companion combining an AI chat, a personal journal, exercises and spaces to unwind. It is designed to support you in everyday moments, without diagnoses or promises of results. This page introduces the project: it does not start a real conversation or create a journal. The web demo is accessible through ‘Try Nexo’; the app is in preparation.") },
    { title: t("Est-ce que je parle à une vraie personne ?", "Am I talking to a real person?"), answer: t("Non. Dans l’application, Ciel et Noir sont des compagnons animés associés à une intelligence artificielle, pas à des professionnels de santé. Les réponses de l’IA peuvent être inexactes ou inadaptées : garde ton esprit critique et adresse-toi à un professionnel pour un accompagnement médical.", "No. In the app, Ciel and Noir are animated companions connected to artificial intelligence, not healthcare professionals. AI responses may be inaccurate or unsuitable: use your judgement and seek professional medical support when needed.") },
    { title: t("Où vont mes données dans l’application ?", "Where does my data go in the app?"), answer: t("Le journal, les humeurs et les notes vocales du journal restent sur ton appareil. Les messages de la conversation en cours sont envoyés au serveur Nexo, qui fait appel à un modèle d’IA. En mode conversation vocale, l’enregistrement est envoyé au serveur pour être transcrit. Tout ne reste donc pas sur ton appareil.", "Your journal, moods and journal voice notes stay on your device. Messages from the current conversation are sent to the Nexo server, which uses an AI model. In voice conversation mode, the recording is sent to the server for transcription. Not everything stays on your device.") },
    { title: t("Puis-je m’inscrire dès maintenant ?", "Can I sign up now?"), answer: t("Oui, tu peux rejoindre la liste d’attente avec ton adresse e-mail ou ton numéro de téléphone, une note facultative et ton consentement à être contacté au sujet de Nexo. L’inscription n’est confirmée qu’après son enregistrement par le serveur. Aucun compte ni mot de passe n’est créé ; rejoindre la liste ne donne pas encore accès à l’application.", "Yes, you can join the waiting list with your email address or phone number, an optional note and your consent to be contacted about Nexo. Your signup is confirmed only after the server saves it. No account or password is created; joining the list does not yet give you access to the app.") },
    { title: t("Nexo est-il disponible en français ?", "Is Nexo available in English?"), answer: t("L’application est pensée en français et en anglais. Cette page de présentation est également disponible dans les deux langues, via le sélecteur FR/EN. Elle propose une liste d’attente, pas encore de lien de téléchargement ni d’accès à un compte.", "The app is designed in French and English. This introduction is also available in both languages through the FR/EN selector. It offers a waiting list, but not yet a download link or account access.") },
    { title: t("Nexo remplace-t-il un suivi professionnel ?", "Does Nexo replace professional care?"), answer: t("Non. Nexo est un outil de soutien au quotidien, pas un dispositif de diagnostic, de traitement ou de prise en charge des urgences. Il ne remplace pas un professionnel de santé. En cas d’urgence, contacte les services d’urgence de ton pays.", "No. Nexo is a tool for everyday support, not for diagnosis, treatment or emergency care. It does not replace a healthcare professional. In an emergency, contact your country’s emergency services.") },
  ];

  return (
    <div lang={locale} className="discovery-page">
      <NightWatch of="confidentialite" />
      <main id="contenu">
        <section id="accueil" aria-labelledby="hero-title" className="world world-hero">
          <div>
            <h1 id="hero-title" className="huge">{t("Un peu d’espace pour toi.", "A little space for you.")}</h1>
            <p className="lead">{t("Nexo t’invite à poser tes mots, accueillir tes émotions et souffler. À ton rythme.", "Nexo invites you to share your words, make room for your emotions and breathe. At your own pace.")}</p>
            <p className="ways"><Link href="/experience" className="home-button">{t("Essayer Nexo", "Try Nexo")}</Link><Link href="#inscription" className="plain">{t("Rejoindre la liste d’attente", "Join the waiting list")}</Link></p>
          </div>
          <Plush poses={DUO} cover="jump-4" first sizes="(max-width: 767px) 100vw, 52vw" />
        </section>

        <section id="possibilites" aria-labelledby="features-title" className="world world-sky">
          <Hill />
          <h2 id="features-title" className="big">{t("Pas besoin de tout régler. Juste de commencer quelque part.", "You don’t have to fix everything. Just start somewhere.")}</h2>
          {features.map(feature => <article key={feature.id} className="moment">
            <div><h3 className="huge">{feature.title}</h3><p className="lead">{feature.description}</p><p className="aside">{feature.note}</p></div>
            <Plush poses={POSES[feature.id]} />
          </article>)}
        </section>

        <DiscoveryRoadmap locale={locale} />

        <section id="confidentialite" aria-labelledby="privacy-title" className="world world-night">
          <Hill />
          <h2 id="privacy-title" className="big">{t("Tes mots comptent. Savoir où ils vont aussi.", "Your words matter. So does knowing where they go.")}</h2>
          <div className="keeper">
            <div><h3>{t("Sur ton appareil", "On your device")}</h3><p>{t("Ton journal, tes humeurs et tes notes vocales du journal, dans l’application en préparation.", "Your journal, moods and journal voice notes, in the app in preparation.")}</p></div>
            <Plush poses={KEEPER} />
            <div><h3>{t("Avec le serveur Nexo", "With the Nexo server")}</h3><p>{t("Les messages de tes conversations sont à toi. Pour te répondre, Nexo traite ton texte et ta voix en ligne, avec un modèle d’IA. Ton inscription y passe aussi, si tu choisis de la faire.", "The messages in your conversations are yours. To answer you, Nexo processes your text and voice online, with an AI model. Your signup goes there too, if you choose to make one.")}</p></div>
          </div>
          <p><Link href="/confidentialite" className="plain">{t("Lire la politique de confidentialité", "Read the privacy policy")}</Link></p>
        </section>

        <section id="faq" aria-labelledby="faq-title" className="world world-paper faq">
          <Hill turned />
          <div><h2 id="faq-title" className="big">{t("Tu te demandes peut-être…", "You might be wondering…")}</h2><Plush poses={CURIOUS} cover="noir-think" /></div>
          <div>{questions.map((question, index) => <details key={index} name="faq"><summary>{question.title}<span aria-hidden="true" /></summary><p>{question.answer}</p></details>)}</div>
        </section>

        <div id="inscription" className="world world-sky">
          <Hill />
          <SignupForm locale={locale} />
        </div>
      </main>
    </div>
  );
}
