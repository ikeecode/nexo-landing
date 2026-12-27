"use client";

import { useEffect, useRef } from "react";
import "./dot-scrollbar.css";

const DOTS = 27;

/** The page's scrollbar: a dotted line that swells around where you are. Drag it, or click a dot. */
export function DotScrollbar() {
  const rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = rail.current!, page = document.documentElement;
    const dots = Array.from(element.children) as HTMLElement[];
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, shown = -1, speed = 0, hover = -1, dragging = false;
    const range = () => Math.max(1, page.scrollHeight - innerHeight);
    const place = () => Math.min(1, Math.max(0, scrollY / range()));

    const draw = () => {
      frame = 0;
      const target = place();
      if (shown < 0 || still.matches) shown = target;
      const step = (target - shown) * 0.2;
      shown += step;
      // Moving fast spreads the swell over more dots; stopping gathers it again.
      speed += (Math.min(1, Math.abs(step) * 45) - speed) * 0.18;
      const width = 1.5 + speed * 3;
      dots.forEach((dot, index) => {
        const near = Math.exp(-(((index - shown * (DOTS - 1)) / width) ** 2));
        const under = hover < 0 ? 0 : Math.exp(-(((index - hover * (DOTS - 1)) / 1.6) ** 2)) * 0.55;
        const swell = Math.max(near, under);
        dot.style.transform = `scale(${(0.28 + swell * 0.72).toFixed(3)})`;
        dot.style.opacity = (0.38 + swell * 0.62).toFixed(3);
      });
      if (Math.abs(target - shown) > 0.0004 || speed > 0.01) wake();
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

    const at = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      const pad = box.height / DOTS / 2;
      return Math.min(1, Math.max(0, (event.clientY - box.top - pad) / (box.height - pad * 2)));
    };
    const go = (value: number, smooth: boolean) => scrollTo({ top: value * range(), behavior: smooth && !still.matches ? "smooth" : "instant" });
    const down = (event: PointerEvent) => { dragging = true; element.setPointerCapture(event.pointerId); event.preventDefault(); go(at(event), true); };
    const move = (event: PointerEvent) => { hover = at(event); if (dragging) go(hover, false); wake(); };
    const up = () => { dragging = false; };
    const leave = () => { hover = -1; wake(); };

    page.setAttribute("data-dots", "");
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    element.addEventListener("pointerleave", leave);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      page.removeAttribute("data-dots");
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
      element.removeEventListener("pointerleave", leave);
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
    };
  }, []);

  // Keyboard and assistive technology already scroll the page itself; this is its picture.
  return <div ref={rail} className="dot-scrollbar" aria-hidden="true">{Array.from({ length: DOTS }, (_, index) => <span key={index} />)}</div>;
}
