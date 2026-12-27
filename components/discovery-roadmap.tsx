import Link from "next/link";

export function DiscoveryRoadmap({ locale }: { locale: "fr" | "en" }) {
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  const steps: { id: string; status: string; title: string; description: string; detail: string }[] = [
    {
      id: "demo", status: t("Aujourd’hui, dans la démo web", "Today, in the web demo"),
      title: t("Un premier espace pour toi", "A first space for you"),
      description: t("Parler à la voix, échanger par chat, se détendre ou respirer : l’expérience web permet de découvrir l’univers Nexo.", "Talk by voice, chat, unwind or breathe: the web experience offers a first feel for Nexo."),
      detail: t("Les échanges avec l’IA dépendent de la disponibilité du service. Cette démo n’est pas l’application complète.", "AI conversations depend on service availability. This demo is not the full app."),
    },
    {
      id: "app", status: t("En préparation, dans l’application", "In preparation, in the app"),
      title: t("Un compagnon au quotidien", "An everyday companion"),
      description: t("Réunir les conversations, un journal personnel et des espaces de pause autour de Ciel ou Noir. Un lieu à retrouver à ton rythme.", "Bring conversations, a personal journal and spaces to pause together with Ciel or Noir. Somewhere to return to at your own pace."),
      detail: t("La liste d’attente est ouverte ; l’inscription ne donne pas encore accès à l’application.", "The waiting list is open; signing up does not yet give access to the app."),
    },
    {
      id: "reminders", status: t("Prévu, dans l’application", "Planned, in the app"),
      title: t("Une invitation, jamais une obligation", "An invitation, never an obligation"),
      description: t("Des rappels que tu programmes, et, si tu le souhaites, des invitations de Nexo à prendre un moment pour toi. Tu choisis les horaires et les types de rappels que tu souhaites recevoir.", "Reminders you schedule, and, if you wish, invitations from Nexo to take a moment for yourself. You choose the times and types of reminders you want to receive."),
      detail: t("Uniquement avec ton accord. Tu pourras les modifier, les mettre en pause ou les désactiver. Ce n’est pas une surveillance de ton état ; cette fonction n’est pas encore disponible.", "Only with your permission. You will be able to change, pause or disable them. This is not monitoring how you feel; this feature is not available yet."),
    },
    {
      id: "classic-plush", status: t("À venir, une peluche classique", "Future, a classic plush"),
      title: t("Ciel ou Noir, à serrer contre toi", "Ciel or Noir, to hold close"),
      description: t("D’abord, imaginer Ciel et Noir en peluches classiques, sans connexion. Une présence toute simple, loin des écrans.", "First, imagine Ciel and Noir as classic, non-connected plush companions. A simple presence, away from screens."),
      detail: t("Une intention pour la suite, pas un produit disponible ni une précommande.", "An idea for the future, not an available product or a preorder."),
    },
    {
      id: "connected-plush", status: t("Plus loin, une peluche connectée", "Further ahead, a connected plush"),
      title: t("Explorer une autre forme de présence", "Explore another way to be there"),
      description: t("Après la peluche classique, explorer une version connectée, dans la continuité de l’univers Nexo.", "After the classic plush, explore a connected version as part of the Nexo world."),
      detail: t("Une piste à explorer : son fonctionnement reste à définir, sans fonctionnalité technique ni date annoncée.", "An idea to explore: how it would work is still to be defined, with no technical features or dates announced."),
    },
  ];

  return (
    <section id="parcours" aria-labelledby="roadmap-title" aria-describedby="roadmap-note" className="world world-paper">
      <svg className="hill" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 74C260 8 520 2 760 46C1010 92 1240 98 1440 30V121H0Z" /></svg>
      <div id="roadmap" className="path">
        <div className="path-intro">
          <h2 id="roadmap-title" className="big">{t("Le chemin se dessine.", "The journey ahead.")}</h2>
          <p id="roadmap-note" className="aside">{t("Une vision qui peut évoluer, pas un calendrier de lancement. Aucune date annoncée.", "An evolving vision, not a launch schedule. No dates have been announced.")}</p>
          <p className="aside">
            {t("Suivre l’aventure sur Instagram", "Follow the journey on Instagram")}<br />
            <a href="https://www.instagram.com/nexo.companion" rel="noreferrer" aria-label={t("Nexo sur Instagram : @nexo.companion", "Nexo on Instagram: @nexo.companion")} className="plain">@nexo.companion</a>
          </p>
        </div>
        <ol role="list">
          {steps.map(step => (
            <li key={step.id} data-roadmap-step={step.id}>
              <p data-roadmap-status>{step.status}</p>
              <h3>{step.title}</h3>
              <p className="path-text">{step.description}</p>
              <p className="aside">{step.detail}</p>
              {step.id === "demo" && <p><Link href="/experience" className="plain">{t("Essayer Nexo", "Try Nexo")}</Link></p>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
