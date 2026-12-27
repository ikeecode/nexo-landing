// Typing as blows on a wall: a letter comes from in front of the screen, hits, and the page takes it.
import { detectCrisis } from "./crisis.ts";

const FLIGHT = 125; // Short enough to stay under the finger.
const LANDED = 430;
export const MAX_BLOWS = 14;

const segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
export const glyphs = (text: string) => segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
/** Scripts whose letters join or reorder must stay whole: they are never cut into separate letters. */
export const separable = (text: string) => /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Inherited}\p{Script=Common}]*$/u.test(text);

/** Which letters are new. Nothing when erasing, or when an accent completes a letter already there. */
export function struck(before: string, after: string): number[] {
  const old = glyphs(before), now = glyphs(after);
  const grown = now.length - old.length;
  if (grown <= 0) return [];
  let start = 0;
  while (start < old.length && old[start] === now[start]) start++;
  return Array.from({ length: grown }, (_, index) => start + index).filter(index => now[index]?.trim());
}
/** Capitals and exclamation marks hit harder. */
export const force = (letter: string) => /[!?]/.test(letter) || (letter !== letter.toLowerCase() && letter === letter.toUpperCase()) ? 1.5 : 1;

/** Never on words of distress, never against the visitor's motion preference. */
const allowed = (text: string) => !matchMedia("(prefers-reduced-motion: reduce)").matches && !detectCrisis(text);

type Mark = { x: number; y: number; size: number; power: number; color: string; born: number; cracks: { angle: number; reach: number; bend: number }[]; chips: { vx: number; vy: number; size: number; spin: number }[] };
let marks: Mark[] = [];
let canvas: HTMLCanvasElement | null = null;
let frame = 0;

function paint(now: number) {
  const context = canvas?.getContext("2d");
  marks = marks.filter(mark => now - mark.born < 1000);
  if (!canvas || !context || !marks.length) { canvas?.remove(); canvas = null; marks = []; frame = 0; return; }
  const ratio = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(innerWidth * ratio) || canvas.height !== Math.round(innerHeight * ratio)) { canvas.width = Math.round(innerWidth * ratio); canvas.height = Math.round(innerHeight * ratio); }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, innerWidth, innerHeight);
  for (const mark of marks) {
    const age = now - mark.born;
    if (age < 0) continue;
    const { x, y, size, power } = mark;
    context.strokeStyle = context.fillStyle = mark.color;
    // The shock leaves along the wall.
    const wave = Math.min(1, age / 340);
    if (wave < 1) {
      context.globalAlpha = (1 - wave) * 0.4;
      context.lineWidth = Math.max(1, size * 0.07 * (1 - wave));
      context.beginPath(); context.arc(x, y, size * (0.4 + (1 - (1 - wave) ** 3) * 1.15 * power), 0, Math.PI * 2); context.stroke();
    }
    // Hairline cracks open at once, then the wall heals.
    const opening = Math.min(1, age / 70), healing = 1 - Math.max(0, (age - 300) / 700);
    context.globalAlpha = 0.42 * healing;
    context.lineWidth = Math.max(0.8, size * 0.014);
    for (const crack of mark.cracks) {
      const from = size * 0.42, reach = size * crack.reach * power * opening;
      context.beginPath();
      context.moveTo(x + Math.cos(crack.angle) * from, y + Math.sin(crack.angle) * from);
      context.lineTo(x + Math.cos(crack.angle + crack.bend) * (from + reach * 0.5), y + Math.sin(crack.angle + crack.bend) * (from + reach * 0.5));
      context.lineTo(x + Math.cos(crack.angle) * (from + reach), y + Math.sin(crack.angle) * (from + reach));
      context.stroke();
    }
    const time = age / 1000;
    context.globalAlpha = Math.max(0, 0.8 * (1 - age / 620));
    if (age < 620) for (const chip of mark.chips) {
      context.save();
      context.translate(x + chip.vx * time, y + chip.vy * time + size * 9 * time * time);
      context.rotate(chip.spin * time);
      context.beginPath(); context.moveTo(-chip.size, chip.size * 0.6); context.lineTo(chip.size, chip.size * 0.3); context.lineTo(0, -chip.size); context.fill();
      context.restore();
    }
  }
  context.globalAlpha = 1;
  frame = requestAnimationFrame(paint);
}

