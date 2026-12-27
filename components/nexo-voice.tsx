"use client";

import Link from "next/link";
import { Maximize2, Mic, MicOff, Minimize2, PhoneOff, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DotSphere, quietSignal } from "@/components/dot-sphere";
import { useLanding } from "@/components/landing-provider";
import { readBands } from "@/lib/dot-sphere";
import { HUSH } from "@/lib/guide-audio";
import { API_BASE } from "@/lib/landing-api";
import { pageName, parseAction, type NexoAction } from "@/lib/nexo-actions";
import { RealtimeVoiceSession, type AgentEvent, type VoiceState } from "@/lib/realtime-voice";
import "./nexo-voice.css";

const copy = {
  fr: {
    open: "Parler à Nexo", title: "Tu peux le dire à voix haute.", close: "Fermer", start: "Allumer le micro", stop: "Raccrocher", mute: "Couper le micro", unmute: "Rallumer le micro", again: "Reparler", smaller: "Réduire", larger: "Agrandir", touch: "Les points de Nexo : touche-les, fais-les tourner",
    promise: "Nexo t’écoute, te répond, et peut agir ici pour toi : « lance la respiration », « ajoute “un peu mieux” à mon tableau », « emmène-moi à l’accueil ».",
    notice: "Nexo est une IA. Ta voix et ce que tu dis passent par notre serveur, puis par Meta, le temps de l’échange (5 minutes au plus). Nexo n’en garde rien. Les mots que tu écris, eux, ne sont jamais envoyés.",
    more: "En savoir plus", connecting: "J’arrive…", listening: "Je t’écoute.", speaking: "Nexo parle.", muted: "Micro coupé.", ended: "Le micro est coupé. Je reste disponible.", timeLimit: "Les 5 minutes sont passées. Micro éteint.", seconds: "secondes restantes",
    errors: { microphone: "Je n’ai pas accès au micro. Autorise-le dans ton navigateur, puis réessaie.", rate_limited: "Tu as beaucoup parlé pour cette heure. Reviens un peu plus tard.", busy: "Quelqu’un parle déjà avec moi. Réessaie dans un instant.", unsupported: "Ce navigateur ne permet pas la voix. Essaie avec une version récente.", other: "La voix s’est coupée. Tu peux réessayer." },
  },
  en: {
    open: "Talk to Nexo", title: "Say it out loud.", close: "Close", start: "Turn the mic on", stop: "Hang up", mute: "Mute the mic", unmute: "Unmute the mic", again: "Talk again", smaller: "Make smaller", larger: "Make larger", touch: "Nexo’s dots: touch them, turn them",
    promise: "Nexo listens, answers, and can act here for you: “start the breathing”, “add ‘a little better’ to my board”, “take me home”.",
    notice: "Nexo is an AI. Your voice and what you say go through our server, then Meta, for the length of the conversation (5 minutes at most). Nexo keeps none of it. The words you type are never sent.",
    more: "Learn more", connecting: "On my way…", listening: "I’m listening.", speaking: "Nexo is speaking.", muted: "Mic muted.", ended: "The mic is off. I’m still available.", timeLimit: "The 5 minutes are over. Mic off.", seconds: "seconds left",
    errors: { microphone: "I can’t reach the microphone. Allow it in your browser, then try again.", rate_limited: "You have talked a lot this hour. Come back a little later.", busy: "Someone is already talking with me. Try again in a moment.", unsupported: "This browser can’t do voice. Try a recent version.", other: "The voice dropped. You can try again." },
  },
};
const done: Record<NexoAction["name"], [string, string]> = {
  go_to: ["Page ouverte", "Page opened"], show_step: ["Étape ouverte", "Step opened"], open_activity: ["Activité ouverte", "Activity opened"], start_activity: ["C’est lancé", "Started"], stop_activity: ["C’est arrêté", "Stopped"],
  add_word: ["Cousu à ton tableau", "Sewn onto your board"], remove_last_word: ["Dernier mot retiré", "Last words removed"], shuffle_board: ["Tissus changés", "Fabrics changed"], show_board: ["Ton tableau", "Your board"], download_board: ["Image téléchargée", "Image downloaded"],
  play_video: ["Film lancé", "Film playing"], pause_video: ["Film en pause", "Film paused"], set_language: ["Langue changée", "Language changed"], scroll: ["Page déplacée", "Page scrolled"], open_help: ["Aide ouverte", "Help opened"], end_conversation: ["À bientôt", "See you soon"],
};
const idle: VoiceState = { status: "idle", muted: false, remainingSeconds: 300 };
/** These leave the page as it is: no need to step aside. */
const inPlace = new Set<NexoAction["name"]>(["set_language", "end_conversation", "remove_last_word"]);

