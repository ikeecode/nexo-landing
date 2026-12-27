import assert from "node:assert/strict";
import test from "node:test";
import { askQuestion } from "../lib/questions.ts";

test("the opening follows the hour, starting with the same question everywhere", () => {
  for (let hour = 0; hour < 24; hour++) assert.equal(askQuestion(0, 0, hour).fr, "Comment tu te sens ?");
  assert.equal(askQuestion(1, 0, 8).fr, "Bien dormi ?");
  assert.equal(askQuestion(1, 0, 20).fr, "Et ta journée, alors ?");
  assert.equal(askQuestion(1, 0, 3).fr, "Tu ne dors pas encore ?");
});
test("after a text the question changes and does not come back before the others", () => {
  const asked = Array.from({ length: 8 }, (_, turn) => askQuestion(turn, 1, 12).fr);
  assert.equal(new Set(asked).size, 8);
  assert.ok(!asked.includes("Comment tu te sens ?"));
  for (let turn = 0; turn < 8; turn++) for (const text of Object.values(askQuestion(turn, 1, 12))) assert.ok(text.length <= 26, text);
});
