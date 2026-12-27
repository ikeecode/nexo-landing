"use client";

import Image from "next/image";
import { Breathing } from "@/components/breathing";
import { Relaxation } from "@/components/relaxation";
import { DemoChat, type SavedChat } from "@/components/demo-chat";
import { RealtimeVoice } from "@/components/realtime-voice";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type DemoLocale } from "@/lib/demo-api";
import "./demo-hub.css";

const copy = {
  fr: {
    menu: "Choisir une activité", voice: "Voix", chat: "Chat", relaxation: "Détente", breathing: "Respiration",
    invitation: "Un moment qui t’appartient.", back: "Les activités", unavailableLabel: "Indisponible",
    voiceHint: "À voix haute", chatHint: "Avec tes mots", relaxationHint: "En silence", breathingHint: "Les yeux fermés",
    unavailable: "Cette activité n’est pas encore disponible ici. Tu peux déjà essayer Détente et Respiration.",
    continue: "Rejoindre la liste d’attente",
    chatTitle: "Un espace pour tes mots", voiceTitle: "Commence avec ta voix",
  },
  en: {
    menu: "Choose an activity", voice: "Voice", chat: "Chat", relaxation: "Relaxation", breathing: "Breathing",
    invitation: "A moment that belongs to you.", back: "All activities", unavailableLabel: "Unavailable",
    voiceHint: "Out loud", chatHint: "In your words", relaxationHint: "In silence", breathingHint: "Eyes closed",
    unavailable: "This activity is not available here yet. You can already try Relaxation and Breathing.",
    continue: "Join the waitlist",
    chatTitle: "A little space for your words", voiceTitle: "Start with your voice",
  },
};
export type Activity = "voice" | "chat" | "relaxation" | "breathing";
const activities = ["voice", "chat", "relaxation", "breathing"] as const;
const activityImages = {
  voice: "/media/demo/ciel-speak.webp",
  chat: "/media/demo/noir-listen.webp",
  relaxation: "/media/demo/rose-meditating.webp",
  breathing: "/media/demo/ciel-inhale.webp",
} satisfies Record<Activity, string>;
function Seat({ activity }: { activity: Activity }) {
  return <span className="demo-seat-place" aria-hidden="true"><span className="demo-seat-figure"><Image src={activityImages[activity]} alt="" width={480} height={480} sizes="72px" draggable={false} /></span></span>;
}
const actionClass = "min-h-11 h-auto whitespace-normal rounded-full px-5 py-3";

