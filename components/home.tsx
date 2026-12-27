"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useLanding } from "@/components/landing-provider";
import { NotifyForm } from "@/components/notify-form";
import { detectCrisis } from "@/lib/crisis";
import { beatTop, buildFilm, FILM_BEATS, FILM_STOPS, flyPast, SCREENS_PER_BEAT } from "@/lib/film";
import { onLand, partTop, restOnStops, stopGlide, travel } from "@/lib/travel";
import { strikeLetters } from "@/lib/strike";
import "./home.css";

const CELL = "M36 181C22 96 112 27 194 44C260 58 292 19 357 61C432 109 466 170 426 244C393 302 366 351 289 355C206 359 163 387 99 330C48 283 46 242 36 181Z";
const AURA = "M65 182C53 112 125 62 194 76C250 86 292 48 346 90C405 133 433 188 397 248C365 300 331 328 271 327C203 328 166 352 115 306C77 270 72 235 65 182Z";
const reel = (name: string) => Array.from({ length: 8 }, (_, index) => `${name}-${index + 1}`);
const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Letters for the eye, one intact sentence for assistive technology. */
function Letters({ text, entrance = false }: { text: string; entrance?: boolean }) {
  return <><span className="sr-only">{text}</span><span aria-hidden="true">{text.split(/(\s+)/).map((word, index) => /^\s*$/.test(word) ? word : <span key={index} className="film-word">{Array.from(word).map((letter, position) => <span key={position} className="film-letter">{entrance ? <span className="film-arrive">{letter}</span> : letter}</span>)}</span>)}</span></>;
}
const localTime = () => { const now = new Date(); return [now.getHours(), now.getMinutes()].map(part => String(part).padStart(2, "0")).join(":"); };
/** Wakes on each new minute, and when a sleeping tab comes back. */
function onMinute(notify: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const arm = () => { timer = setTimeout(() => { notify(); arm(); }, 60_050 - Date.now() % 60_000); };
  const wake = () => { if (!document.hidden) { clearTimeout(timer); notify(); arm(); } };
  arm();
  document.addEventListener("visibilitychange", wake);
  return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
}
/** The visitor's own time, whatever it is. Always five characters, so the film keeps its letters. */
function Clock() {
  const time = useSyncExternalStore(onMinute, localTime, () => "03:12");
  return <p className="film-clock"><time className="sr-only">{time}</time><span aria-hidden="true"><span className="film-word">{Array.from(time).map((digit, position) => <span key={position} className="film-letter"><span key={digit} className="film-digit">{digit}</span></span>)}</span></span></p>;
}
function Units({ text }: { text: string }) {
  return <>{text.split(" ").map((word, index) => <span key={index}><span className="film-unit">{word}</span> </span>)}</>;
}
/** A plush and its poses. `cover` is the one shown when nothing moves. */
function Actor({ name, poses, cover = poses[0], wide = false }: { name: string; poses: string[]; cover?: string; wide?: boolean }) {
  return <div data-actor={name} data-ground="" className="film-actor" aria-hidden="true">
    {poses.map((pose, index) => <Image key={pose} data-pose={pose} data-cover={pose === cover || undefined} src={`/media/home/${pose}.webp`} alt="" width={960} height={960} sizes={wide ? "(max-width: 767px) 100vw, 60vw" : "(max-width: 767px) 80vw, 46vw"} loading="eager" fetchPriority={name === "duo" && !index ? "high" : "low"} draggable={false} style={{ opacity: index ? 0 : 1 }} />)}
  </div>;
}
function World({ name }: { name: string }) {
  return <div className="film-world" data-world={name} aria-hidden="true">{[0, 1, 2].map(skin => <svg key={skin} className="film-cell" viewBox="0 0 480 400"><path d={CELL} /></svg>)}</div>;
}

