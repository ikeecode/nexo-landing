// The board is a quilt: one scrap of cloth per word. The same functions draw the page and the PNG,
// so what is downloaded is what was on screen. Words stay in memory; nothing here touches the network.
export type Word = { id: number; text: string; createdAt: number };
export type Motif = "stripes" | "dots" | "crosses" | "checks" | "waves" | "sprigs" | "zigzag";
export type Fabric = { base: string; thread: string; ink: string; motif: Motif };
export type Cell = { word: Word | null; column: number; row: number; width: number; height: number; fabric: number };
export type Quilt = { columns: number; rows: number; cells: Cell[] };

export const MAX_WORDS = 80;
export const MAX_WORD_LENGTH = 300;

// Colours of the film's blanket. Neighbours in this list never share a motif or a base colour.
export const FABRICS: readonly Fabric[] = [
  { base: "#1c3a4d", thread: "#7fa3b5", ink: "#fbf9f5", motif: "crosses" },
  { base: "#e2ad55", thread: "#fbf0d8", ink: "#1c2f3d", motif: "dots" },
  { base: "#a9d3e2", thread: "#f4fafb", ink: "#1c3a4d", motif: "waves" },
  { base: "#a94a30", thread: "#cf7d62", ink: "#fbf9f5", motif: "checks" },
  { base: "#c3cfae", thread: "#8a9c6f", ink: "#21362c", motif: "sprigs" },
  { base: "#f3ecdf", thread: "#5b86a6", ink: "#1c3a4d", motif: "stripes" },
  { base: "#e0b9b0", thread: "#f7e6e1", ink: "#432730", motif: "zigzag" },
  { base: "#33627f", thread: "#6d9ab5", ink: "#fbf9f5", motif: "dots" },
  { base: "#f0dcae", thread: "#cf9a45", ink: "#3d2c12", motif: "sprigs" },
  { base: "#45604f", thread: "#7d9a86", ink: "#fbf9f5", motif: "stripes" },
  { base: "#cfe6ee", thread: "#8dbfd3", ink: "#1c3a4d", motif: "checks" },
  { base: "#d98f6c", thread: "#f2cbb5", ink: "#2b1a14", motif: "crosses" },
  { base: "#5a3a4a", thread: "#94707f", ink: "#fbf9f5", motif: "waves" },
];
const PLAIN: readonly Fabric[] = [
  { base: "#ede5d6", thread: "#ddd1bc", ink: "#1c3a4d", motif: "stripes" },
  { base: "#e9e2d3", thread: "#d8cdb8", ink: "#1c3a4d", motif: "dots" },
  { base: "#efe9dd", thread: "#dfd5c3", ink: "#1c3a4d", motif: "waves" },
];

export function wordSpan(text: string): { width: number; height: number } {
  if (text.length <= 22 && !text.split(/\s+/).some(part => part.length > 12)) return { width: 1, height: 1 };
  return text.length <= 80 ? { width: 2, height: 1 } : { width: 2, height: 2 };
}

/** Columns that keep the finished quilt slightly wider than tall. */
export function quiltColumns(words: readonly Word[]): number {
  const area = words.reduce((sum, word) => { const span = wordSpan(word.text); return sum + span.width * span.height; }, 0);
  return Math.max(3, Math.min(8, Math.ceil(Math.sqrt(area * 1.4))));
}

/** Dense placement without holes: whatever stays empty becomes a plain scrap. */
export function layoutQuilt(words: readonly Word[], columns: number, salt = 0, minRows = 2): Quilt {
  const taken = new Set<string>();
  const cells: Cell[] = [];
  let rows = minRows;
  for (const word of words) {
    const span = wordSpan(word.text);
    const width = Math.min(span.width, columns);
    for (let row = 0, placed = false; !placed; row++) {
      for (let column = 0; column + width <= columns && !placed; column++) {
        const spots: string[] = [];
        for (let y = 0; y < span.height; y++) for (let x = 0; x < width; x++) spots.push(`${column + x}:${row + y}`);
        if (spots.some(spot => taken.has(spot))) continue;
        spots.forEach(spot => taken.add(spot));
        rows = Math.max(rows, row + span.height);
        cells.push({ word, column, row, width, height: span.height, fabric: (word.id * 5 + salt) % FABRICS.length });
        placed = true;
      }
    }
  }
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    if (!taken.has(`${column}:${row}`)) cells.push({ word: null, column, row, width: 1, height: 1, fabric: (column + row * 2) % PLAIN.length });
  }
  return { columns, rows, cells };
}

