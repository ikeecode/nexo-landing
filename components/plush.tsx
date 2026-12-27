"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

/** A plush filmed frame by frame: scrolling is the hand that moves it. Still, on its best pose, without motion. */
export function Plush({ poses, cover = poses[0], first = false, sizes = "(max-width: 767px) 80vw, 40vw" }: { poses: readonly string[]; cover?: string; first?: boolean; sizes?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current!, images = Array.from(element.children) as HTMLElement[];
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, shown = -1;
    const draw = () => {
      frame = 0;
      const place = element.getBoundingClientRect();
      const part = first ? scrollY / (innerHeight * 0.6) : 1 - (place.top + place.height / 2 - innerHeight * 0.3) / (innerHeight * 0.5);
      const next = still.matches ? poses.indexOf(cover) : Math.min(poses.length - 1, Math.max(0, Math.floor(part * poses.length)));
      if (next === shown) return;
      shown = next;
      images.forEach((image, index) => { image.dataset.shown = String(index === next); });
    };
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    still.addEventListener("change", wake);
    wake();
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", wake); removeEventListener("resize", wake); still.removeEventListener("change", wake); };
  }, [poses, cover, first]);
  return <div ref={box} className="plush" aria-hidden="true">
    {poses.map(pose => <Image key={pose} src={`/media/home/${pose}.webp`} alt="" width={960} height={960} sizes={sizes} loading={first ? "eager" : "lazy"} data-shown={pose === cover} draggable={false} />)}
  </div>;
}

/** Tells the page when the middle of the screen is in a dark part, so what floats above stays readable. */
export function NightWatch({ of }: { of: string }) {
  useEffect(() => {
    const target = document.getElementById(of);
    if (!target) return;
    const page = document.documentElement;
    const watch = new IntersectionObserver(([entry]) => page.toggleAttribute("data-night", entry.isIntersecting), { rootMargin: "-50% 0px -50% 0px" });
    watch.observe(target);
    return () => { watch.disconnect(); page.removeAttribute("data-night"); };
  }, [of]);
  return null;
}
