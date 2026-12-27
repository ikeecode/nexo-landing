"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { glyphs, strikeLetters } from "@/lib/strike";

/** The letters of a one-line field, drawn one by one over it so that each can hit the wall. The field keeps the real text. */
export function StruckText({ text, field, className }: { text: string; field: RefObject<HTMLInputElement | null>; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  const previous = useRef("");
  useLayoutEffect(() => {
    const line = box.current!.firstElementChild as HTMLElement, input = field.current!;
    // Follow the field when the sentence is longer than it.
    const follow = () => { line.style.translate = `${-input.scrollLeft}px 0`; box.current?.toggleAttribute("data-long", input.scrollWidth > input.clientWidth + 1); };
    follow();
    const later = requestAnimationFrame(follow);
    input.addEventListener("scroll", follow);
    document.addEventListener("selectionchange", follow);
    strikeLetters(Array.from(line.querySelectorAll<HTMLElement>("span")), previous.current, text, [input.parentElement]);
    previous.current = text;
    return () => { cancelAnimationFrame(later); input.removeEventListener("scroll", follow); document.removeEventListener("selectionchange", follow); };
  }, [text, field]);
  return <div ref={box} aria-hidden="true" className={`${className} struck-text`}><p>{glyphs(text).map((letter, index) => letter.trim() ? <span key={index}>{letter}</span> : letter)}</p></div>;
}
