import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { force, glyphs, separable, struck } from "../lib/strike.ts";

const read = file => readFileSync(new URL(file, import.meta.url), "utf8");
test("only new visible letters hit the wall", () => {
  assert.deepEqual(struck("", "J"), [0]);
  assert.deepEqual(struck("bonjou", "bonjour"), [6]);
  assert.deepEqual(struck("bnjour", "bonjour"), [1]);
  assert.deepEqual(struck("je", "je "), []);
  assert.deepEqual(struck("bonjour", "bonjou"), []);
  assert.deepEqual(struck("e", "é"), []);
  assert.deepEqual(struck("", "a b"), [0, 2]);
  assert.equal(glyphs("e\u0301👩‍👧").length, 2);
});
test("capitals hit harder; joined scripts stay whole", () => {
  assert.ok(force("A") > force("a")); assert.ok(force("!") > force("."));
  assert.equal(force("7"), 1);
  assert.equal(separable("Ça va, 100 % 😀"), true);
  assert.equal(separable("مرحبا"), false);
});
test("blows stop for distress and reduced motion, and send or store nothing", () => {
  const source = read("../lib/strike.ts");
  assert.match(source, /prefers-reduced-motion: reduce\)"\)\.matches && !detectCrisis\(text\)/);
  assert.equal([...source.matchAll(/!allowed\(/g)].length, 2);
  assert.doesNotMatch(source, /fetch\(|localStorage|sessionStorage|sendBeacon|console\./);
  assert.match(read("../components/struck-text.tsx"), /aria-hidden="true"/);
});
