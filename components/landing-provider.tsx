"use client";

import Link from "next/link";
import { ArrowLeft, Compass, House, Sparkles } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DiscoveryNavigation } from "@/components/discovery-navigation";
import { DoorTransitionScope } from "@/components/door-transition";
import { DotScrollbar } from "@/components/dot-scrollbar";
import { HelpSheet } from "@/components/help-sheet";
import { NexoVoice } from "@/components/nexo-voice";
import { BoardDialog } from "@/components/word-board";
import { detectCrisis } from "@/lib/crisis";
import type { ExperienceStep } from "@/lib/experience-flow";
import { activityToggle, pagePath, waitFor, type ActionReason, type NexoAction } from "@/lib/nexo-actions";
import { beatTop, FILM_CHAPTERS } from "@/lib/film";
import { strikeFields } from "@/lib/strike";
import { goToHash, partTop, reveal, scrollPage, stopGlide, travel, type Chapter, type Point } from "@/lib/travel";
import { downloadQuilt, MAX_WORD_LENGTH, MAX_WORDS, type Word } from "@/lib/quilt";
import { apiRequest, configSchema, defaultConfig, postJson, type LandingConfig, type Locale } from "@/lib/landing-api";
import { CONSENT_KEY, SESSION_KEY, clearStats, createSerialQueue, enteredDoor, eventPayload, grantConsent, readConsent, sessionId, withStatsLock, type Consent } from "@/lib/analytics";

type LandingContext = { locale: Locale; config: LandingConfig; configFailed: boolean; openSettings: () => void; openHelp: () => void; experienceNavigationTarget: HTMLDivElement | null; voiceNoticeTarget: HTMLDivElement | null } & BoardContext;
export type StageRequest = { id: number; step: ExperienceStep; activity?: "breathing" | "relaxation" | "chat" | "voice" };
type BoardContext = {
  words: readonly Word[]; boardSalt: number; addWord: (text: string) => ActionReason; removeWord: (id: number) => void; shuffleBoard: () => void; openBoard: () => void; downloadBoard: () => Promise<boolean>;
  voiceCall: number; openVoice: () => void; /** Where the voice plays when the Demo step has it on stage. */ voiceStage: HTMLElement | null; setVoiceStage: (node: HTMLElement | null) => void; stage: ExperienceStep | null; onStage: (step: ExperienceStep | null) => void; stageRequest: StageRequest | null; clearStage: () => void; act: (action: NexoAction) => Promise<ActionReason>;
};
import "./travel.css";

const Context = createContext<LandingContext | null>(null);
export function useLanding() { const context = useContext(Context); if (!context) throw new Error("Missing landing context"); return context; }