export function DemoActivities({ locale, enabled = false, realtimeEnabled = false, request, voiceStage, onContinue, onChatContinue }: {
  locale: "fr" | "en"; enabled: boolean; realtimeEnabled?: boolean; request?: { id: number; activity: Activity } | null; /** Nexo's own voice, when the service offers it, comes to play in this element. */ voiceStage?: (node: HTMLElement | null) => void; onContinue?: () => void; onChatContinue?: () => void;
}) {
  const t = copy[locale];
  const id = useId();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [generation, setGeneration] = useState(0);
  // Nexo's voice can open an activity: each request is applied once, then the user stays in charge.
  const [handled, setHandled] = useState(0);
  if (request && request.id !== handled) {
    setHandled(request.id);
    setActivity(request.activity);
  }
  const [conversation, setConversation] = useState<SavedChat | null>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const choices = useRef<(HTMLButtonElement | null)[]>([]);
  const panel = useRef<HTMLDivElement | null>(null);
  const returnTo = useRef<Activity | null>(null);
  const entering = useRef(false);

  useEffect(() => {
    if (activity && entering.current) {
      entering.current = false;
      panel.current?.focus({ preventScroll: true });
    } else if (!activity && returnTo.current) {
      choices.current[activities.indexOf(returnTo.current)]?.focus({ preventScroll: true });
      returnTo.current = null;
    }
  }, [activity]);

  /** The companion walks from its seat to the stage, where the browser can animate it. */
  function change(next: Activity | null) {
    if (next === activity) return;
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { setActivity(next); return; }
    const walk = document.startViewTransition(() => flushSync(() => setActivity(next)));
    // Rotating the phone or a second touch cuts the animation short; the activity has changed all the same.
    walk.ready.catch(() => {});
  }
  function openActivity(next: Activity) {
    entering.current = true;
    change(next);
  }

  return (
    <div lang={locale} className="demo-workspace min-w-0 text-navy">
      {activity === null ? <div className="demo-hub">
        <h2>{t.invitation}</h2>
        <div className="demo-bench" role="group" aria-label={t.menu}>
          {activities.map((item, index) => {
            const unavailable = item === "voice" ? !realtimeEnabled && !voiceStage : item === "chat" && !enabled;
            return <button key={item} ref={node => { choices.current[index] = node; }} type="button" data-activity={item} className="demo-choice" onClick={() => openActivity(item)}>
              {/* Each one already does what it offers: speaks, listens, floats, breathes. */}
              <span className="demo-choice-scene" aria-hidden="true">
                <span className="demo-choice-air" />
                <span className="demo-choice-sign">{[0, 1, 2, 3, 4].map(dot => <i key={dot} />)}</span>
                <span className="demo-choice-figure">
                  <Image src={activityImages[item]} alt="" width={480} height={480} sizes="(min-width: 768px) 300px, 45vw" draggable={false} />
                  {item === "breathing" && <Image src="/media/demo/ciel-exhale.webp" alt="" width={480} height={480} sizes="(min-width: 768px) 300px, 45vw" className="demo-choice-exhale" draggable={false} />}
                </span>
              </span>
              <span className="demo-choice-name">{t[item]}</span>
              <span className="demo-choice-hint">{unavailable ? t.unavailableLabel : t[`${item}Hint`]}</span>
            </button>;
          })}
        </div>
      </div> : <>
        {/* The companions are the navigation: the chosen one goes on stage, the others stay seated, one touch away. */}
        <div className="demo-toolbar">
          <Button type="button" variant="ghost" className="demo-back min-h-11 shrink-0 rounded-full px-3 text-xs text-muted-foreground" aria-label={t.back} onClick={() => { returnTo.current = activity; change(null); }}><ArrowLeft aria-hidden="true" className="size-4" /><span>{t.back}</span></Button>
          <div className="demo-seats">
            <div role="tablist" aria-label={t.menu} aria-orientation="horizontal">
              {activities.map((item, index) => <button key={item} ref={node => { tabs.current[index] = node; }} type="button" role="tab" id={`${id}-${item}`} data-activity={item} className="demo-seat" aria-controls={activity === item ? `${id}-panel-${item}` : undefined} aria-selected={activity === item} tabIndex={activity === item ? 0 : -1} onClick={() => change(item)} onKeyDown={event => {
                const next = event.key === "ArrowRight" ? (index + 1) % activities.length : event.key === "ArrowLeft" ? (index + activities.length - 1) % activities.length : event.key === "Home" ? 0 : event.key === "End" ? activities.length - 1 : -1;
                if (next < 0) return;
                event.preventDefault();
                change(activities[next]);
                tabs.current[next]?.focus();
              }}><Seat activity={item} /><span>{t[item]}</span></button>)}
            </div>
          </div>
        </div>
        <div ref={panel} role="tabpanel" id={`${id}-panel-${activity}`} aria-labelledby={`${id}-${activity}`} tabIndex={0} className="demo-panel">
          {((activity === "voice" && !realtimeEnabled && !voiceStage) || (activity === "chat" && !enabled)) ? <div className="demo-unavailable mx-auto flex max-w-md flex-col items-center justify-center gap-5 py-10 text-center">
            <Image src={activityImages[activity]} alt="" width={480} height={480} sizes="160px" className="size-40 object-contain" />
            <p className="text-xs text-muted-foreground">{t.unavailableLabel}</p>
            <h3 className="text-2xl font-light tracking-tight sm:text-3xl">{activity === "voice" ? t.voiceTitle : t.chatTitle}</h3>
            <p role="status" className="text-sm leading-7 text-muted-foreground">{t.unavailable}</p>
          </div> : activity === "voice" && voiceStage ? <div ref={voiceStage} className="nexo-voice-stage" /> : <ActivityPanel key={`${activity}-${locale}-${generation}`} activity={activity} locale={locale} onChatContinue={onChatContinue} saved={conversation} onSave={setConversation} onGesture={change} />}
        </div>
      </>}
      {onContinue && <div className="flex shrink-0 justify-end">
        <Button type="button" variant="outline" className={actionClass} onClick={() => { setConversation(null); setGeneration((value) => value + 1); onContinue(); }}>{t.continue}<ArrowRight aria-hidden="true" /></Button>
      </div>}
    </div>
  );
}

function ActivityPanel({ activity, locale, onChatContinue, saved, onSave, onGesture }: { activity: Activity; locale: DemoLocale; onChatContinue?: () => void; saved: SavedChat | null; onSave: (chat: SavedChat) => void; onGesture: (activity: "breathing" | "relaxation") => void }) {
  return activity === "breathing" ? <Breathing locale={locale} /> : activity === "relaxation" ? <Relaxation locale={locale} /> : activity === "voice" ? <RealtimeVoice locale={locale} /> : <DemoChat locale={locale} onContinue={onChatContinue} saved={saved} onSave={onSave} onGesture={onGesture} />;
}
