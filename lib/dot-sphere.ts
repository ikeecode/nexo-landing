// Nexo's voice, seen: a globe made only of dots, each with its own size. No image, no library.
// Blue while Nexo listens, ochre while Nexo speaks; the sizes follow the real sound, frequency by frequency.
export type SphereFrame = {
  /** Loudness, 0–1. */ level: number;
  /** 0–1 per band, low to high. */ bands: Float32Array;
  /** 0 = listening, 1 = Nexo speaking. */ speaking: number;
  /** 0 = gathered globe, 1 = dots scattered. */ scatter: number;
  /** 0 = muted or asleep, 1 = awake. */ awake: number;
  /** Seconds. */ time: number;
  /** Row-major 3×3 rotation given by the hand. */ axes: readonly number[];
};
export const BANDS = 12;
type Rgb = readonly [number, number, number];
type Dot = { x: number; y: number; z: number; size: number; band: number; seed: number; listen: Rgb; speak: Rgb };

/** The page behind: far dots fade into it instead of turning transparent, so overlaps stay clean. */
const PAPER: Rgb = [244, 241, 236];
const LISTEN: readonly Rgb[] = [[28, 58, 77], [54, 114, 159], [54, 114, 159], [101, 203, 229], [28, 58, 77], [130, 190, 212]];
const SPEAK: readonly Rgb[] = [[28, 58, 77], [217, 155, 85], [226, 173, 85], [169, 74, 48], [101, 203, 229], [217, 143, 108]];

/** Evenly spread directions (Fibonacci), then unequal sizes: many crumbs, a few pebbles. */
export function sphereDots(count: number): Dot[] {
  const turn = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, index) => {
    const y = 1 - (2 * index + 1) / count;
    const ring = Math.sqrt(1 - y * y);
    const wave = Math.sin(index * 12.9898) * 43758.5453;
    const seed = wave - Math.floor(wave);
    return {
      x: Math.cos(index * turn) * ring, y, z: Math.sin(index * turn) * ring, seed,
      size: 0.3 + 2.1 * seed ** 3.2,
      band: Math.min(BANDS - 1, Math.floor(Math.abs(y) * BANDS)),
      listen: LISTEN[index % LISTEN.length], speak: SPEAK[index % SPEAK.length],
    };
  });
}

/** Fewer dots when small, so each one stays a dot. */
export const dotCount = (side: number) => side < 90 ? 90 : side < 220 ? 240 : 860;

/** Speech lives below 5 kHz: bands are spaced by ear, not by hertz. */
export function readBands(decibels: Float32Array, sampleRate: number, into: Float32Array) {
  const hertz = sampleRate / 2 / decibels.length;
  for (let band = 0; band < BANDS; band++) {
    const from = 110 * (5000 / 110) ** (band / BANDS), to = 110 * (5000 / 110) ** ((band + 1) / BANDS);
    const first = Math.min(decibels.length - 1, Math.floor(from / hertz));
    const last = Math.min(decibels.length - 1, Math.max(first, Math.ceil(to / hertz) - 1));
    let peak = -Infinity;
    for (let bin = first; bin <= last; bin++) peak = Math.max(peak, decibels[bin]);
    into[band] = Math.max(0, Math.min(1, (peak + 82) / 56));
  }
  return into;
}

/** Room drawn around the globe, as a share of its side: dots that fly away are never cut by an edge. */
export const sphereRoom = (side: number) => side < 90 ? 0.6 : 0.34;
/** Whole near the globe, gone into the air further out. */
function presence(push: number) { const away = Math.max(0, Math.min(1, (push - 1.3) / 0.6)); return 1 - away * away * (3 - 2 * away); }

/** The origin is the corner of the globe's square; paint may go `sphereRoom` beyond it. */
export function drawSphere(ctx: CanvasRenderingContext2D, side: number, dots: readonly Dot[], frame: SphereFrame) {
  const { level, bands, speaking, scatter, awake, time, axes } = frame;
  const small = side < 90;
  const center = side / 2;
  const radius = side * (small ? 0.35 : 0.32) * (0.9 + awake * 0.1 + level * 0.06);
  const unit = radius * 1.35 / Math.sqrt(dots.length);
  const spin = time * 0.22, cos = Math.cos(spin), sin = Math.sin(spin);
  const room = side * sphereRoom(side);
  ctx.clearRect(-room, -room, side + room * 2, side + room * 2);
  const placed = dots.map(dot => {
    const x = dot.x * cos + dot.z * sin, z = dot.z * cos - dot.x * sin;
    // Rings of swell leave the poles and meet at the equator.
    const swell = Math.sin(Math.acos(Math.abs(dot.y)) * 7 - time * 6);
    const push = 1 + level * 0.13 * swell + scatter * (0.12 + dot.seed * 0.46);
    const drift = scatter * (dot.seed - 0.5) * 1.5;
    const a = (x * Math.cos(drift) - z * Math.sin(drift)) * push, b = dot.y * push, c = (z * Math.cos(drift) + x * Math.sin(drift)) * push;
    const depth = axes[6] * a + axes[7] * b + axes[8] * c;
    const view = 1 / (1 - depth * 0.2);
    const near = Math.max(0, Math.min(1, (depth + 1) / 2));
    const breath = 1 + 0.16 * Math.sin(time * 1.5 + dot.seed * 6.283);
    // Crumbs swell far more than pebbles: loud speech fills the globe without hiding it.
    const heard = bands[dot.band] * (0.45 + dot.seed * 0.9) + level * Math.max(0, swell) * 0.7;
    return {
      dot, depth, near,
      x: center + (axes[0] * a + axes[1] * b + axes[2] * c) * radius * view,
      y: center + (axes[3] * a + axes[4] * b + axes[5] * c) * radius * view,
      size: presence(push) * unit * dot.size * breath * view * (0.45 + near * 0.55) * (0.55 + awake * 0.45) * (1 + heard * 0.95 / (0.5 + dot.size)),
    };
  }).sort((one, two) => one.depth - two.depth);
  for (const { dot, near, x, y, size } of placed) {
    if (size < 0.05) continue;
    const strength = (0.12 + near * near * 0.88) * (0.5 + awake * 0.5) * (1 - scatter * 0.25);
    const mix = (index: 0 | 1 | 2) => Math.round(PAPER[index] + (dot.listen[index] + (dot.speak[index] - dot.listen[index]) * speaking - PAPER[index]) * strength);
    ctx.fillStyle = `rgb(${mix(0)},${mix(1)},${mix(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.3, size), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Turns the globe in the screen's own frame, so it always follows the finger. */
export function turnAxes(axes: number[], across: number, down: number) {
  const ch = Math.cos(across), sh = Math.sin(across), cv = Math.cos(down), sv = Math.sin(down);
  for (let i = 0; i < 3; i++) {
    const x = axes[i], y = axes[i + 3], z = axes[i + 6], depth = z * ch - x * sh;
    axes[i] = x * ch + z * sh;
    axes[i + 3] = y * cv + depth * sv;
    axes[i + 6] = depth * cv - y * sv;
  }
}
