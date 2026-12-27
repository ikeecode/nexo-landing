"use client";

import { type RefObject, useEffect, useRef } from "react";
import { BANDS, dotCount, drawSphere, sphereDots, sphereRoom, turnAxes } from "@/lib/dot-sphere";

export type SphereSignal = { level: number; bands: Float32Array; speaking: boolean; awake: boolean; connecting: boolean };
export const quietSignal = (): SphereSignal => ({ level: 0, bands: new Float32Array(BANDS), speaking: false, awake: true, connecting: false });

/** Drag it to turn it, tap it to scatter the dots; they always come back together. */
export function DotSphere({ signal, label, onTap }: { signal: RefObject<SphereSignal>; label?: string; onTap?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tap = useRef(onTap);
  useEffect(() => { tap.current = onTap; }, [onTap]);
  useEffect(() => {
    const node = canvas.current!, host = node.parentElement!;
    const ctx = node.getContext("2d");
    if (!ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const axes = [1, 0, 0, 0, 0.94, 0.34, 0, -0.34, 0.94];
    const bands = new Float32Array(BANDS);
    let dots = sphereDots(90), request = 0, last = 0, time = 0, level = 0, speaking = 0, awake = 0, scatter = still.matches ? 0 : 1, burst = -Infinity;
    let hand: { id: number; x: number; y: number; at: number; moved: boolean } | null = null, vx = 0, vy = 0, dragged = false;
    const draw = (now: number) => {
      request = requestAnimationFrame(draw);
      // Reduced motion: ten calm frames a second, without spin, waves or scattering.
      if (still.matches && now - last < 100) return;
      const dt = Math.min(0.05, (now - last) / 1000), ease = (speed: number) => 1 - Math.exp(-dt * speed);
      last = now;
      const side = host.clientWidth;
      if (!side) return;
      const ratio = Math.min(2, devicePixelRatio || 1), room = sphereRoom(side), pixels = Math.round(side * (1 + room * 2) * ratio);
      if (node.width !== pixels) {
        node.width = node.height = pixels;
        node.style.width = node.style.height = `${(1 + room * 2) * 100}%`;
        node.style.left = node.style.top = `${-room * 100}%`;
      }
      if (dots.length !== dotCount(side)) dots = sphereDots(dotCount(side));
      const heard = signal.current;
      level += (heard.level - level) * ease(heard.level > level ? 22 : 7);
      for (let i = 0; i < BANDS; i++) bands[i] += (heard.bands[i] - bands[i]) * ease(heard.bands[i] > bands[i] ? 26 : 8);
      speaking += (Number(heard.speaking) - speaking) * ease(5);
      awake += (Number(heard.awake) - awake) * ease(4);
      const loose = still.matches ? 0 : heard.connecting ? 0.34 + 0.12 * Math.sin(now / 260) : Math.sin(Math.min(1, Math.max(0, (now - burst) / 1500)) * Math.PI) ** 2;
      scatter += (loose - scatter) * ease(6);
      if (!still.matches) time += dt * (heard.connecting ? 3 : 1);
      if (!hand && (vx || vy)) {
        turnAxes(axes, vx * dt, vy * dt);
        vx *= Math.exp(-dt * 3); vy *= Math.exp(-dt * 3);
      }
      ctx.setTransform(ratio, 0, 0, ratio, side * room * ratio, side * room * ratio);
      drawSphere(ctx, side, dots, { level: still.matches ? 0 : level, bands, speaking, scatter, awake, time, axes });
    };
    const visibility = () => { cancelAnimationFrame(request); if (!document.hidden) { last = performance.now(); request = requestAnimationFrame(draw); } };
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button) return;
      hand = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, moved: false };
      vx = vy = 0; dragged = false;
    };
    const move = (event: PointerEvent) => {
      if (hand?.id !== event.pointerId) return;
      const dx = event.clientX - hand.x, dy = event.clientY - hand.y;
      if (!hand.moved) { if (Math.hypot(dx, dy) < 5) return; host.setPointerCapture(event.pointerId); }
      const turn = 2.6 / host.clientWidth, seconds = Math.max(0.01, (event.timeStamp - hand.at) / 1000);
      turnAxes(axes, dx * turn, dy * turn);
      vx = still.matches ? 0 : dx * turn / seconds; vy = still.matches ? 0 : dy * turn / seconds;
      Object.assign(hand, { x: event.clientX, y: event.clientY, at: event.timeStamp, moved: true });
      dragged = true;
    };
    const up = (event: PointerEvent) => { if (hand?.id === event.pointerId) { if (event.timeStamp - hand.at > 90) vx = vy = 0; hand = null; } };
    const click = () => { if (dragged) { dragged = false; return; } burst = performance.now(); tap.current?.(); };
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", up);
    host.addEventListener("click", click);
    document.addEventListener("visibilitychange", visibility);
    visibility();
    return () => {
      cancelAnimationFrame(request);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", up);
      host.removeEventListener("click", click);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [signal]);
  return label ? <button type="button" className="dot-sphere" aria-label={label}><canvas ref={canvas} aria-hidden="true" /></button>
    : <span className="dot-sphere" aria-hidden="true"><canvas ref={canvas} /></span>;
}
