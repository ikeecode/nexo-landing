import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { detectCrisis } from "../lib/crisis.ts";
import { entranceEntries } from "../lib/entrance-copy.ts";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const home = read("../components/home.tsx");

for (const phrase of ["J’ai plus envie de vivre", "je veux mourir", "ENVIE DE DISPARAÎTRE", "me faire du mal", "ils seraient mieux sans moi", "I want to die", "I don’t want to live", "kill myself"]) {
  test(`distress is recognised: ${phrase}`, () => assert.equal(detectCrisis(phrase), true));
}
for (const phrase of ["", "je suis fatigué de faire semblant", "j’ai un partiel demain", "I feel tired", "rien de spécial"]) {
  test(`ordinary words stay ordinary: ${phrase || "(empty)"}`, () => assert.equal(detectCrisis(phrase), false));
}
test("distress is checked before any words are allowed to fade", () => {
  assert.match(home, /if \(detectCrisis\(words\)\) \{ openHelp\(\); return; \}\s*travel\(/);
  assert.match(home, /detectCrisis\(wordsRef\.current\)\) \{ stopGlide\(\); scrollTo\(\{ top: 0[^}]+\}\); openHelp\(\); \}/);
  const provider = read("../components/landing-provider.tsx");
  assert.match(provider, /if \(detectCrisis\(text\)\) \{ openHelp\(\); return "refused"; \}/);
  assert.ok(provider.indexOf("detectCrisis(text)") < provider.indexOf("keepWords([...wordsRef.current"));
  assert.match(read("../components/experience.tsx"), /if \(text && addWord\(text\) !== "done"\) return;\s*setMood\(""\)/);
});
test("the home never sends or stores what is written", () => {
  assert.doesNotMatch(home, /\bfetch\(|postJson|apiRequest|localStorage|sessionStorage|console\./);
  assert.match(home, /spellCheck=\{false\}/);
});
test("help is reachable from the shared header, with only confirmed lines", () => {
  assert.match(read("../components/landing-provider.tsx"), /className="help-open" onClick=\{openHelp\}/);
  const sheet = read("../components/help-sheet.tsx");
  for (const number of ["3114", "988", "116 123", "findahelpline.com"]) assert.ok(sheet.includes(number));
});
test("the three corrections come from the original copy in both languages", () => {
  for (const id of ["remix-15", "remix-7", "remix-6"]) for (const locale of ["fr", "en"]) assert.ok(entranceEntries[locale].find(entry => entry.id === id)?.struck);
});
test("the short form keeps the waitlist contract and explicit consent", () => {
  const form = read("../components/notify-form.tsx");
  assert.match(form, /postJson\("waitlist", \{ email: result\.data\.email, locale, consent: true, policy_version: POLICY_VERSION \}, 201/);
  assert.doesNotMatch(form, /defaultChecked/);
});

test("the film is optional: reduced motion keeps still, readable scenes", () => {
  const css = read("../components/home.css");
  assert.match(home, /toggleAttribute\("data-live", !still\.matches\)/);
  assert.match(css, /\.film\[data-live\] \.film-stage \{ position: sticky/);
  assert.doesNotMatch(css, /^\.film-scene \{[^}]*visibility: hidden/m);
});

test("every plush frame the film asks for exists", async () => {
  const { existsSync } = await import("node:fs");
  const film = read("../lib/film.ts");
  const frames = ["jump", "fall", "hug"].flatMap(name => Array.from({ length: 8 }, (_, index) => `${name}-${index + 1}`));
  const poses = [...new Set([...`${home}${film}`.matchAll(/"((?:ciel|noir)-[a-z]+)"/g)].map(match => match[1]))];
  assert.ok(poses.length > 10);
  for (const frame of [...frames, ...poses]) assert.ok(existsSync(new URL(`../public/media/home/${frame}.webp`, import.meta.url)), frame);
});

test("the dotted scrollbar replaces the native one only once it runs", () => {
  const bar = read("../components/dot-scrollbar.tsx"), css = read("../components/dot-scrollbar.css");
  assert.match(bar, /setAttribute\("data-dots"/);
  assert.match(css, /html\[data-dots\] \{ scrollbar-width: none/);
  assert.match(css, /html:not\(\[data-dots\]\) \.dot-scrollbar \{ display: none/);
});
