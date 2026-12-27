import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { glideTime, nextStop } from "../lib/travel.ts";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const stops = [0, 1000, 1300, 2000];

test("scrolling comes to rest on the next complete picture, in the direction of the gesture", () => {
  assert.equal(nextStop(stops, 0, 120), 1000);
  assert.equal(nextStop(stops, 1000, 900), 0);
  assert.equal(nextStop(stops, 0, 1100), 1300);
  assert.equal(nextStop(stops, 1000, 1000), 1000);
});
test("a tiny accidental move returns where it was", () => {
  assert.equal(nextStop(stops, 1000, 1020), 1000);
  assert.equal(nextStop(stops, 1000, 985), 1000);
});
test("after the film the page scrolls freely, and coming back re-enters it", () => {
  assert.equal(nextStop(stops, 2000, 2300), null);
  assert.equal(nextStop(stops, 2500, 1900), 1300);
  assert.equal(nextStop([], 0, 300), null);
});
test("a glide is never abrupt nor endless", () => {
  assert.ok(glideTime(50, 900) >= 380);
  assert.equal(glideTime(-2000, 900), glideTime(2000, 900));
  assert.equal(glideTime(99999, 900), 2200);
});
test("page changes never glide up from the previous page's position", () => {
  assert.doesNotMatch(read("../app/globals.css"), /scroll-behavior: smooth/);
});
test("movement is optional and hands over to the visitor", () => {
  const travel = read("../lib/travel.ts");
  assert.match(travel, /if \(reduced\(\) \|\| document\.hidden \|\| !document\.startViewTransition\) \{ void change\(\); return; \}/);
  assert.match(travel, /if \(reduced\(\)\) \{ scrollTo/);
  for (const input of ["wheel", "keydown", "pointerdown", "touchstart"]) assert.ok(travel.includes(`addEventListener("${input}"`));
});
test("one name for the demo, and the same ways in from every page", () => {
  const provider = read("../components/landing-provider.tsx");
  assert.doesNotMatch(provider + read("../components/home.tsx"), /Ressentir|Mon instant|Essayer la démo/);
  assert.match(provider, /\{pathname !== "\/experience" && <nav className="mobile-app-nav/);
});

test("a direct link opened in a background tab reaches its part once the tab is seen", () => {
  const provider = read("../components/landing-provider.tsx");
  assert.match(provider, /if \(!location\.hash \|\| !document\.hidden\) return;/);
  assert.match(provider, /"visibilitychange", seen, \{ once: true \}/);
});
