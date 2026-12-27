import assert from "node:assert/strict";
import test from "node:test";
import { BANDS, dotCount, drawSphere, readBands, sphereDots, sphereRoom, turnAxes } from "../lib/dot-sphere.ts";

const frame = { level: 0, bands: new Float32Array(BANDS), speaking: 0, scatter: 0, awake: 1, time: 0, axes: [1, 0, 0, 0, 1, 0, 0, 0, 1] };
function paint(patch = {}, count = 620, side = 500) {
  const dots = [], ctx = { clearRect() {}, beginPath() {}, fill() { dots.at(-1).color = this.fillStyle; }, arc: (x, y, size) => dots.push({ x, y, size }) };
  drawSphere(ctx, side, sphereDots(count), { ...frame, ...patch });
  return dots;
}
const total = dots => dots.reduce((sum, dot) => sum + dot.size, 0);

test("the globe is made of dots of clearly different sizes, evenly spread", () => {
  const dots = sphereDots(620);
  for (const { x, y, z } of dots) assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
  const sizes = dots.map(dot => dot.size).sort((a, b) => a - b);
  assert.ok(sizes.at(-1) / sizes[0] > 6);
  assert.ok(sizes[310] < 0.8 && sizes.filter(size => size > 1.5).length > 40);
  for (const axis of ["x", "y", "z"]) assert.ok(Math.abs(dots.reduce((sum, dot) => sum + dot[axis], 0) / 620) < 0.01);
  assert.ok(dotCount(60) < dotCount(150) && dotCount(150) < dotCount(500));
});
test("sound swells the dots, speaking changes their colour, muting shrinks them, and nothing leaves the canvas", () => {
  const quiet = paint(), loud = paint({ level: 1, bands: new Float32Array(BANDS).fill(1) });
  assert.ok(total(loud) > total(quiet) * 1.35);
  assert.ok(total(paint({ awake: 0 })) < total(quiet) * 0.75);
  assert.notDeepEqual(new Set(paint({ speaking: 1 }).map(dot => dot.color)), new Set(quiet.map(dot => dot.color)));
  for (const dot of loud) assert.ok(dot.x - dot.size > 0 && dot.x + dot.size < 500 && dot.y - dot.size > 0 && dot.y + dot.size < 500);
});
test("bands follow real frequencies and silence is flat", () => {
  const into = new Float32Array(BANDS), decibels = new Float32Array(128).fill(-Infinity);
  assert.ok(readBands(decibels, 48000, into).every(value => value === 0));
  decibels[Math.round(3000 / 187.5)] = -30;
  readBands(decibels, 48000, into);
  assert.ok(into[10] > 0.8 && into[0] === 0);
});
test("turning by hand keeps the globe round", () => {
  const axes = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  for (let i = 0; i < 400; i++) turnAxes(axes, 0.13, -0.07);
  for (let row = 0; row < 3; row++) assert.ok(Math.abs(Math.hypot(...axes.slice(row * 3, row * 3 + 3)) - 1) < 1e-6);
});
test("scattered or loud, no dot ever reaches the edge of what is drawn, at any size", () => {
  for (const side of [52, 76, 200, 620]) for (const scatter of [0, 0.34, 0.6, 1]) for (const level of [0, 1]) for (let time = 0; time < 12; time += 1.7) {
    const room = side * sphereRoom(side);
    for (const dot of paint({ scatter, level, time, bands: new Float32Array(BANDS).fill(level) }, dotCount(side), side)) {
      for (const at of [dot.x, dot.y]) assert.ok(at - dot.size > -room && at + dot.size < side + room, `${side}px, scatter ${scatter}, level ${level}: ${Math.round(at)}`);
    }
  }
});