function mark(x: number, y: number, size: number, power: number, color: string, delay: number) {
  const turn = Math.random() * Math.PI * 2;
  marks.push({ x, y, size, power, color, born: performance.now() + delay,
    cracks: Array.from({ length: 5 }, (_, index) => ({ angle: turn + index * 1.257 + Math.random() * 0.6, reach: 0.25 + Math.random() * 0.5, bend: (Math.random() - 0.5) * 0.5 })),
    chips: Array.from({ length: 9 }, () => { const angle = Math.random() * Math.PI * 2, speed = size * (2 + Math.random() * 4) * power; return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - size, size: Math.max(1.2, size * (0.02 + Math.random() * 0.035)), spin: (Math.random() - 0.5) * 24 }; }) });
  marks = marks.slice(-24);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:44";
    document.body.append(canvas);
  }
  if (!frame) frame = requestAnimationFrame(paint);
}

const recoils = new WeakMap<Element, Animation>();
/** The surface gives way, then comes back. Added to whatever already moves it. */
function recoil(element: Element, power: number, delay: number) {
  recoils.get(element)?.cancel();
  const side = (Math.random() - 0.5) * 2;
  recoils.set(element, element.animate([
    { transform: "translate(0, 0)" },
    { transform: `translate(${side * 5 * power}px, ${5 * power}px) rotate(${side * 0.5 * power}deg) scale(${1 - 0.018 * power})`, offset: 0.14 },
    { transform: `translate(${-side * 3 * power}px, ${-2.5 * power}px) rotate(${-side * 0.25 * power}deg)`, offset: 0.42 },
    { transform: `translate(${side * power}px, ${power}px)`, offset: 0.7 },
    { transform: "translate(0, 0)" },
  ], { duration: 300, delay, easing: "ease-out", composite: "add" }));
}

function flight(power: number, from: number) {
  const x = (Math.random() - 0.5) * 0.9, y = 0.25 + Math.random() * 0.35, turn = (Math.random() - 0.5) * 36;
  return [
    { transform: `translate(${x}em, ${y}em) scale(${from * power}) rotate(${turn}deg)`, opacity: 0, easing: "cubic-bezier(0.6, 0, 0.9, 0.4)" },
    { transform: `translate(${x * 0.4}em, ${y * 0.4}em) scale(${from * 0.45 * power}) rotate(${turn * 0.4}deg)`, opacity: 0.85, offset: (FLIGHT * 0.6) / LANDED, easing: "linear" },
    { transform: "translate(0, 0) scale(0.84) rotate(0deg)", opacity: 1, offset: FLIGHT / LANDED, easing: "ease-out" },
    { transform: `scale(${1 + 0.1 * power})`, opacity: 1, offset: 0.52 },
    { transform: "scale(0.98)", opacity: 1, offset: 0.76 },
    { transform: "scale(1)", opacity: 1 },
  ];
}

