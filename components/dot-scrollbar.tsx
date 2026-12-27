"use client";

import { useEffect, useRef, useState } from "react";
import { stopGlide, travel, type Chapter } from "@/lib/travel";
import "./dot-scrollbar.css";

const DOTS = 27;

/** The page's scrollbar: a dotted line that swells around where you are. Drag it, or click a dot.
 * The parts of the page are its larger dots, and say their name when pointed at. */
export function DotScrollbar({ chapters }: { chapters: readonly Chapter[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const parts = useRef(chapters);
  const [near, setNear] = useState(-1);
  useEffect(() => { parts.current = chapters; dispatchEvent(new Event("resize")); }, [chapters]);

  useEffect(() => {
    const element = rail.current!, page = document.documentElement;
    const dots = Array.from(element.querySelectorAll<HTMLElement>(":scope > span"));
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, shown = -1, speed = 0, hover = -1, dragging = false;
    const range = () => Math.max(1, page.scrollHeight - innerHeight);
    const place = () => Math.min(1, Math.max(0, scrollY / range()));

    // Each part takes the dot closest to its real place on the page.
    let marks: number[] = [];
    const mark = () => { marks = parts.current.map(part => Math.round(Math.min(1, Math.max(0, part.top() / range())) * (DOTS - 1))); };
    const partAt = (value: number) => {
      const dot = value * (DOTS - 1);
      return marks.reduce((best, position, index) => Math.abs(position - dot) < 0.9 && (best < 0 || Math.abs(position - dot) < Math.abs(marks[best] - dot)) ? index : best, -1);
    };

    const draw = () => {
      frame = 0;
      // Nothing to scroll, nothing to show.
      element.toggleAttribute("data-idle", page.scrollHeight - innerHeight < 8);
      mark();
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
        dot.style.transform = `scale(${((marks.includes(index) ? 0.5 : 0.28) + swell * (marks.includes(index) ? 0.5 : 0.72)).toFixed(3)})`;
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
    const down = (event: PointerEvent) => {
      dragging = true; hover = at(event);
      element.setPointerCapture(event.pointerId); event.preventDefault();
      stopGlide();
      const value = at(event), part = partAt(value);
      travel(part < 0 ? value * range() : parts.current[part].top(), { x: event.clientX, y: event.clientY });
    };
    const move = (event: PointerEvent) => {
      const value = at(event);
      if (dragging && Math.abs(value - hover) > 0.002) { stopGlide(); scrollTo({ top: value * range(), behavior: "instant" }); }
      hover = value; setNear(partAt(value)); wake();
    };
    const up = () => { dragging = false; };
    const leave = () => { hover = -1; setNear(-1); wake(); };

    page.setAttribute("data-dots", "");
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    element.addEventListener("pointerleave", leave);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    const grown = new ResizeObserver(wake);
    grown.observe(document.body);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      grown.disconnect();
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
  return <div ref={rail} className="dot-scrollbar" aria-hidden="true">{Array.from({ length: DOTS }, (_, index) => <span key={index} />)}
    {near >= 0 && chapters[near] && <b key={near} ref={label => {
      if (label) label.style.top = `${Math.min(1, Math.max(0, chapters[near].top() / Math.max(1, document.documentElement.scrollHeight - innerHeight))) * 100}%`;
    }}>{chapters[near].label}</b>}
  </div>;
}