function random(seed: number) {
  let state = (seed * 2654435761 + 1013904223) >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

function drawMotif(ctx: CanvasRenderingContext2D, motif: Motif, width: number, height: number, unit: number) {
  const step = unit / 6;
  ctx.lineWidth = unit * 0.016;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (motif === "checks") {
    ctx.globalAlpha = 0.34;
    for (let x = 0; x < width; x += step) ctx.fillRect(x, 0, step / 2, height);
    for (let y = 0; y < height; y += step) ctx.fillRect(0, y, width, step / 2);
    return;
  }
  if (motif === "stripes") {
    for (let x = step / 3; x < width; x += step * 0.75) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    ctx.stroke();
    return;
  }
  if (motif === "waves" || motif === "zigzag") {
    const half = step / 2;
    for (let y = half; y < height + step; y += step * 0.8) {
      ctx.moveTo(-half, y);
      for (let x = -half, up = true; x < width + step; x += half, up = !up) {
        const lift = up ? -half * 0.7 : half * 0.7;
        if (motif === "waves") ctx.quadraticCurveTo(x + half / 2, y + lift, x + half, y);
        else ctx.lineTo(x + half, y + (up ? lift : 0));
      }
    }
    ctx.stroke();
    return;
  }
  for (let row = 0, y = step / 2; y < height + step; y += step, row++) {
    for (let x = row % 2 ? step : step / 2; x < width + step; x += step) {
      if (motif === "dots") { ctx.moveTo(x + unit * 0.02, y); ctx.arc(x, y, unit * 0.02, 0, Math.PI * 2); }
      else if (motif === "crosses") {
        const arm = unit * 0.026;
        ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y); ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm);
      } else {
        const leaf = unit * 0.04;
        ctx.moveTo(x, y + leaf); ctx.lineTo(x, y - leaf);
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x + leaf, y - leaf * 0.2, x + leaf, y - leaf);
        ctx.moveTo(x, y + leaf * 0.4); ctx.quadraticCurveTo(x - leaf, y + leaf * 0.2, x - leaf, y - leaf * 0.6);
      }
    }
  }
  if (motif === "dots") ctx.fill(); else ctx.stroke();
}

type Measure = Pick<CanvasRenderingContext2D, "font" | "measureText">;
export function wrapText(ctx: Pick<Measure, "measureText">, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const part of text.trim().split(/\s+/)) {
    let word = part;
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= width) { line = next; continue; }
    if (line) lines.push(line);
    while (ctx.measureText(word).width > width && [...word].length > 1) {
      const letters = [...word];
      let count = letters.length - 1;
      while (count > 1 && ctx.measureText(letters.slice(0, count).join("")).width > width) count--;
      lines.push(letters.slice(0, count).join(""));
      word = letters.slice(count).join("");
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}
export function fitText(ctx: Measure, text: string, width: number, height: number, unit: number, family: string) {
  let size = unit * 0.24;
  for (;;) {
    ctx.font = `500 ${size}px ${family}`;
    const lines = wrapText(ctx, text, width);
    const whole = text.trim().split(/\s+/).every(word => ctx.measureText(word).width <= width);
    if ((whole && lines.length * size * 1.14 <= height) || size <= unit * 0.06) return { size, lines };
    size *= 0.94;
  }
}