/** On the Demo stage among the other activities, or full screen elsewhere; then a small globe in the corner as soon as
 * Nexo acts or another activity opens, so the page stays in view while the conversation goes on. */
export function NexoVoice() {
  const { locale, words, stage, act, openHelp, voiceCall, openVoice, voiceStage } = useLanding();
  const t = copy[locale];
  const pathname = usePathname();
  const [place, setView] = useState<"closed" | "full" | "dock">("closed");
  const view = voiceStage ? "stage" : place;
  const [state, setState] = useState<VoiceState>(idle);
  const [line, setLine] = useState<{ who: "heard" | "said"; text: string } | null>(null);
  const [deed, setDeed] = useState<{ id: string; name: NexoAction["name"] } | null>(null);
  const [handledCall, setHandledCall] = useState(voiceCall);
  if (voiceCall !== handledCall) { setHandledCall(voiceCall); setView("full"); }
  const session = useRef<RealtimeVoiceSession | null>(null);
  const signal = useRef(quietSignal());
  const resting = useRef(quietSignal());
  const dialog = useRef<HTMLDialogElement>(null);
  const hangUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The session outlives renders and page changes: it always calls the latest version of the site's actions.
  const site = useRef({ act, openHelp });
  useEffect(() => { site.current = { act, openHelp }; }, [act, openHelp]);
  const live = state.status === "listening" || state.status === "speaking";
  const active = live || state.status === "connecting";
  const [handledStage, setHandledStage] = useState(voiceStage);
  if (voiceStage !== handledStage) {
    setHandledStage(voiceStage);
    setView(active ? "dock" : "closed");
    if (!active) { setState(idle); setLine(null); setDeed(null); }
  }

  useEffect(() => () => { clearTimeout(hangUp.current); const current = session.current; session.current = null; current?.stop(); }, []);
  useEffect(() => {
    if (live) session.current?.look({ page: pageName(pathname), step: stage, words: words.length, locale });
  }, [live, pathname, stage, words.length, locale]);
  useEffect(() => {
    const hush = () => { const current = session.current; session.current = null; current?.stop(); setView("closed"); setState(idle); };
    window.addEventListener(HUSH, hush);
    return () => window.removeEventListener(HUSH, hush);
  }, []);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (node.open) node.close();
    if (view === "full") node.showModal();
    else if (view === "dock") node.show();
  }, [view]);
  useEffect(() => {
    Object.assign(signal.current, { speaking: state.status === "speaking", connecting: state.status === "connecting", awake: state.status !== "ended" && !state.muted });
    if (!live) { signal.current.level = 0; signal.current.bands.fill(0); }
  }, [state.status, state.muted, live]);

  async function onAgent(current: RealtimeVoiceSession, event: AgentEvent) {
    if (session.current !== current) return;
    if (event.type !== "action") { setLine({ who: event.type, text: event.text }); return; }
    const action = parseAction(event.name, event.args);
    if (action && !inPlace.has(action.name)) setView("dock");
    const reason = action ? await site.current.act(action).catch(() => "unavailable" as const) : "refused";
    if (session.current !== current) return;
    current.answer(event.id, reason);
    if (action && reason === "done") setDeed({ id: event.id, name: action.name });
    // Leaves Nexo the time to say goodbye.
    if (action?.name === "end_conversation") hangUp.current = setTimeout(() => current.stop(), 5000);
  }
  function start() {
    if (active) return;
    clearTimeout(hangUp.current);
    document.querySelectorAll("video").forEach(video => video.pause());
    setLine(null); setDeed(null);
    const current: RealtimeVoiceSession = new RealtimeVoiceSession({
      locale, consent: true, apiBase: API_BASE,
      onState: next => { if (session.current === current) setState(next); },
      onWaveform: wave => {
        const speaking = wave.output.some(value => value !== 0);
        const samples = speaking ? wave.output : wave.input;
        let sum = 0;
        for (const value of samples) sum += value * value;
        signal.current.level = Math.min(1, Math.sqrt(sum / samples.length) * 5);
        readBands(speaking ? wave.outputFrequency : wave.inputFrequency, wave.sampleRate, signal.current.bands);
      },
      onAgent: event => void onAgent(current, event),
      onCrisis: () => { if (session.current === current) site.current.openHelp(); },
    });
    session.current = current;
    void current.start();
  }
  function close() { session.current?.stop(); setView("closed"); setState(idle); }

  const status = state.error ? (state.error in t.errors ? t.errors[state.error as keyof typeof t.errors] : t.errors.other)
    : state.status === "ended" ? (state.reason === "time_limit" ? t.timeLimit : t.ended)
    : state.muted && active ? t.muted : active ? t[state.status as "connecting" | "listening" | "speaking"] : "";
  const intro = !active && state.status === "idle";

  const content = <>
    <DotSphere signal={signal} label={view === "dock" ? t.larger : t.touch} onTap={view === "dock" ? openVoice : undefined} />
    <div className="nexo-voice-words">
      {intro ? <>
        <h2>{t.title}</h2>
        <p>{t.promise}</p>
      </> : <>
        <p className="nexo-voice-line" data-who={line?.who} aria-live="polite">{line && !state.error ? line.text : status}</p>
        <p role="status" className="nexo-voice-status">{deed && live ? <span key={deed.id} className="nexo-voice-deed">{done[deed.name][locale === "fr" ? 0 : 1]}</span> : line && !state.error ? status : ""}</p>
      </>}
    </div>
    <div className="nexo-voice-controls">
      {active ? <>
        <button type="button" onClick={() => session.current?.setMuted(!state.muted)} aria-pressed={state.muted} aria-label={state.muted ? t.unmute : t.mute}>{state.muted ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}</button>
        <button type="button" data-end onClick={() => session.current?.stop()} aria-label={t.stop}><PhoneOff aria-hidden="true" /></button>
      </> : <button type="button" className="nexo-voice-start" autoFocus={view === "full"} onClick={start}><Mic aria-hidden="true" />{intro ? t.start : t.again}</button>}
    </div>
    {live && state.remainingSeconds <= 30 && <span role="timer" className="nexo-voice-time">{state.remainingSeconds} {t.seconds}</span>}
    {intro && <p className="nexo-voice-notice">{t.notice} <Link href="/confidentialite#voix-nexo" onClick={close}>{t.more}</Link></p>}
  </>;

  return <>
    {voiceStage && createPortal(<section className="nexo-voice" data-view="stage" aria-label={t.open}>{content}</section>, voiceStage)}
    {view === "closed" && <button type="button" className="nexo-voice-open" onClick={() => setView("full")}><DotSphere signal={resting} /><span>{t.open}</span></button>}
    <dialog ref={dialog} className="nexo-voice" data-view={view} aria-label={t.open}
      onCancel={event => { event.preventDefault(); if (active) setView("dock"); else close(); }}
      onClose={() => { if (!dialog.current?.open && view === "full") { if (active) setView("dock"); else close(); } }}>
      {(view === "full" || view === "dock") && <>
        <div className="nexo-voice-corner">
          {active && <button type="button" onClick={() => { if (view === "full") setView("dock"); else openVoice(); }} aria-label={view === "full" ? t.smaller : t.larger}>{view === "full" ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}</button>}
          {!active && <button type="button" onClick={close} aria-label={t.close}><X aria-hidden="true" /></button>}
        </div>
        {content}
      </>}
    </dialog>
  </>;
}
