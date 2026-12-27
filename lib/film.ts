import type { gsap as Gsap } from "gsap";
import { entranceLetterFlight } from "@/lib/entrance-motion";

// The home is one fixed stage. Scroll is time: 1 unit = one beat, FILM_BEATS in total.
export const FILM_BEATS = 25;
export const SCREENS_PER_BEAT = 0.42;
/** The beats where the picture is complete. Scrolling comes to rest there, never between two scenes. */
export const FILM_STOPS = [0, 5.95, 6.88, 9.95, 12.15, 14.7, 17.3, 18.8, 20.2, 21.62, FILM_BEATS];
export const FILM_CHAPTERS = [
  { beat: 0, scene: "doors", fr: "Accueil", en: "Home" },
  { beat: 5.95, scene: "sky", fr: "Respirer", en: "Breathe" },
  { beat: 12.15, scene: "weight", fr: "Un pas après l’autre", en: "One step at a time" },
  { beat: 17.3, scene: "night", fr: "La nuit", en: "At night" },
  { beat: 18.8, scene: "where", fr: "Tes mots", en: "Your words" },
  { beat: FILM_BEATS, scene: "morning", fr: "Revenir", en: "Come back" },
] as const;
/** Where a beat sits on the page, whatever the browser bars are doing. */
export function beatTop(film: HTMLElement, beat: number) {
  return film.offsetTop + (film.offsetHeight - innerHeight) * beat / FILM_BEATS;
}
type G = typeof Gsap;

/** Layout position inside the stage, ignoring every transform GSAP has applied. */
export function layoutCenter(element: HTMLElement, stage: HTMLElement) {
  let x = element.offsetWidth / 2, y = element.offsetHeight / 2;
  for (let node: HTMLElement | null = element; node && node !== stage; node = node.offsetParent as HTMLElement | null) { x += node.offsetLeft; y += node.offsetTop; }
  return { x, y };
}

/** Nexo's original zoom family: each letter flies past the camera, solid, on its own path. */
export function flyPast(timeline: gsap.core.Timeline, targets: HTMLElement[], stage: HTMLElement, at: number, span: number) {
  const duration = span * 0.5;
  targets.forEach((target, index) => {
    const plan = entranceLetterFlight(index, targets.length, { reverse: false, variant: "zoom" });
    // A shuffled launch order, so the phrase bursts open instead of peeling left to right.
    const rank = targets.length > 1 ? ((index * 7) % targets.length) / targets.length : 0;
    const start = at + rank * (span - duration);
    const scale = targets.length > 40 ? 5 : plan.scale;
    const from = () => layoutCenter(target, stage);
    timeline
      .to(target, { scale, rotation: plan.rotation * 1.6, duration, ease: "power2.in" }, start)
      .to(target, { x: () => (stage.clientWidth / 2 - from().x) * 0.45, y: () => (stage.clientHeight / 2 - from().y) * 0.45, duration: duration * 0.6, ease: "power2.in" }, start)
      .to(target, {
        x: () => stage.clientWidth / 2 - from().x + plan.direction * (stage.clientWidth / 2 + target.offsetHeight * scale * 0.75),
        y: () => plan.direction * stage.clientHeight * (0.12 + (index % 3) * 0.16),
        duration: duration * 0.4, ease: "power2.in",
      }, start + duration * 0.6)
      .set(target, { autoAlpha: 0 }, start + duration);
  });
}