/** Letters already on the page, one element per visible letter. `walls` take the blow with them. */
export function strikeLetters(letters: readonly HTMLElement[], before: string, after: string, walls: readonly (Element | null)[]) {
  const fresh = struck(before, after);
  if (!fresh.length || !allowed(after)) return;
  const all = glyphs(after);
  const position = (index: number) => all.slice(0, index).filter(letter => letter.trim()).length;
  let strongest = 1;
  fresh.slice(-MAX_BLOWS).forEach((index, order) => {
    const at = position(index), letter = letters[at];
    if (!letter) return;
    const power = force(all[index]), wait = order * 26, style = getComputedStyle(letter);
    strongest = Math.max(strongest, power);
    const box = letter.getBoundingClientRect(), size = parseFloat(style.fontSize);
    letter.animate(flight(power, 8), { duration: LANDED, delay: wait, fill: "backwards" });
    mark(box.left + box.width / 2, box.top + box.height / 2, size, power, style.color, wait + FLIGHT);
    for (const step of [-3, -2, -1, 1, 2, 3]) {
      const near = letters[at + step];
      if (!near || fresh.length > 3) continue;
      const push = size * 0.055 * power / Math.abs(step);
      near.animate([{ transform: "translate(0, 0)" }, { transform: `translate(${Math.sign(step) * push}px, ${-push * 1.6}px) rotate(${step * 2.4 * power / Math.abs(step)}deg)`, offset: 0.25 }, { transform: "translate(0, 0)" }], { duration: 280, delay: wait + FLIGHT, easing: "ease-out", composite: "add" });
    }
  });
  for (const wall of walls) if (wall) recoil(wall, strongest, FLIGHT);
  navigator.vibrate?.(strongest > 1 ? 18 : 9);
}

/** Where the last typed letter stands inside an ordinary field. */
function caretBox(field: HTMLInputElement | HTMLTextAreaElement, end: number) {
  const style = getComputedStyle(field), twin = document.createElement("div"), last = document.createElement("span");
  for (const name of ["font", "letter-spacing", "padding", "border-width", "border-style", "box-sizing", "text-align", "line-height", "text-indent"]) twin.style.setProperty(name, style.getPropertyValue(name));
  const area = field instanceof HTMLTextAreaElement;
  Object.assign(twin.style, { position: "fixed", left: "0", top: "0", width: `${field.offsetWidth}px`, visibility: "hidden", whiteSpace: area ? "pre-wrap" : "pre", overflowWrap: "anywhere", borderColor: "transparent" });
  const typed = glyphs(field.value.slice(0, end));
  last.textContent = typed.pop() ?? "";
  twin.append(typed.join(""), last, field.value.slice(end));
  document.body.append(twin);
  const box = last.getBoundingClientRect(), height = twin.offsetHeight;
  twin.remove();
  const place = field.getBoundingClientRect();
  return { letter: last.textContent, style, x: place.left + box.left - field.scrollLeft, y: place.top + box.top - field.scrollTop + (area ? 0 : (field.offsetHeight - height) / 2), place };
}

/** Ordinary fields keep their own text; a lighter copy of the letter comes and hits it. */
export function strikeFields() {
  const values = new WeakMap<Element, string>();
  const field = (event: Event) => event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLInputElement && /^(text|email|tel)$/.test(event.target.type)) ? event.target : null;
  const remember = (event: Event) => { const target = field(event); if (target) values.set(target, target.value); };
  const hit = (event: Event) => {
    const target = field(event);
    if (!target) return;
    const before = values.get(target) ?? "";
    values.set(target, target.value);
    if (target.closest("[data-struck]") || struck(before, target.value).length !== 1 || !separable(target.value) || !allowed(target.value)) return;
    const { letter, style, x, y, place } = caretBox(target, target.selectionStart ?? target.value.length);
    if (!letter.trim() || x < place.left || x > place.right || y < place.top - 4 || y > place.bottom) return;
    const power = force(letter), size = parseFloat(style.fontSize), ghost = document.createElement("span");
    ghost.setAttribute("aria-hidden", "true");
    ghost.textContent = letter;
    Object.assign(ghost.style, { position: "fixed", left: `${x}px`, top: `${y}px`, font: style.font, letterSpacing: style.letterSpacing, color: style.color, pointerEvents: "none", zIndex: "44", whiteSpace: "pre" });
    document.body.append(ghost);
    const box = ghost.getBoundingClientRect();
    ghost.animate(flight(power, 5), { duration: LANDED }).finished.catch(() => {}).finally(() => ghost.remove());
    mark(box.left + box.width / 2, box.top + box.height / 2, size, power, style.color, FLIGHT);
    recoil(target, power * 0.45, FLIGHT);
  };
  document.addEventListener("focusin", remember);
  document.addEventListener("input", hit);
  return () => { document.removeEventListener("focusin", remember); document.removeEventListener("input", hit); };
}
