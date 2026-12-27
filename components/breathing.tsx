"use client";

import Image from "next/image";
import { Info, Play, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { bindBreathingLifecycle, BreathingSession, formatBreathingTime, initialBreathingState, type BreathingState } from "@/lib/breathing";
import { BreathingSound, CYCLE_SECONDS, hushNexo, keepAwake, pulse, SETTLE_SECONDS } from "@/lib/guide-audio";
import { cn } from "@/lib/utils";
import "./breathing.css";

const lengths = [1, 3, 5] as const;
const copy = {
  fr: {
    title: "Respirer les yeux fermés", ready: ["Ferme", "les yeux."], settling: ["Ferme", "les yeux."], inhale: ["Inspire", "doucement."], exhale: ["Expire", "doucement."], complete: ["Un moment", "pour souffler."],
    idle: "Écoute ma voix. Tu peux fermer les yeux si tu le souhaites.", settle: "Prends ton temps.", soundless: "Le son n’a pas démarré. Suis Ciel des yeux.", duration: "Durée", minutes: "min", soundOn: "Remettre la voix", soundOff: "Couper la voix", stopped: "La pause est arrêtée.", done: "C’est terminé. Prends le temps de revenir, quand tu veux.", gentle: "À ton rythme. Sans te forcer.",
    start: "Commencer", stop: "Arrêter", restart: "Recommencer", remaining: "Temps restant", info: "À propos de cette respiration", close: "Fermer les informations",
    notice: "Inspire doucement 4 secondes, puis expire 6 secondes, sans retenir ton souffle. Ce guide est une invitation, pas un objectif : garde ton rythme naturel et arrête si tu ressens une gêne. La voix est celle de Nexo, une voix de synthèse enregistrée à l’avance : pas de micro, rien n’est envoyé. L’écran reste allumé ; la séance s’arrête si tu quittes cet onglet ou verrouilles ton téléphone.",
  },
  en: {
    title: "Breathing with your eyes closed", ready: ["Close", "your eyes."], settling: ["Close", "your eyes."], inhale: ["Breathe in", "gently."], exhale: ["Breathe out", "gently."], complete: ["A moment", "to breathe."],
    idle: "Listen to my voice. You can close your eyes if you wish.", settle: "Take your time.", soundless: "The sound did not start. Follow Ciel instead.", duration: "Length", minutes: "min", soundOn: "Turn the voice on", soundOff: "Turn the voice off", stopped: "Your pause has stopped.", done: "It’s over. Take your time coming back, whenever you like.", gentle: "At your own pace. No need to force it.",
    start: "Begin", stop: "Stop", restart: "Start again", remaining: "Time remaining", info: "About this breathing guide", close: "Close information",
    notice: "Breathe in gently for 4 seconds, then out for 6 seconds, without holding your breath. This guide is an invitation, not a goal: keep your natural rhythm and stop if you feel uncomfortable. The voice is Nexo’s, a synthetic voice recorded in advance: no microphone, nothing is sent. The screen stays on; the session stops if you leave this tab or lock your phone.",
  },
} as const;

export function Breathing({ locale }: { locale: "fr" | "en" }) {
  return <BreathingMoment key={locale} locale={locale} />;
}

function BreathingMoment({ locale }: { locale: "fr" | "en" }) {
  const t = copy[locale];
  const id = useId();
  const session = useRef<BreathingSession | null>(null);
  const organic = useRef<SVGGElement | null>(null);
  const notice = useRef<HTMLDivElement | null>(null);
  const infoTrigger = useRef<HTMLButtonElement | null>(null);
  const figure = useRef<HTMLDivElement | null>(null);
  const sound = useRef<BreathingSound | null>(null);
  const attempt = useRef(0);
  const [state, setState] = useState<BreathingState>(initialBreathingState);
  const [minutes, setMinutes] = useState<(typeof lengths)[number]>(1);
  const [audible, setAudible] = useState(true);
  const [preparing, setPreparing] = useState(false);
  const [soundless, setSoundless] = useState(false);
  const settling = preparing || state.status === "settling";
  const active = settling || state.status === "running";

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lastExpansion = 0;
    const draw = () => {
      // SVG attributes keep visual frames out of React and share the exact session clock.
      const expansion = motion.matches ? 0.45 : lastExpansion;
      const scale = 0.69 + expansion * 1.51;
      organic.current?.setAttribute("transform", `translate(240 200) scale(${scale}) rotate(${-5 + expansion * 8}) translate(-240 -200)`);
      organic.current?.setAttribute("opacity", `${0.85 - expansion * 0.32}`);
      // Ciel breathes too, from the seat up.
      if (figure.current) figure.current.style.transform = `scale(${0.96 + expansion * 0.13}, ${0.95 + expansion * 0.14})`;
    };
    let release: (() => void) | null = null, phase = "";
    const current = new BreathingSession(next => {
      const going = next.status === "settling" || next.status === "running";
      if (going) release ??= keepAwake();
      else {
        release?.(); release = null;
        if (next.status === "complete") sound.current?.finish(); else sound.current?.stop();
      }
      if (next.status === "running" && phase !== next.phase) pulse(next.phase);
      phase = next.status === "running" ? next.phase : "";
      setState(next);
    }, frame => { lastExpansion = frame.expansion; draw(); });
    session.current = current;
    draw();
    motion.addEventListener("change", draw);
    const cleanup = bindBreathingLifecycle(current, document, window);
    return () => {
      cleanup();
      attempt.current = 0; // Anything still loading belongs to a scene that is gone.
      release?.();
      sound.current?.stop();
      sound.current = null;
      motion.removeEventListener("change", draw);
      session.current = null;
    };
  }, []);

  async function begin() {
    const current = session.current, turn = ++attempt.current;
    hushNexo();
    sound.current?.stop();
    // Created inside the click, or the browser keeps it silent.
    let guide: BreathingSound | null = null;
    try { guide = new BreathingSound(audible); } catch { /* No Web Audio here: the picture still guides. */ }
    sound.current = guide;
    setPreparing(true);
    const heard = (await guide?.prepare(locale)) ?? false;
    if (attempt.current !== turn || session.current !== current) { guide?.stop(); return; }
    setPreparing(false);
    if (document.visibilityState === "hidden") { guide?.stop(); return; }
    setSoundless(!heard);
    const settle = heard && audible ? SETTLE_SECONDS : 4;
    if (heard) guide?.play(locale, minutes * 60 / CYCLE_SECONDS, settle);
    current?.start({ durationMs: minutes * 60_000, settleMs: settle * 1000 });
  }

  function toggle() {
    if (preparing) { attempt.current++; sound.current?.stop(); setPreparing(false); }
    else if (active) session.current?.stop();
    else if (document.visibilityState !== "hidden") void begin();
  }

  const action = active ? "stop" : state.status === "idle" ? "start" : "restart";
  const phase = settling ? t.settling : active ? t[state.phase] : state.status === "complete" ? t.complete : t.ready;
  const caption = soundless && active ? t.soundless : settling ? t.settle : active ? t.gentle : state.status === "stopped" ? t.stopped : state.status === "complete" ? t.done : t.idle;
  const inhale = !active || (!settling && state.phase === "inhale");

  return <section data-breathing-ui data-state={preparing ? "settling" : state.status} data-phase={state.phase} lang={locale} aria-labelledby={`${id}-title`} className="mx-auto flex min-h-0 w-full min-w-0 max-w-5xl flex-col items-center gap-5 py-2 text-navy sm:gap-7">
    <h3 id={`${id}-title`} className="sr-only">{t.title}</h3>
    <div data-breathing-layout className="grid min-h-0 w-full min-w-0 grid-cols-1 items-center gap-2 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-6">
      <div data-breathing-stage aria-hidden="true" className="relative isolate mx-auto grid aspect-[6/5] w-full max-w-56 place-items-center md:max-w-sm">
        <svg data-breathing-organic viewBox="0 0 480 400" focusable="false" className="pointer-events-none absolute inset-0 size-full">
          <defs><radialGradient id={`${id}-wash`} cx="35%" cy="30%" r="75%"><stop className="nexo-breath-light" /><stop offset="1" className="nexo-breath-sky" /></radialGradient></defs>
          <g ref={organic} transform="translate(240 200) scale(.69) rotate(-5) translate(-240 -200)">
            <path className="nexo-breath-aura" d="M36 181C22 96 112 27 194 44C260 58 292 19 357 61C432 109 466 170 426 244C393 302 366 351 289 355C206 359 163 387 99 330C48 283 46 242 36 181Z" />
            <path fill={`url(#${id}-wash)`} d="M65 182C53 112 125 62 194 76C250 86 292 48 346 90C405 133 433 188 397 248C365 300 331 328 271 327C203 328 166 352 115 306C77 270 72 235 65 182Z" />
          </g>
        </svg>
        <div ref={figure} data-breathing-companion className="relative size-32 select-none md:size-48">
          <Image src="/media/demo/ciel-inhale.webp" alt="" width={480} height={480} sizes="(min-width: 768px) 192px, 128px" loading="eager" draggable={false} className={cn("absolute inset-0 size-full object-contain transition-opacity duration-500 motion-reduce:transition-none", inhale ? "opacity-100" : "opacity-0")} />
          <Image src="/media/demo/ciel-exhale.webp" alt="" width={480} height={480} sizes="(min-width: 768px) 192px, 128px" loading="eager" draggable={false} className={cn("absolute inset-0 size-full object-contain transition-opacity duration-500 motion-reduce:transition-none", inhale ? "opacity-0" : "opacity-100")} />
        </div>
      </div>
      <div data-breathing-guide className="flex min-h-0 min-w-0 flex-col justify-center gap-4 text-center md:text-left">
        <p data-breathing-phase role="status" aria-live={active && audible && !soundless ? "off" : "polite"} aria-atomic="true" className="text-[clamp(2.4rem,5.8vw,5rem)] leading-[1.08] font-extralight tracking-[-0.065em]">
          <span className="block">{phase[0]}</span><span className="block">{phase[1]}</span>
        </p>
        <p data-breathing-caption className="text-sm text-muted-foreground"><span>{caption}</span><span data-breathing-phase-time aria-hidden="true" className="ml-3 inline-block w-7 text-left tabular-nums">{active && !settling ? `${state.phaseSeconds} s` : "\u00a0"}</span></p>
        <div data-breathing-lengths role="group" aria-label={t.duration} data-hidden={active || undefined}>
          {lengths.map(length => <button key={length} type="button" aria-pressed={minutes === length} disabled={active} onClick={() => { setMinutes(length); setState(initialBreathingState); }}>{length} {t.minutes}</button>)}
        </div>
      </div>
    </div>
    <div data-breathing-controls className="relative flex w-full shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:gap-x-6">
      <p data-breathing-clock role="timer" aria-live="off" aria-label={t.remaining} className="w-12 shrink-0 text-right text-3xl leading-none font-extralight tracking-tighter tabular-nums sm:w-20 sm:text-4xl">{formatBreathingTime(active && !preparing || state.status === "stopped" ? state.remainingSeconds : minutes * 60)}</p>
      <Button data-breathing-toggle data-action={action} type="button" onClick={toggle} className={cn("min-h-11 w-44 shrink-0 rounded-full px-4 transition-colors motion-reduce:transition-none", action === "stop" ? "bg-destructive text-ivory hover:bg-destructive/90" : action === "restart" ? "bg-sky text-navy hover:bg-sky/80" : "bg-navy text-ivory hover:bg-navy/90")}>
        {action === "stop" ? <Square aria-hidden="true" /> : action === "restart" ? <RotateCcw aria-hidden="true" /> : <Play aria-hidden="true" />}{t[action]}
      </Button>
      <button type="button" data-breathing-sound aria-pressed={!audible} aria-label={audible ? t.soundOff : t.soundOn} title={audible ? t.soundOff : t.soundOn} onClick={() => { sound.current?.setAudible(!audible); setAudible(!audible); }} className="grid size-11 shrink-0 place-items-center rounded-full text-navy focus-visible:ring-2 focus-visible:ring-ring">{audible ? <Volume2 aria-hidden="true" className="size-5" /> : <VolumeX aria-hidden="true" className="size-5" />}</button>
      <div data-breathing-info onKeyDown={event => {
        if (event.key === "Escape" && notice.current?.matches(":popover-open")) {
          event.preventDefault(); event.stopPropagation(); notice.current.hidePopover(); infoTrigger.current?.focus();
        }
      }}>
        <button ref={infoTrigger} type="button" popoverTarget={`${id}-notice`} aria-label={t.info} title={t.info} className="grid size-11 place-items-center rounded-full text-muted-foreground hover:text-navy focus-visible:ring-2 focus-visible:ring-ring"><Info aria-hidden="true" className="size-4" /></button>
        <div ref={notice} id={`${id}-notice`} data-breathing-notice popover="auto" className="rounded-2xl bg-ivory p-4 text-xs leading-relaxed text-muted-foreground shadow-lg shadow-navy/10">
          <p>{t.notice}</p>
          <button type="button" popoverTarget={`${id}-notice`} popoverTargetAction="hide" className="mt-2 min-h-11 text-navy underline underline-offset-4">{t.close}</button>
        </div>
      </div>
    </div>
  </section>;
}