export function buildFilm(gsap: G, film: HTMLElement, stage: HTMLElement, onTone: (tone: "paper" | "sky" | "night") => void) {
  const all = (selector: string, root: ParentNode = stage) => Array.from(root.querySelectorAll<HTMLElement>(selector));
  const one = (selector: string, root: ParentNode = stage) => root.querySelector<HTMLElement>(selector)!;
  const W = () => stage.clientWidth, H = () => stage.clientHeight;
  const cover = () => Math.hypot(W(), H()) / (Math.min(W(), H()) * 0.4) * 3.9;
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: film, start: "top top", end: "bottom bottom", scrub: 0.7, invalidateOnRefresh: true },
    onUpdate() {
      const now = tl.time();
      onTone(now < 2.5 ? "paper" : now < 13.6 ? "sky" : now < 22.4 ? "night" : "paper");
    },
  });
  const show = (name: string, at: number, until?: number) => {
    tl.set(one(`[data-scene="${name}"]`), { autoAlpha: 1 }, at);
    if (until) tl.set(one(`[data-scene="${name}"]`), { autoAlpha: 0 }, until);
  };
  const open = (world: string, at: number, duration: number) => {
    // Three skins of one cell: the pale edges run ahead of the world they carry.
    all(`[data-world="${world}"] .film-cell`).forEach((cell, index) => tl.fromTo(cell, { scale: 0, rotation: -50 + index * 14 }, { scale: cover, rotation: 25, duration, ease: "power3.in" }, at + index * 0.18));
  };
  const stamp = (units: HTMLElement[], at: number, gap = 0.12) => units.forEach((unit, index) => {
    const tilt = (index % 3 - 1) * 5;
    tl.fromTo(unit, { y: () => -H() * 0.16, scale: 2.1, rotation: tilt + 14, autoAlpha: 0 }, { y: 0, scale: 0.94, rotation: tilt * 0.4, autoAlpha: 1, duration: 0.3, ease: "power3.in" }, at + index * gap)
      .to(unit, { scale: 1, rotation: 0, duration: 0.2, ease: "back.out(3)" }, at + index * gap + 0.3);
  });
  // Stop-motion: one plush pose replaces another on a hard cut, like a hand moved it between two photos.
  const pose = (actor: string, name: string, at: number) => {
    const images = all(`[data-actor="${actor}"] [data-pose]`);
    tl.set(images.filter(image => image.dataset.pose !== name), { opacity: 0 }, at).set(images.filter(image => image.dataset.pose === name), { opacity: 1 }, at);
  };
  const play = (actor: string, names: string[], at: number, gap: number) => names.forEach((name, index) => pose(actor, name, at + index * gap));
  const reel = (name: string, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => `${name}-${from + index}`);
  /** A soft body takes the hit, then finds its shape again. */
  const squash = (target: HTMLElement, at: number, depth: number, rest = 1) => tl
    .to(target, { scaleY: depth, scaleX: 1 + (1 - depth) * 0.6, duration: 0.12, ease: "power2.out" }, at)
    .to(target, { scaleY: rest, scaleX: 1 + (1 - rest) * 0.6, duration: 0.35, ease: "elastic.out(1.1, 0.45)" }, at + 0.12);
  tl.set(all("[data-ground]"), { transformOrigin: "50% 94%" }, 0);

  // 1. They look at each other, take hands, and jump.
  const duo = one('[data-actor="duo"]');
  play("duo", reel("jump", 2, 5), 0.35, 0.36);
  tl.to(duo, { scaleY: 0.93, scaleX: 1.04, duration: 0.2, ease: "power2.out" }, 1.43).set(duo, { scaleY: 1, scaleX: 1 }, 1.68);
  play("duo", reel("jump", 6, 8), 1.68, 0.24);
  tl.to(duo, { y: () => -H() * 0.05, scale: 1.1, duration: 0.7, ease: "power2.out" }, 1.68)
    .to(duo, { y: () => H() * 1.25, scale: 0.5, rotation: 14, duration: 0.6, ease: "power2.in" }, 2.4)
    .to(all(".film-hint"), { autoAlpha: 0, y: 40, duration: 0.4 }, 0.1);
  open("sky", 1.7, 1.25);
  tl.set(one('[data-scene="doors"]'), { autoAlpha: 0 }, 3.2).set(one('[data-scene="duo"]'), { autoAlpha: 0 }, 3.05);

  // 2. The fall: clouds rush up, Ciel tumbles, Noir drifts by, and the landing becomes a breath.
  show("sky", 2.95, 8.1);
  const ciel = one('[data-actor="ciel"]'), drift = one('[data-actor="drift"]');
  all(".film-cloud").forEach((cloud, index) => {
    const depth = 0.6 + (index % 3) * 0.45;
    tl.fromTo(cloud, { y: () => H() * (0.7 + index * 0.16), scale: depth, rotation: index * 40 }, { y: () => -H() * (1.1 + depth * 0.4), rotation: index * 40 + 30, duration: 1.5 / depth, ease: "none" }, 2.95 + index * 0.12);
  });
  tl.fromTo(ciel, { y: () => -H() * 1.05, x: () => -W() * 0.16, rotation: -12, scale: 0.75 }, { y: () => -H() * 0.2, x: () => W() * 0.07, rotation: 10, scale: 0.95, duration: 1.15, ease: "power1.out" }, 3)
    .to(ciel, { y: 0, x: 0, rotation: 0, scale: 1, duration: 0.42, ease: "power2.in" }, 4.15)
    .fromTo(drift, { y: () => -H() * 0.9, x: () => W() * 0.32, rotation: -30, scale: 0.5 }, { y: () => H() * 1.1, x: () => W() * 0.2, rotation: 150, scale: 0.8, duration: 1.7, ease: "power1.in" }, 2.95);
  play("ciel", reel("fall", 1, 6), 3, 0.26);
  pose("ciel", "fall-7", 4.55); squash(ciel, 4.55, 0.86);
  pose("ciel", "fall-8", 4.85); pose("ciel", "ciel-inhale", 5.2);
  const inhale = all("[data-breath=in] .film-letter"), exhale = all("[data-breath=out] .film-letter");
  tl.set(one("[data-breath=in]"), { autoAlpha: 1 }, 5.06).set(one("[data-breath=out]"), { autoAlpha: 1 }, 6.26)
    .fromTo(one(".film-aura"), { scale: 0, rotation: -20 }, { scale: 2.7, rotation: 12, duration: 1.1, ease: "sine.inOut" }, 5.1)
    .to(ciel, { scale: 1.16, duration: 1, ease: "sine.inOut" }, 5.2)
    .fromTo(inhale, { scale: 0, autoAlpha: 0, x: index => (index - inhale.length / 2) * -60 }, { scale: 1, autoAlpha: 1, x: 0, stagger: 0.04, duration: 0.45, ease: "power3.out" }, 5.05)
    .to(inhale, { x: index => (index - (inhale.length - 1) / 2) * W() * 0.022, duration: 0.65, ease: "sine.in" }, 5.5)
    .to(inhale, { autoAlpha: 0, scale: 0.5, y: 60, stagger: 0.02, duration: 0.2, ease: "power2.in" }, 6.1)
    .to(one(".film-aura"), { scale: 0.35, rotation: -14, duration: 1.1, ease: "sine.inOut" }, 6.25)
    .to(ciel, { scale: 0.96, duration: 1, ease: "sine.inOut" }, 6.25)
    .fromTo(exhale, { autoAlpha: 0, y: 120, scale: 0.3 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.04, duration: 0.4, ease: "power3.out" }, 6.25);
  pose("ciel", "ciel-exhale", 6.22);
  exhale.forEach((letter, index) => tl.to(letter, { x: () => W() * (0.5 + index % 3 * 0.2), y: () => -H() * (0.08 + index % 4 * 0.07), rotation: 40 + index * 25, autoAlpha: 0, duration: 0.7, ease: "power1.in" }, 6.95 + (exhale.length - index) * 0.03));
  tl.fromTo(one(".film-pace"), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" }, 5.5).to(one(".film-pace"), { autoAlpha: 0, duration: 0.25 }, 7.15);
  pose("ciel", "ciel-celebrate", 7.4);
  tl.to(ciel, { y: () => -H() * 1.2, rotation: 18, duration: 0.65, ease: "power2.in" }, 7.4).to(one(".film-aura"), { scale: 0, duration: 0.4 }, 7.35);

  // 3. The weight: every order lands on Noir's head, until he jumps out from under them.
  show("weight", 7.6, 14);
  const noir = one('[data-actor="noir"]'), orders = all("[data-order]");
  tl.fromTo(noir, { y: () => H() * 0.9 }, { y: 0, duration: 0.55, ease: "back.out(1.5)" }, 7.65);
  const faces = ["noir-listen", "noir-think", "noir-exhale"], depths = [0.92, 0.84, 0.74];
  orders.forEach((order, index) => {
    const at = 8.4 + index * 0.55;
    tl.fromTo(order, { y: () => -H() * 0.95, rotation: index % 2 ? 24 : -24 }, { y: () => noir.offsetHeight * 0.9 * (1 - depths[index]), rotation: index % 2 ? 4 : -4, duration: 0.32, ease: "power3.in" }, at);
    pose("noir", faces[index], at + 0.3);
    squash(noir, at + 0.3, depths[index] - 0.08, depths[index]);
    // What is already on his head sinks with him.
    orders.slice(0, index).forEach(below => tl.to(below, { y: () => noir.offsetHeight * 0.9 * (1 - depths[index]), duration: 0.12, ease: "power2.out" }, at + 0.3));
    tl.fromTo(one("i", order), { scaleX: 0 }, { scaleX: 1, duration: 0.16, ease: "power2.inOut" }, 10.15 + index * 0.1);
  });
  pose("noir", "noir-celebrate", 10.6);
  tl.to(noir, { scaleY: 1.06, scaleX: 0.97, y: () => -H() * 0.14, duration: 0.32, ease: "power2.out" }, 10.6);
  orders.forEach((order, index) => {
    const side = [-1, 1, -1][index];
    tl.to(order, { x: () => side * W() * (0.75 + index * 0.1), rotation: side * (220 + index * 60), duration: 0.85, ease: "power1.out" }, 10.6)
      .to(order, { y: () => -H() * 0.35, duration: 0.32, ease: "power2.out" }, 10.6)
      .to(order, { y: () => H() * 1.1, duration: 0.55, ease: "power2.in" }, 10.92);
  });
  tl.to(noir, { y: 0, scaleY: 1, scaleX: 1, duration: 0.28, ease: "power2.in" }, 10.98);
  pose("noir", "noir-rest", 11.26); squash(noir, 11.26, 0.88);
  stamp(all(".film-relief .film-unit"), 11, 0.12);
  tl.to(all(".film-relief .film-unit"), { autoAlpha: 0, y: -90, scale: 0.6, stagger: 0.04, duration: 0.3, ease: "power2.in" }, 12.3)
    // His forehead travels to the exact point where the night cell opens.
    .to(noir, { scale: 5.5, y: () => H() * 0.62 - (layoutCenter(noir, stage).y - noir.offsetHeight * 0.06), duration: 1.5, ease: "power2.in" }, 12.3);
  open("night", 12.95, 0.8);

  // 4. Night: Ciel cannot sleep. Noir comes, offers his company, and stays.
  show("night", 13.6, 18.1);
  const awake = one('[data-actor="awake"]'), friend = one('[data-actor="friend"]');
  tl.fromTo(all(".film-star"), { scale: 0 }, { scale: 1, stagger: { each: 0.03, from: "random" }, duration: 0.4, ease: "back.out(3)" }, 13.65)
    .fromTo(all(".film-clock .film-letter"), { autoAlpha: 0, y: 80 }, { autoAlpha: 1, y: 0, stagger: 0.06, duration: 0.4, ease: "power3.out" }, 13.7)
    .fromTo(awake, { y: () => H() * 0.9 }, { y: 0, duration: 0.6, ease: "back.out(1.2)" }, 13.75)
    .to(all(".film-star"), { scale: index => index % 2 ? 0.35 : 1.7, duration: 1.6, ease: "sine.inOut" }, 14.3);
  tl.set(one(".film-clock"), { autoAlpha: 1 }, 13.71);
  play("awake", ["ciel-think", "ciel-rest", "ciel-think"], 14.3, 0.3);
  // He waddles in, three little hops.
  tl.fromTo(friend, { x: () => -W() }, { x: 0, duration: 1.05, ease: "none" }, 14.9);
  [0, 1, 2].forEach(hop => tl.to(friend, { y: () => -H() * 0.07, rotation: hop % 2 ? -7 : 7, duration: 0.175, ease: "power2.out" }, 14.9 + hop * 0.35).to(friend, { y: 0, rotation: 0, duration: 0.175, ease: "power2.in" }, 15.075 + hop * 0.35));
  squash(friend, 15.95, 0.9);
  pose("awake", "ciel-listen", 15.4); pose("friend", "noir-listen", 16.05);
  tl.to(all(".film-clock .film-letter"), { autoAlpha: 0, y: -60, stagger: 0.03, duration: 0.25, ease: "power2.in" }, 15.8);
  stamp(all(".film-here .film-unit"), 16.1, 0.06);
  pose("awake", "ciel-sleep", 16.95); pose("friend", "noir-sleep", 17.1);
  tl.to(awake, { rotation: -7, x: () => -awake.offsetWidth * 0.13, duration: 0.5, ease: "sine.inOut" }, 16.95)
    .to(friend, { rotation: 6, x: () => friend.offsetWidth * 0.13, duration: 0.5, ease: "sine.inOut" }, 17.05)
    .to(all(".film-here .film-unit"), { autoAlpha: 0, y: -50, stagger: 0.03, duration: 0.25 }, 17.5)
    .to(friend, { x: () => -W(), duration: 0.45, ease: "power2.in" }, 17.65)
    .to(awake, { autoAlpha: 0, scale: 0.8, duration: 0.3 }, 17.75);

  // 5. Where words go, acted out.
  show("where", 17.95, 22.6);
  const keeper = one('[data-actor="keeper"]');
  tl.fromTo(keeper, { y: () => H() * 0.8 }, { y: 0, duration: 0.45, ease: "back.out(1.4)" }, 18);
  const moods = [["ciel-listen", "ciel-rest"], ["ciel-think", "ciel-celebrate"], ["ciel-speak", "ciel-welcome"]];
  all("[data-where]").forEach((beat, index) => {
    const at = 18.2 + index * 1.4;
    const letters = all(".film-letter", beat), caption = one(".film-caption", beat);
    pose("keeper", moods[index][0], at);
    tl.set(beat, { autoAlpha: 1 }, at + 0.01).set(beat, { autoAlpha: 0 }, at + 1.4);
    tl.fromTo(letters, { autoAlpha: 0, scale: 3, y: -60 }, { autoAlpha: 1, scale: 1, y: 0, stagger: { amount: 0.22 }, duration: 0.25, ease: "power3.out" }, at)
      .fromTo(caption, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }, at + 0.25);
    if (index === 0) tl.to(letters, { y: () => -H() * 0.2, autoAlpha: 0, filter: "blur(14px)", scale: 1.4, stagger: { amount: 0.3 }, duration: 0.35, ease: "sine.in" }, at + 0.7);
    if (index === 1) {
      tl.to(letters, {
        x: (_i, letter: HTMLElement) => W() / 2 - layoutCenter(letter, stage).x,
        y: (_i, letter: HTMLElement) => layoutCenter(keeper, stage).y + keeper.offsetHeight * 0.17 - layoutCenter(letter, stage).y,
        scale: 0.06, rotation: 200, stagger: { amount: 0.28 }, duration: 0.42, ease: "power2.in",
      }, at + 0.65).to(letters, { autoAlpha: 0, stagger: { amount: 0.28 }, duration: 0.02 }, at + 1.05);
      tl.to(keeper, { y: () => -H() * 0.08, duration: 0.12, ease: "power2.out" }, at + 1.15).to(keeper, { y: 0, duration: 0.12, ease: "power2.in" }, at + 1.27);
    }
    if (index === 2) tl.to(letters, { x: i => W() * (0.25 + i % 8 * 0.05), y: () => -H() * 0.9, rotation: i => 60 + i % 8 * 30, stagger: { amount: 0.35 }, duration: 0.5, ease: "power2.in" }, at + 0.75);
    pose("keeper", moods[index][1], at + (index === 1 ? 1.15 : 0.85));
    if (index === 2) tl.to(keeper, { rotation: 6, duration: 0.12, yoyo: true, repeat: 3, ease: "sine.inOut" }, at + 0.9);
    tl.to(caption, { autoAlpha: 0, y: -30, duration: 0.16 }, at + 1.24);
  });

  // 6. Morning: the letters that flew past come back, and so do they.
  open("paper", 21.7, 0.95);
  show("morning", 22.45);
  const hug = one('[data-actor="hug"]');
  tl.fromTo(hug, { y: () => H() * 0.9 }, { y: 0, duration: 0.45, ease: "power3.out" }, 22.5);
  play("hug", reel("hug", 2, 8), 22.85, 0.24);
  squash(hug, 23.57, 0.95);
  tl.to(hug, { scale: 1.06, duration: 0.7, ease: "sine.inOut" }, 24.1);
  const back = all('[data-scene="morning"] .film-letter');
  back.forEach((letter, index) => {
    const side = index % 2 ? 1 : -1;
    tl.fromTo(letter, { x: () => side * W() * 0.9, y: () => side * H() * 0.3, scale: 9, rotation: side * 24, autoAlpha: 0 }, { x: 0, y: 0, scale: 1, rotation: 0, autoAlpha: 1, duration: 0.8, ease: "power3.out" }, 23.4 + (index * 7 % back.length) / back.length * 0.6);
  });
  tl.to({}, { duration: Math.max(0.01, FILM_BEATS - tl.duration()) });
  return tl;
}
