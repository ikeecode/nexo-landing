import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { actionNames, pageName, pagePath, parseAction } from "../lib/nexo-actions.ts";
import { MAX_WORD_LENGTH } from "../lib/quilt.ts";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const provider = read("../components/landing-provider.tsx");
const voice = read("../components/nexo-voice.tsx");

test("only the listed actions, with exact arguments, are accepted", () => {
  assert.deepEqual(parseAction("go_to", { page: "home" }), { name: "go_to", args: { page: "home" } });
  assert.deepEqual(parseAction("add_word", { text: " mieux " }), { name: "add_word", args: { text: "mieux" } });
  for (const [name, args] of [["go_to", { page: "https://evil.example" }], ["go_to", { page: "home", next: "/x" }], ["submit_form", {}], ["__proto__", {}], ["constructor", {}],
    ["add_word", { text: "  " }], ["add_word", { text: "a".repeat(MAX_WORD_LENGTH + 1) }], ["open_help", null], ["scroll", { direction: 900 }]]) assert.equal(parseAction(name, args), null, name);
});
test("each action is carried out, and none of them can send a form or empty the board", () => {
  for (const name of actionNames) assert.ok(provider.includes(`case "${name}"`), name);
  const act = provider.slice(provider.indexOf("const act = useCallback"), provider.indexOf("return <Context.Provider"));
  assert.doesNotMatch(act, /submit|postJson|accept\(|withdraw|keepWords\(\[\]\)/);
});
test("the server proposes from the same list", { skip: !existsSync(new URL("../../nexo-backend/landing/muse.py", import.meta.url)) }, () => {
  const source = read("../../nexo-backend/landing/muse.py");
  const list = source.slice(source.indexOf("ACTIONS = {"), source.indexOf("CRISIS_ACTIONS"));
  assert.deepEqual([...list.matchAll(/^ {4}"([a-z_]+)":/gm)].map(match => match[1]).sort(), [...actionNames].sort());
});
test("pages map to real routes", () => {
  for (const [name, path] of Object.entries(pagePath)) {
    assert.ok(existsSync(new URL(`../app${path === "/" ? "" : path}/page.tsx`, import.meta.url)), path);
    assert.equal(pageName(path), name);
  }
});
test("the microphone waits for an informed click, and only counts leave the page", () => {
  assert.match(voice, /Ta voix et ce que tu dis passent par notre serveur, puis par Meta/);
  assert.match(voice, /go through our server, then Meta/);
  assert.ok(voice.indexOf("{t.notice}") > 0);
  assert.equal((voice.match(/new RealtimeVoiceSession/g) ?? []).length, 1);
  assert.doesNotMatch(voice, /useEffect\([^\n]*start\(\)/);
  assert.match(voice, /look\(\{ page: pageName\(pathname\), step: stage, words: words\.length, locale \}\)/);
  assert.match(provider, /config\.agent_enabled && <NexoVoice \/>/);
  assert.match(read("../components/policy.tsx"), /"voix-nexo"\]/);
});

test("in the Demo step the voice is a tab like the others, and the call survives a change of activity", () => {
  const demo = read("../components/demo-activities.tsx");
  assert.match(demo, /activities\.map\(\(item, index\) => <button key=\{item\} ref=\{node => \{ tabs/);
  assert.match(demo, /activity === "voice" && voiceStage \? <div ref=\{voiceStage\}/);
  assert.match(voice, /createPortal\(<section className="nexo-voice" data-view="stage"/);
  assert.match(voice, /setView\(active \? "dock" : "closed"\)/);
  assert.match(provider, /if \(stage === "demo"\) showStage\("demo", "voice"\)/);
});
