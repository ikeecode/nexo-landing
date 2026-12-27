import assert from "node:assert/strict";
import test from "node:test";
import { FABRICS, fitText, layoutQuilt, quiltColumns, wordSpan, wrapText } from "../lib/quilt.ts";

const words = ["je vais bien", "un peu fatigué, mais là", "a".repeat(300), "oui", "ça ira mieux demain", "calme"].map((text, index) => ({ id: index + 1, text, createdAt: 0 }));
const measure = { font: "", measureText(text) { return { width: [...text].length * parseFloat(this.font.match(/([\d.]+)px/)?.[1] ?? 10) * 0.55 }; } };
const luminance = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test("the quilt shows every word once and leaves no hole and no overlap", () => {
  for (const columns of [1, 3, quiltColumns(words), 8]) {
    const quilt = layoutQuilt(words, columns);
    assert.deepEqual(quilt.cells.filter(cell => cell.word).map(cell => cell.word.id), words.map(word => word.id));
    const spots = quilt.cells.flatMap(cell => Array.from({ length: cell.width * cell.height }, (_, i) => `${cell.column + i % cell.width}:${cell.row + Math.floor(i / cell.width)}`));
    assert.equal(new Set(spots).size, spots.length);
    assert.equal(spots.length, quilt.columns * quilt.rows);
  }
});
test("words written one after the other never share a fabric, a motif or a colour, even reshuffled", () => {
  const many = Array.from({ length: 40 }, (_, id) => ({ id: id + 1, text: "mot", createdAt: 0 }));
  for (const salt of [0, 4, 8, 12]) {
    const fabrics = layoutQuilt(many, 5, salt).cells.filter(cell => cell.word).map(cell => FABRICS[cell.fabric]);
    for (let i = 1; i < fabrics.length; i++) {
      assert.notEqual(fabrics[i].base, fabrics[i - 1].base);
      assert.notEqual(fabrics[i].motif, fabrics[i - 1].motif, `${salt}:${i}`);
    }
    assert.equal(new Set(fabrics).size, FABRICS.length);
  }
  assert.notDeepEqual(layoutQuilt(many, 5, 0).cells.map(c => c.fabric), layoutQuilt(many, 5, 4).cells.map(c => c.fabric));
});
test("every fabric keeps its words readable", () => {
  for (const { base, ink } of FABRICS) {
    const [a, b] = [luminance(base), luminance(ink)].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${ink} on ${base}: ${((a + 0.05) / (b + 0.05)).toFixed(2)}`);
  }
});
test("long texts get more cloth and always fit whole", () => {
  assert.deepEqual(wordSpan("oui"), { width: 1, height: 1 });
  assert.deepEqual(wordSpan("anticonstitutionnellement"), { width: 2, height: 1 });
  assert.deepEqual(wordSpan("a".repeat(300)), { width: 2, height: 2 });
  for (const { text } of words) {
    const span = wordSpan(text);
    const { size, lines } = fitText(measure, text, span.width * 400 - 104, span.height * 400 - 144, 400, "x");
    assert.equal(lines.join("").replaceAll(" ", ""), text.replaceAll(" ", ""));
    assert.ok(lines.length * size * 1.14 <= span.height * 400 - 144, text.slice(0, 20));
  }
  measure.font = "10px x";
  assert.deepEqual(wrapText(measure, "  un   deux ", 200), ["un deux"]);
});