export function LandingProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("fr");
  const [config, setConfig] = useState(defaultConfig);
  const [configFailed, setConfigFailed] = useState(false);
  const [consent, setConsent] = useState<Consent | null>(null);
  const [settings, setSettings] = useState(true);
  const [help, setHelp] = useState(false);
  const openHelp = useCallback(() => setHelp(true), []);
  // The board lives here so the words survive a change of page. Memory only: never stored, never sent.
  const [words, setWords] = useState<readonly Word[]>([]);
  const wordsRef = useRef(words);
  const nextWord = useRef(1);
  const [boardSalt, setBoardSalt] = useState(0);
  const [voiceCall, setVoiceCall] = useState(0);
  const [voiceStage, setVoiceStage] = useState<HTMLElement | null>(null);
  const [board, setBoard] = useState(false);
  const [stage, onStage] = useState<ExperienceStep | null>(null);
  const [stageRequest, setStageRequest] = useState<StageRequest | null>(null);
  const nextRequest = useRef(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [experienceNavigationTarget, setExperienceNavigationTarget] = useState<HTMLDivElement | null>(null);
  const [voiceNoticeTarget, setVoiceNoticeTarget] = useState<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const focusSettings = useRef(false);
  const isEntrance = pathname === "/";
  const isDiscovery = pathname === "/decouvrir";
  const isMinimalPage = isEntrance || pathname === "/experience";
  const previousPath = useRef<string | null>(null);
  const localeRef = useRef(locale);
  const activeConsent = useRef<Consent | null>(null);
  const [delivery] = useState(createSerialQueue);
  const uncertainDelivery = useRef(false);
  const controllers = useRef(new Set<AbortController>());
  const settingsRef = useRef<HTMLElement>(null);
  const t = (fr: string, en: string) => locale === "fr" ? fr : en;
  useEffect(() => { localeRef.current = locale; document.documentElement.lang = locale; }, [locale]);
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest("config", { signal: controller.signal }).then(r => r.json()).then(value => setConfig(configSchema.parse(value))).catch(() => { if (!controller.signal.aborted) setConfigFailed(true); });
    function restore() {
      try {
        const saved = readConsent(localStorage);
        if (!saved) sessionStorage.removeItem(SESSION_KEY);
        if (saved?.visitor_id !== activeConsent.current?.visitor_id) previousPath.current = null;
        activeConsent.current = saved;
        setConsent(saved);
        if (saved) setSettings(false);
      } catch { /* Consent remains disabled when storage is unavailable. */ }
    }
    queueMicrotask(restore);
    const onStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY || event.key === null) {
        controllers.current.forEach(c => c.abort()); previousPath.current = null; restore();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => { controller.abort(); window.removeEventListener("storage", onStorage); };
  }, []);

  const track = useCallback((path: string, force = false) => {
    const current = activeConsent.current;
    const door = enteredDoor(force ? null : previousPath.current, path);
    previousPath.current = path;
    if (!current || current.expires <= Date.now() || !door) return;
    const eventLocale = localeRef.current;
    void delivery.run(() => withStatsLock(async () => {
      // Recheck after waiting: a withdrawal may have happened in this or another tab.
      if (activeConsent.current?.visitor_id !== current.visitor_id || current.expires <= Date.now() || readConsent(localStorage)?.visitor_id !== current.visitor_id) return;
      const id = sessionId(sessionStorage, () => crypto.randomUUID());
      const controller = new AbortController(); controllers.current.add(controller);
      try { await postJson("events", eventPayload(current, id, door, eventLocale), 201, controller.signal); }
      catch { uncertainDelivery.current = true; }
      finally { controllers.current.delete(controller); }
    })).catch(() => { uncertainDelivery.current = true; });
    // No retry: Django has no event_id-based deduplication.
  }, [delivery]);
  useEffect(() => {
    activeConsent.current = consent;
    track(pathname);
    const onPageShow = (event: PageTransitionEvent) => { if (event.persisted) track(pathname, true); };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname, consent, track]);
  const lastPage = useRef(pathname);
  useEffect(() => {
    // Leaving the experience forgets what the voice had opened there.
    if (lastPage.current === "/experience" && pathname !== "/experience") queueMicrotask(() => setStageRequest(null));
    lastPage.current = pathname;
  }, [pathname]);
  useEffect(() => {
    if (!consent) return;
    // Minute checks avoid overflowing browser timers for a 90-day permission.
    // The send path independently checks the exact deadline on every event.
    const interval = setInterval(() => {
      if (consent.expires <= Date.now()) {
        activeConsent.current = null; controllers.current.forEach(c => c.abort());
        setConsent(null); setSettings(true);
        try { clearStats(localStorage, sessionStorage); } catch { /* Storage may be disabled. */ }
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [consent]);

  function accept() {
    try {
      const saved = grantConsent(localStorage, sessionStorage, () => crypto.randomUUID());
      previousPath.current = null; uncertainDelivery.current = false; activeConsent.current = saved; setConsent(saved); setSettings(false); setMessage("");
    } catch { setMessage(t("Le stockage est bloqué : les statistiques restent désactivées.", "Storage is blocked: statistics remain disabled.")); }
  }
  async function withdraw() {
    const old = activeConsent.current;
    setBusy(true); activeConsent.current = null; setConsent(null);
    // Let in-flight events finish before deletion; aborting fetch cannot undo a server write.
    let remote = !old;
    let cleared = true;
    await delivery.run(() => withStatsLock(async () => {
      try {
        if (old) await postJson("events/withdraw", { visitor_id: old.visitor_id }, [200, 204]);
        remote = !uncertainDelivery.current;
      } catch { remote = false; }
      finally {
        // Clear inside the cross-tab lock so pending events recheck the withdrawn consent.
        try { clearStats(localStorage, sessionStorage); } catch { cleared = false; }
      }
    })).catch(() => {
      remote = false;
      try { clearStats(localStorage, sessionStorage); } catch { cleared = false; }
    });
    setBusy(false); setSettings(false);
    setMessage(!remote
      ? t("Statistiques arrêtées. L’effacement sur le serveur n’a pas pu être confirmé ; les identifiants locaux ont été retirés si le navigateur le permet. Contacte l’éditeur via la page Confidentialité pour l’aide disponible.", "Statistics stopped. Server deletion could not be confirmed; local identifiers were removed where the browser permits. See Privacy for available publisher contact details.")
      : !cleared ? t("Effacement serveur confirmé, mais le stockage local est bloqué. Efface les données de ce site dans ton navigateur.", "Server deletion confirmed, but local storage is blocked. Clear this site’s data in your browser.")
      : t("Statistiques désactivées. Identifiants locaux effacés et suppression serveur confirmée.", "Statistics disabled. Local identifiers cleared and server deletion confirmed."));
  }
  function openSettings() {
    setSettings(true);
    if (!isEntrance) { focusSettings.current = true; router.push("/"); }
    else requestAnimationFrame(() => settingsRef.current?.focus());
  }
  useEffect(() => {
    if (isEntrance && settings && focusSettings.current) {
      focusSettings.current = false;
      settingsRef.current?.focus();
    }
  }, [isEntrance, settings]);

  const keepWords = useCallback((next: readonly Word[]) => { wordsRef.current = next; setWords(next); }, []);
  const addWord = useCallback((raw: string): ActionReason => {
    const text = raw.trim().slice(0, MAX_WORD_LENGTH);
    if (!text) return "empty";
    if (detectCrisis(text)) { openHelp(); return "refused"; }
    if (wordsRef.current.length >= MAX_WORDS) return "unavailable";
    keepWords([...wordsRef.current, { id: nextWord.current++, text, createdAt: Date.now() }]);
    return "done";
  }, [keepWords, openHelp]);
  const removeWord = useCallback((id: number) => keepWords(wordsRef.current.filter(word => word.id !== id)), [keepWords]);
  const shuffleBoard = useCallback(() => setBoardSalt(value => value + 4), []);
  const openBoard = useCallback(() => setBoard(true), []);
  const downloadBoard = useCallback(async () => {
    if (!wordsRef.current.length) return false;
    try { await downloadQuilt(wordsRef.current, boardSalt, localeRef.current); return true; } catch { return false; }
  }, [boardSalt]);
  const showStage = useCallback((step: ExperienceStep, activity?: StageRequest["activity"]) => {
    setBoard(false);
    setStageRequest({ id: nextRequest.current++, step, activity });
    if (pathname !== "/experience") router.push("/experience");
  }, [pathname, router]);
  /** In the Demo step the voice is an activity among the others; elsewhere it opens over the page. */
  const openVoice = useCallback(() => { if (stage === "demo") showStage("demo", "voice"); else setVoiceCall(value => value + 1); }, [showStage, stage]);
  const clearStage = useCallback(() => setStageRequest(null), []);
  // Every page opens the same way, from the point that was touched.
  const arrived = useRef<(() => void) | null>(null);
  useLayoutEffect(() => { arrived.current?.(); arrived.current = null; }, [pathname]);
  const visit = useCallback((href: string, point: Point = { x: innerWidth / 2, y: innerHeight / 2 }) => {
    if (new URL(href, location.href).pathname === location.pathname) { router.push(href); return; }
    stopGlide();
    reveal(() => new Promise<void>(resolve => {
      const timer = setTimeout(resolve, 1500); // A slow network never holds the screen.
      arrived.current = () => { clearTimeout(timer); resolve(); };
      router.push(href);
    }), point);
  }, [router]);
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target && link.target !== "_self" || link.hasAttribute("download") || link.hasAttribute("data-door") || link.origin !== location.origin) return;
      const box = link.getBoundingClientRect();
      const point = event.detail ? { x: event.clientX, y: event.clientY } : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      if (link.pathname !== location.pathname) { event.preventDefault(); visit(link.pathname + link.search + link.hash, point); }
      else if (link.hash) { if (goToHash(link.hash, point)) event.preventDefault(); }
      else if (scrollY > 1) { event.preventDefault(); travel(0, point); }
    };
    document.addEventListener("click", follow, true);
    return () => document.removeEventListener("click", follow, true);
  }, [visit]);
  useEffect(() => strikeFields(), []);
  // A direct link opened in a background tab never scrolls by itself: go to its part when the tab is first seen.
  useEffect(() => {
    if (!location.hash || !document.hidden) return;
    const seen = () => {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target && scrollY < 2) scrollTo({ top: partTop(target), behavior: "instant" });
    };
    document.addEventListener("visibilitychange", seen, { once: true });
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);
  const chapters = useMemo<Chapter[]>(() => {
    const t = (fr: string, en: string) => locale === "fr" ? fr : en;
    const section = (id: string, label: string): Chapter => ({ label, top: () => {
      const target = document.getElementById(id);
      return target ? partTop(target) : 0;
    } });
    if (pathname === "/") return [...FILM_CHAPTERS.map(chapter => ({ label: chapter[locale], top: () => {
      const film = document.querySelector<HTMLElement>(".film");
      if (film?.hasAttribute("data-live")) return beatTop(film, chapter.beat);
      return film?.querySelector<HTMLElement>(`[data-scene="${chapter.scene}"]`)?.offsetTop ?? 0;
    } })), section("prevenir", t("Rester en lien", "Stay in touch"))];
    if (pathname === "/decouvrir") return [section("accueil", t("Accueil", "Top")), section("possibilites", t("Le projet", "About Nexo")), section("parcours", t("La suite", "What’s next")), section("faq", "FAQ"), section("inscription", t("M’inscrire", "Join the list"))];
    return [];
  }, [pathname, locale]);
  /** Everything Nexo's voice may do here. No form is sent, nothing typed is read, the board is never emptied. */
  const act = useCallback(async (action: NexoAction): Promise<ActionReason> => {
    switch (action.name) {
      case "go_to": setBoard(false); setStageRequest(null); visit(pagePath[action.args.page]); return "done";
      case "show_step": showStage(action.args.step); return "done";
      case "open_activity":
        if (action.args.activity === "chat" && !config.demo_enabled) return "unavailable";
        showStage("demo", action.args.activity); return "done";
      case "start_activity": {
        showStage("demo", action.args.activity);
        const button = await waitFor(() => activityToggle(action.args.activity, "start") ?? activityToggle(action.args.activity, "stop"));
        if (button?.dataset.action !== "stop") button?.click();
        return button ? "done" : "unavailable";
      }
      case "stop_activity": {
        const button = activityToggle("breathing", "stop") ?? activityToggle("relaxation", "stop");
        button?.click();
        return button ? "done" : "empty";
      }
      case "add_word": {
        const added = addWord(action.args.text);
        if (added === "done") showStage("video");
        return added;
      }
      case "remove_last_word": {
        const last = wordsRef.current.at(-1);
        if (!last) return "empty";
        removeWord(last.id); return "done";
      }
      case "shuffle_board": if (!wordsRef.current.length) return "empty"; shuffleBoard(); setBoard(true); return "done";
      case "show_board": setBoard(true); return wordsRef.current.length ? "done" : "empty";
      case "download_board": if (!wordsRef.current.length) return "empty"; return await downloadBoard() ? "done" : "unavailable";
      case "play_video": {
        showStage("video");
        const video = await waitFor(() => document.querySelector<HTMLVideoElement>("[data-video-ui] video"));
        return video ? video.play().then(() => "done" as const, () => "unavailable" as const) : "unavailable";
      }
      case "pause_video": {
        const video = document.querySelector<HTMLVideoElement>("[data-video-ui] video");
        video?.pause(); return video ? "done" : "empty";
      }
      case "set_language": setLocale(action.args.language); return "done";
      case "scroll": return scrollPage(action.args.direction) ? "done" : "unavailable";
      case "open_help": openHelp(); return "done";
      case "end_conversation": return "done";
    }
  }, [addWord, config.demo_enabled, downloadBoard, openHelp, removeWord, showStage, shuffleBoard, visit]);

  return <Context.Provider value={{ locale, config, configFailed, openSettings, openHelp, experienceNavigationTarget, voiceNoticeTarget, words, boardSalt, addWord, removeWord, shuffleBoard, openBoard, downloadBoard, voiceCall, openVoice, voiceStage, setVoiceStage, stage, onStage, stageRequest, clearStage, act }}>
    <DoorTransitionScope locale={locale}>
    <div data-landing-shell data-route={pathname} className={isEntrance ? "home-shell flex flex-col" : pathname === "/experience" ? "experience-shell" : "contents"}>
    <a href="#main-content" className="fixed top-3 left-3 z-50 -translate-y-24 rounded-full bg-navy px-6 py-3 text-ivory focus:translate-y-0">{t("Aller au contenu", "Skip to content")}</a>
    <header className={`${isDiscovery ? "sticky top-0" : "relative"} z-40 bg-background ${isMinimalPage || isDiscovery ? "" : "border-b border-border"}`}>
      <div className={`mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 ${isDiscovery ? "py-3" : "py-5"} sm:px-10`}>
        <Link href="/" className="mobile-brand flex items-center gap-3 text-3xl font-semibold tracking-[-0.08em] text-navy" aria-label={t("Nexo, accueil", "Nexo, home")}>{!isEntrance && <ArrowLeft aria-hidden="true" className="size-5 md:hidden" />}<span>nexo<span className="text-ring">.</span></span></Link>
        {isDiscovery && <DiscoveryNavigation locale={locale} />}
        {!isDiscovery && <nav aria-label={t("Navigation principale", "Main navigation")} className="flex items-center gap-5 text-xs text-navy sm:text-sm">
          <Link href="/decouvrir" aria-current={pathname === "/decouvrir" ? "page" : undefined} className="py-2 aria-[current=page]:underline underline-offset-4">{t("Découvrir", "Discover")}</Link>
          <Link href="/experience" aria-current={pathname === "/experience" ? "page" : undefined} className="py-2 aria-[current=page]:underline underline-offset-4">{t("Essayer Nexo", "Try Nexo")}</Link>
        </nav>}
        <div className="flex items-center gap-4 sm:gap-6">
        <button type="button" className="help-open" onClick={openHelp}>{t("Aide", "Help")}</button>
        <div className="flex rounded-full border border-navy/20 p-1" role="group" aria-label={t("Langue", "Language")}>
          {(["fr", "en"] as const).map(value => <button key={value} type="button" lang={value} aria-label={value === "fr" ? "Français" : "English"} aria-pressed={locale === value} onClick={() => { setLocale(value); setMessage(""); }} className="min-h-9 min-w-10 rounded-full text-xs text-navy aria-pressed:bg-navy aria-pressed:text-ivory">{value.toUpperCase()}</button>)}
        </div>
        </div>
      </div>
    </header>
    <div id="main-content" tabIndex={-1}>{children}</div>
    <footer className={`mt-auto ml-auto flex w-full shrink-0 flex-col items-end gap-1 px-6 pt-3 pb-4 text-right text-[11px] leading-5 text-muted-foreground sm:px-8 ${pathname === "/experience" ? "max-w-none sm:grid sm:grid-cols-2 sm:items-center sm:gap-x-4 xl:grid-cols-[1fr_auto_1fr]" : "max-w-sm"}`}>
      {pathname !== "/experience" && <p>{t("Un espace à toi, pour prendre soin de ton quotidien. Ce n’est ni un service de santé ni un service d’urgence.", "A space of your own, to look after your everyday life. It is neither a health service nor an emergency service.")}</p>}
      {isEntrance && settings && <section ref={settingsRef} tabIndex={-1} aria-label={t("Statistiques facultatives", "Optional statistics")} className="w-full">
        <div className="flex flex-col items-end"><div className="flex w-full flex-wrap items-baseline justify-end gap-x-2"><h2>{t("Autoriser les statistiques de navigation ?", "Allow navigation statistics?")}</h2><details className="open:basis-full"><summary className="ml-auto min-h-6 w-fit underline underline-offset-4">{t("Détails", "Details")}</summary><p className="mt-1 text-xs leading-5">{t("Facultatif et désactivé par défaut. Après accord : identifiants pseudonymes (90 jours maximum) et pages choisies. Jamais ton humeur, tes mots ou tes coordonnées. Refuser ne change pas l’expérience.", "Optional and off by default. After consent: pseudonymous identifiers (up to 90 days) and chosen pages. Never your mood, words or contact details. Declining does not change the experience.")}</p><Link href="/confidentialite" className="inline-flex min-h-6 items-center underline underline-offset-4">{t("Confidentialité", "Privacy")}</Link></details></div>
          <div className="flex flex-wrap justify-end gap-1">{consent ? <><Button disabled={busy} variant="ghost" size="xs" className="rounded-full text-[11px] font-normal" onClick={withdraw}><span aria-hidden="true" className="size-1.5 rounded-full bg-destructive" />{t("Retirer et effacer", "Withdraw and delete")}</Button><Button variant="ghost" size="xs" className="rounded-full text-[11px] font-normal" onClick={() => setSettings(false)}>{t("Fermer", "Close")}</Button></> : <><Button disabled={busy} variant="ghost" size="xs" className="rounded-full text-[11px] font-normal" onClick={accept}><span aria-hidden="true" className="size-1.5 rounded-full bg-success" />{t("Accepter", "Accept")}</Button><Button disabled={busy} variant="ghost" size="xs" className="rounded-full text-[11px] font-normal" onClick={() => { setSettings(false); setMessage(t("Statistiques désactivées. Tu peux changer d’avis dans les paramètres.", "Statistics are off. You can change your mind in settings.")); }}><span aria-hidden="true" className="size-1.5 rounded-full bg-destructive" />{t("Refuser", "Decline")}</Button></>}</div></div>
      </section>}
      {isEntrance && <p role="status" aria-live="polite" className="text-xs leading-5 empty:sr-only">{busy ? t("Retrait en cours…", "Withdrawing…") : message}</p>}
      <nav aria-label={t("Informations et préférences", "Information and preferences")} className={`flex flex-wrap justify-end gap-x-3 ${pathname === "/experience" ? "sm:justify-self-start" : ""}`}>
        {!isEntrance && <Link className="inline-flex min-h-6 items-center underline underline-offset-4" href="/">{t("Accueil", "Home")}</Link>}
        <Link className="inline-flex min-h-6 items-center underline underline-offset-4" href="/confidentialite">{t("Confidentialité", "Privacy")}</Link>
        <Link className="inline-flex min-h-6 items-center underline underline-offset-4" href="/conditions">{t("Conditions", "Terms")}</Link>
        <button className="min-h-6 underline underline-offset-4" onClick={openSettings}>{t("Statistiques", "Statistics")}</button>
      </nav>
      {pathname === "/experience" && <>
        <div ref={setVoiceNoticeTarget} data-voice-notice-slot className="order-last w-full min-w-0 text-center empty:hidden sm:col-span-2 xl:order-none xl:col-span-1" />
        <div ref={setExperienceNavigationTarget} className="flex justify-end sm:col-start-2 xl:col-start-3" />
      </>}
    </footer>
    <DotScrollbar chapters={chapters} />
    <BoardDialog open={board} onClose={() => setBoard(false)} />
    {config.agent_enabled && <NexoVoice />}
    <HelpSheet locale={locale} open={help} onClose={() => setHelp(false)} />
    {pathname !== "/experience" && <nav className="mobile-app-nav hidden" aria-label={t("Navigation mobile", "Mobile navigation")}>
      {[
        { href: "/", label: t("Accueil", "Home"), icon: House },
        { href: "/decouvrir", label: t("Découvrir", "Discover"), icon: Compass },
        { href: "/experience", label: t("Essayer Nexo", "Try Nexo"), icon: Sparkles },
      ].map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}><Icon aria-hidden="true" className="size-5" /><span>{label}</span></Link>)}
    </nav>}
    </div>
    </DoorTransitionScope>
  </Context.Provider>;
}