/** Draws one scrap in a width × height box whose origin is the current transform. */
export function drawScrap(ctx: CanvasRenderingContext2D, cell: Cell, width: number, height: number, unit: number, family: string, stamp: string) {
  const fabric = (cell.word ? FABRICS : PLAIN)[cell.fabric];
  const next = random((cell.word?.id ?? cell.column * 31 + cell.row * 17) + 7);
  const edge = unit * 0.012;
  const points: [number, number][] = [];
  const steps = 7;
  const jitter = () => edge * (0.2 + next() * 1.1);
  for (let i = 0; i < steps * cell.width; i++) points.push([(i / (steps * cell.width)) * width, jitter()]);
  for (let i = 0; i < steps * cell.height; i++) points.push([width - jitter(), (i / (steps * cell.height)) * height]);
  for (let i = steps * cell.width; i > 0; i--) points.push([(i / (steps * cell.width)) * width, height - jitter()]);
  for (let i = steps * cell.height; i > 0; i--) points.push([jitter(), (i / (steps * cell.height)) * height]);
  ctx.save();
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fabric.base;
  ctx.fill();
  ctx.clip();
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = ctx.strokeStyle = fabric.thread;
  drawMotif(ctx, fabric.motif, width, height, unit);
  ctx.restore();
  // Weave: a fine grid of threads, then the light falling from the left as in the film.
  ctx.lineWidth = Math.max(0.5, unit * 0.003);
  for (const [color, offset] of [["rgba(255,255,255,.10)", 0], ["rgba(20,20,30,.07)", unit * 0.009]] as const) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let x = offset; x < width; x += unit * 0.018) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = offset; y < height; y += unit * 0.018) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
  }
  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, "rgba(255,255,255,.12)");
  light.addColorStop(1, "rgba(20,20,30,.12)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  const inset = unit * 0.055;
  ctx.setLineDash([unit * 0.045, unit * 0.036]);
  ctx.lineCap = "round";
  ctx.lineWidth = unit * 0.012;
  ctx.strokeStyle = cell.word ? fabric.ink : fabric.thread;
  ctx.globalAlpha = cell.word ? 0.55 : 1;
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  if (cell.word) {
    const pad = unit * 0.13;
    const foot = unit * 0.1;
    const { size, lines } = fitText(ctx, cell.word.text, width - pad * 2, height - pad * 2 - foot, unit, family);
    const top = pad + (height - pad * 2 - foot - lines.length * size * 1.14) / 2;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.lineJoin = "round";
    // The cloth colour under the letters keeps every motif readable.
    ctx.strokeStyle = fabric.base;
    ctx.fillStyle = fabric.ink;
    const write = (line: string, x: number, y: number, halo: number) => { ctx.lineWidth = halo; ctx.strokeText(line, x, y); ctx.fillText(line, x, y); };
    lines.forEach((line, index) => write(line, pad, top + (index + 0.5) * size * 1.14, size * 0.42));
    ctx.font = `400 ${unit * 0.062}px ${family}`;
    write(stamp, pad, height - unit * 0.125, unit * 0.05);
  }
  ctx.restore();
}

export function stampText(createdAt: number, locale: "fr" | "en") {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(createdAt);
}

export async function quiltPng(words: readonly Word[], salt: number, locale: "fr" | "en"): Promise<Blob> {
  const family = getComputedStyle(document.body).fontFamily;
  await document.fonts.load(`500 40px ${family}`).catch(() => {});
  const quilt = layoutQuilt(words, quiltColumns(words), salt);
  // Phones refuse very large canvases: stay under 4096 px on the longest side.
  const unit = Math.min(400, Math.floor(3700 / Math.max(quilt.columns, quilt.rows)));
  const margin = Math.round(unit * 0.35);
  const canvas = document.createElement("canvas");
  canvas.width = quilt.columns * unit + margin * 2;
  canvas.height = quilt.rows * unit + margin * 2 + Math.round(unit * 0.22);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#f4f1ec";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.shadowColor = "rgba(28,58,77,.28)";
  ctx.shadowBlur = unit * 0.16;
  ctx.shadowOffsetY = unit * 0.06;
  ctx.fillStyle = "#e4dccb";
  ctx.fillRect(margin, margin, quilt.columns * unit, quilt.rows * unit);
  ctx.restore();
  for (const cell of quilt.cells) {
    ctx.save();
    ctx.translate(margin + cell.column * unit, margin + cell.row * unit);
    drawScrap(ctx, cell, cell.width * unit, cell.height * unit, unit, family, cell.word ? stampText(cell.word.createdAt, locale) : "");
    ctx.restore();
  }
  ctx.fillStyle = "#1c3a4d";
  ctx.font = `600 ${unit * 0.15}px ${family}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("nexo.", margin, canvas.height - margin * 0.55);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG unavailable")), "image/png"));
}

export async function downloadQuilt(words: readonly Word[], salt: number, locale: "fr" | "en") {
  const url = URL.createObjectURL(await quiltPng(words, salt, locale));
  const link = document.createElement("a");
  const day = new Date();
  link.href = url;
  link.download = `nexo-${locale === "fr" ? "mes-mots" : "my-words"}-${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}.png`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
