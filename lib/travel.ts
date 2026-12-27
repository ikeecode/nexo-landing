// One way to move everywhere on the site: glide to what is near, open a bubble on what is far.
export type Point = { x: number; y: number };
export type Chapter = { label: string; top: () => number };

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const room = () => Math.max(0, document.documentElement.scrollHeight - innerHeight);
const clampTop = (top: number) => Math.min(room(), Math.max(0, top));

/** The stop a gesture was heading for. Past the last one, or without a real gesture, the page is left alone. */
export function nextStop(stops: readonly number[], from: number, now: number, slack = 40): number | null {
  if (!stops.length || now > stops[stops.length - 1] + 4) return null;
  const moved = now - from;
  if (Math.abs(moved) < slack) return stops.reduce((best, stop) => Math.abs(stop - now) < Math.abs(best - now) ? stop : best);
  return (moved > 0 ? stops.find(stop => stop >= now - 4) : stops.findLast(stop => stop <= now + 4)) ?? null;
}
/** Long enough to watch the scene play, never long enough to wait. */
export const glideTime = (distance: number, screen: number) => Math.round(Math.min(2200, 380 + Math.abs(distance) / Math.max(1, screen) * 720));

let frame = 0;
export const gliding = () => frame !== 0;
export function stopGlide() { cancelAnimationFrame(frame); frame = 0; }

/** Scroll that hands over at once: any wheel, touch, key or other scroll wins over it. */
export function glide(top: number, milliseconds?: number) {
  stopGlide();
  const from = scrollY, to = clampTop(top), distance = to - from;
  if (Math.abs(distance) < 1) return;
  if (reduced()) { scrollTo({ top: to, behavior: "instant" }); return; }
  const span = milliseconds ?? glideTime(distance, innerHeight), start = performance.now();
  let left = from;
  const step = (now: number) => {
    if (Math.abs(scrollY - left) > 3) { frame = 0; return; }
    const part = Math.min(1, Math.max(0, (now - start) / span));
    scrollTo({ top: from + distance * (0.5 - Math.cos(part * Math.PI) / 2), behavior: "instant" });
    left = scrollY;
    frame = part < 1 ? requestAnimationFrame(step) : 0;
  };
  frame = requestAnimationFrame(step);
}

/** Runs `change` behind a bubble that opens from `point`, or as a plain soft fade without one. */
export function reveal(change: () => void | Promise<void>, point?: Point) {
  if (reduced() || document.hidden || !document.startViewTransition) { void change(); return; }
  const page = document.documentElement;
  if (point) {
    page.style.setProperty("--travel-x", `${point.x}px`);
    page.style.setProperty("--travel-y", `${point.y}px`);
    page.style.setProperty("--travel-r", `${Math.hypot(Math.max(point.x, innerWidth - point.x), Math.max(point.y, innerHeight - point.y))}px`);
  }
  page.dataset.travel = point ? "bubble" : "fade";
  const transition = document.startViewTransition(change);
  // A newer transition skips this one: nothing to report, the change itself is done.
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}

let land = () => {};
/** The home film registers how to catch up at once after a jump. */
export function onLand(callback: () => void) { land = callback; return () => { if (land === callback) land = () => {}; }; }

/** Near: glide there. Far: arrive directly, instead of fast-forwarding through everything between. */
export function travel(top: number, point: Point = { x: innerWidth / 2, y: innerHeight / 2 }) {
  const to = clampTop(top);
  if (Math.abs(to - scrollY) < innerHeight * 2.6) { glide(to); return; }
  stopGlide();
  reveal(() => { scrollTo({ top: to, behavior: "instant" }); land(); }, point);
}

/** Once a gesture is over, let the page come to rest on a complete picture. */
export function restOnStops(stops: () => number[]) {
  let timer: ReturnType<typeof setTimeout> | undefined, from = scrollY, last = scrollY, moving = false, held = false;
  const settle = () => {
    if (held || gliding()) return;
    moving = false;
    if (document.querySelector("dialog[open]")) return;
    const to = nextStop(stops(), from, scrollY);
    if (to !== null) glide(to);
  };
  const arm = () => { clearTimeout(timer); timer = setTimeout(settle, 150); };
  const scroll = () => {
    // Browsers may announce a wheel after moving the page: the gesture starts at the last known place.
    const before = last;
    last = scrollY;
    if (gliding()) { moving = false; return; }
    if (!moving) { moving = true; from = before; }
    arm();
  };
  const begin = () => stopGlide();
  const hold = () => { held = true; begin(); };
  const release = () => { held = false; if (moving) arm(); };
  const passive = { passive: true } as const;
  addEventListener("scroll", scroll, passive);
  addEventListener("wheel", begin, passive);
  addEventListener("keydown", begin);
  addEventListener("pointerdown", hold, true);
  addEventListener("touchstart", hold, passive);
  for (const name of ["pointerup", "touchend", "touchcancel"]) addEventListener(name, release, passive);
  return () => {
    clearTimeout(timer); stopGlide();
    removeEventListener("scroll", scroll);
    removeEventListener("wheel", begin);
    removeEventListener("keydown", begin);
    removeEventListener("pointerdown", hold, true);
    removeEventListener("touchstart", hold);
    for (const name of ["pointerup", "touchend", "touchcancel"]) removeEventListener(name, release);
  };
}

/** Where a part starts, clear of the header that stays on top. */
export function partTop(target: HTMLElement) {
  const space = (value: string) => parseFloat(value) || 0;
  return target.getBoundingClientRect().top + scrollY - space(getComputedStyle(target).scrollMarginTop) - space(getComputedStyle(document.documentElement).scrollPaddingTop);
}

/** Same-page links glide, and keep the address and keyboard position a native link would give. */
export function goToHash(hash: string, point: Point) {
  const target = document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!target) return false;
  if (location.hash !== hash) history.pushState(null, "", hash);
  if (!target.hasAttribute("tabindex")) { target.tabIndex = -1; target.dataset.arrived = ""; }
  target.focus({ preventScroll: true });
  travel(partTop(target), point);
  return true;
}

/** What Nexo's voice does when asked to scroll. */
export function scrollPage(direction: "down" | "up" | "top" | "bottom"): boolean {
  const room = document.documentElement.scrollHeight - innerHeight;
  if (room < 8) return false;
  const top = direction === "top" ? 0 : direction === "bottom" ? room : scrollY + innerHeight * (direction === "down" ? 0.85 : -0.85);
  travel(top);
  return true;
}