export function Home() {
  const { locale, openHelp } = useLanding();
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  const [words, setWords] = useState("");
  const film = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const arrived = useRef(false);
  const wordsRef = useRef("");
  const headline = words || t("Tu n’as pas à trouver les mots.", "You don’t have to find the words.");

  // The film. Without JavaScript or with reduced motion, the same scenes read as a still page.
  useBrowserLayout(() => {
    const root = film.current!, screen = stage.current!;
    let disposed = false, cleanup = () => {};
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const start = async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger"), document.fonts.ready]);
      if (disposed || still.matches) return;
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ ignoreMobileResize: true });
      const context = gsap.context(() => {
        buildFilm(gsap, root, screen, tone => { if (root.dataset.tone !== tone) root.dataset.tone = tone; });
        ScrollTrigger.create({ trigger: root, start: "bottom 60%", end: "max", onUpdate: self => { root.dataset.past = String(self.progress > 0); }, onRefresh: self => { root.dataset.past = String(self.progress > 0); } });
        if (!arrived.current && scrollY < 10) {
          gsap.from(screen.querySelectorAll('[data-actor="duo"] img'), { yPercent: 110, duration: 1.1, ease: "back.out(1.25)", delay: 0.5 });
          gsap.from(".film-hint > *", { autoAlpha: 0, duration: 0.8, delay: 1.7, stagger: 0.15 });
        }
      }, root);
      // Depth on the opening only: the two friends notice the pointer.
      const duo = screen.querySelectorAll('[data-actor="duo"] img');
      const lean = (x: number) => gsap.to(duo, { x: x * 40, rotation: x * 5, duration: 0.9, ease: "power3.out", overwrite: "auto" });
      const point = (event: PointerEvent) => { if (scrollY < innerHeight / 3 && event.pointerType === "mouse") lean(event.clientX / innerWidth - 0.5); };
      addEventListener("pointermove", point);
      const rest = restOnStops(() => FILM_STOPS.map(beat => beatTop(root, beat)));
      // After a jump the film is already there: no catching up in front of the visitor.
      // The film has just given the page its real length: a direct link still opens on its part.
      const part = location.hash && document.getElementById(location.hash.slice(1));
      if (part && !arrived.current) { arrived.current = true; scrollTo({ top: partTop(part), behavior: "instant" }); }
      const landed = onLand(() => { ScrollTrigger.update(); ScrollTrigger.getAll().forEach(trigger => trigger.getTween()?.progress(1)); });
      cleanup = () => { removeEventListener("pointermove", point); rest(); landed(); context.revert(); };
    };
    const configure = () => {
      cleanup(); cleanup = () => {};
      root.toggleAttribute("data-live", !still.matches);
      if (!still.matches) void start().catch(() => root.removeAttribute("data-live"));
    };
    configure();
    still.addEventListener("change", configure);
    return () => { disposed = true; still.removeEventListener("change", configure); cleanup(); };
  }, [locale]);

  // What the visitor types hits the page, and the two friends feel it.
  const typed = useRef("");
  useBrowserLayout(() => {
    const title = stage.current!.querySelector<HTMLElement>(".film-title")!;
    strikeLetters(Array.from(title.querySelectorAll<HTMLElement>("h1 .film-arrive")), typed.current, words, [title, stage.current!.querySelector('[data-actor="duo"]')]);
    typed.current = words;
  }, [words]);

  // The opening phrase is its own reel, because the visitor may have rewritten it.
  useEffect(() => {
    wordsRef.current = words;
    if (!film.current?.hasAttribute("data-live")) return;
    let disposed = false, revert = () => {};
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger"), document.fonts.ready]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        const letters = gsap.utils.toArray<HTMLElement>('[data-scene="doors"] .film-letter');
        const targets = letters.length > 40 ? gsap.utils.toArray<HTMLElement>('[data-scene="doors"] .film-word') : letters;
        const beat = () => innerHeight * SCREENS_PER_BEAT;
        const reel = gsap.timeline({ scrollTrigger: {
          trigger: film.current, start: "top top", end: () => `+=${beat() * 2.7}`, scrub: 0.7, invalidateOnRefresh: true,
          onUpdate: self => {
            // Distress never flies away: stay on the words, and offer people.
            if (self.progress > 0.03 && self.direction > 0 && detectCrisis(wordsRef.current)) { stopGlide(); scrollTo({ top: 0, behavior: "instant" }); openHelp(); }
          },
          onLeave: () => { if (wordsRef.current && !detectCrisis(wordsRef.current)) setWords(""); },
        } });
        flyPast(reel, targets, stage.current!, 0.1, 2.5);
        if (!arrived.current && scrollY < 10) {
          arrived.current = true;
          gsap.from(".film-title .film-arrive", { x: index => (index % 2 ? 1 : -1) * innerWidth * 0.7, y: index => (index % 3 - 1) * innerHeight * 0.4, scale: 7, rotation: index => (index % 2 ? 40 : -40), opacity: 0, duration: 1.3, ease: "power3.out", stagger: { each: 0.035, from: "random" } });
        }
      }, film);
      revert = () => context.revert();
    }).catch(() => { /* The phrase stays put and readable. */ });
    return () => { disposed = true; revert(); };
  }, [words, locale, openHelp]);

  function letGo() {
    if (detectCrisis(words)) { openHelp(); return; }
    travel(beatTop(film.current!, 5.95));
  }

  return <main className="home">
    <div ref={film} className="film" data-tone="paper" style={{ "--film-length": FILM_BEATS * SCREENS_PER_BEAT + 1 } as CSSProperties}>
      <div ref={stage} className="film-stage">
        <section data-scene="doors" className="film-scene">
          <div className="film-title" data-length={headline.length > 90 ? "long" : headline.length > 24 ? "medium" : "short"}>
            <h1><Letters text={headline} entrance /></h1>
            <textarea data-struck="" value={words} maxLength={160} rows={1} aria-label={t("Écrire ici, si tu veux", "Write here, if you like")} aria-describedby="film-hint" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              onChange={event => setWords(event.target.value.replace(/\n/g, " "))}
              onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.blur(); letGo(); } }} />
          </div>
          <div className="film-hint" id="film-hint"><p>{words ? t("Fais défiler. Rien n’est envoyé, rien n’est conservé.", "Scroll. Nothing is sent, nothing is kept.") : t("Tu peux aussi écrire, simplement.", "You can also just write.")}</p></div>
        </section>

        <World name="sky" />
        <div data-scene="duo" className="film-scene"><Actor name="duo" poses={reel("jump")} cover="jump-4" wide /></div>
        <section data-scene="sky" className="film-scene">
          {[0, 1, 2, 3, 4, 5].map(cloud => <svg key={cloud} className="film-cloud" viewBox="0 0 480 400" aria-hidden="true"><path d={cloud % 2 ? AURA : CELL} /></svg>)}
          <svg className="film-aura" viewBox="0 0 480 400" aria-hidden="true"><path d={AURA} /></svg>
          <p className="film-breath" data-breath="in" data-wide={locale === "en"}><Letters text={t("Inspire", "Breathe in")} /></p>
          <p className="film-breath" data-breath="out" data-wide={locale === "en"}><Letters text={t("Expire", "Breathe out")} /></p>
          <p className="film-caption film-pace">{t("Prends ton temps.", "Take your time.")}</p>
          <Actor name="drift" poses={["noir-celebrate"]} />
          <Actor name="ciel" poses={[...reel("fall"), "ciel-inhale", "ciel-exhale", "ciel-celebrate"]} cover="ciel-inhale" wide />
        </section>
        <section data-scene="weight" className="film-scene">
          <Actor name="noir" poses={["noir-rest", "noir-listen", "noir-think", "noir-exhale", "noir-celebrate"]} cover="noir-celebrate" />
          <p className="film-orders">{[t("Sois fort", "Be strong"), t("Dépêche-toi", "Hurry up"), t("Souris", "Smile")].map(order => <span key={order}><del data-order="">{order}<i aria-hidden="true" /></del> </span>)}</p>
          <p className="film-relief"><Units text={t("Un pas après l’autre.", "One step at a time.")} /></p>
        </section>

        <World name="night" />
        <section data-scene="night" className="film-scene">
          {Array.from({ length: 14 }, (_, star) => <span key={star} className="film-star" aria-hidden="true" style={{ left: `${Math.round(star * 61.8 + 5) % 92 + 3}%`, top: `${(star * star * 13 + star * 7) % 32 + 28}%` }} />)}
          <Clock />
          <p className="film-here"><Units text={t("Je suis là, si tu en as envie.", "I’m here, if you feel like it.")} /></p>
          <div className="film-pair"><Actor name="friend" poses={["noir-rest", "noir-listen", "noir-sleep"]} cover="noir-sleep" /><Actor name="awake" poses={["ciel-rest", "ciel-think", "ciel-listen", "ciel-sleep"]} cover="ciel-sleep" /></div>
        </section>
        <section data-scene="where" className="film-scene" aria-label={t("Où vont tes mots", "Where your words go")}>
          <Actor name="keeper" poses={["ciel-listen", "ciel-rest", "ciel-think", "ciel-celebrate", "ciel-speak", "ciel-welcome"]} />
          {[
            t("Ici, tes mots ne restent pas.", "Here, your words don’t stay."),
            t("Ton journal reste sur ton appareil.", "Your journal stays on your device."),
            t("En conversation, Nexo traite tes messages en ligne.", "In a conversation, Nexo processes your messages online."),
          ].map((caption, index) => <div key={index} data-where={index}><p className="film-words"><Letters text={t("Ce que tu as envie de dire.", "Whatever you feel like saying.")} /></p><p className="film-caption">{caption}</p></div>)}
        </section>

        <World name="paper" />
        <section data-scene="morning" className="film-scene">
          <p className="film-title film-return"><Letters text={t("Un espace où tu peux revenir.", "A place you can come back to.")} /></p>
          <Actor name="hug" poses={reel("hug")} cover="hug-8" wide />
        </section>
        <a href="#prevenir" className="film-skip">{t("Passer", "Skip")}</a>
      </div>
    </div>

    <section className="home-end" id="prevenir" aria-labelledby="home-end-title">
      <h2 id="home-end-title">{t("On te prévient quand Nexo sera prêt\u00a0?", "Shall we tell you when Nexo is ready?")}</h2>
      <div className="home-wave" aria-hidden="true"><Image src="/media/home/noir-welcome.webp" alt="" width={960} height={960} sizes="(max-width: 767px) 50vw, 34vw" /></div>
      <div>
        <p>{t("Nexo se prépare. Une IA qui t’écoute et t’accompagne, sans se substituer à un professionnel de santé.", "Nexo is on its way. An AI that listens and keeps you company, without replacing a health professional.")}</p>
        <NotifyForm locale={locale} />
        <p className="home-more"><Link href="/experience">{t("Essayer Nexo", "Try Nexo")}</Link><Link href="/decouvrir">{t("En savoir plus sur Nexo", "More about Nexo")}</Link><Link href="/confidentialite">{t("Tes données", "Your data")}</Link></p>
      </div>
    </section>
  </main>;
}
