// Nexo's guiding voice for eyes-closed activities: our own recordings, served by this site.
// Every sound of a session is scheduled on the audio clock up front, so a busy page can never make the voice late.
type Locale = "fr" | "en";
type Cue = readonly [offset: number, seconds: number];
type Guide = "breathing" | "relaxation";

/** Where each line sits in `public/audio/guide/<guide>-<locale>.mp3`. */
export const guideCues: Record<Guide, Record<Locale, Record<string, Cue>>> = {
  breathing: {
    fr: { "intro-1": [0.2, 1.7], "intro-2": [2.2, 4.03], "intro-3": [6.53, 3.12], "in-1": [9.95, 1.21], "in-2": [11.46, 2.24], "in-3": [14.0, 1.92], "in-4": [16.22, 1.52], "out-1": [18.04, 1.31], "out-2": [19.65, 2.4], "out-3": [22.35, 2.08], "out-4": [24.73, 3.35], "out-5": [28.38, 3.04], "out-6": [31.72, 2.64], "end": [34.66, 4.16] },
    en: { "intro-1": [0.2, 1.58], "intro-2": [2.08, 3.48], "intro-3": [5.86, 2.21], "in-1": [8.37, 1.44], "in-2": [10.11, 1.71], "in-3": [12.12, 2.49], "in-4": [14.91, 2.08], "out-1": [17.29, 1.31], "out-2": [18.9, 2.48], "out-3": [21.68, 1.96], "out-4": [23.94, 3.56], "out-5": [27.8, 2.96], "out-6": [31.06, 2.96], "end": [34.32, 4.04] },
  },
  relaxation: {
    fr: { "rest-1": [0.2, 3.12], "rest-2": [3.62, 2.61], "rest-3": [6.53, 3.32], "rest-4": [10.15, 2.29], "rest-5": [12.74, 4.17], "rest-6": [17.21, 3.68], "rest-7": [21.19, 3.27], "rest-8": [24.76, 4.51] },
    en: { "rest-1": [0.2, 3.16], "rest-2": [3.66, 3.08], "rest-3": [7.04, 3.28], "rest-4": [10.62, 1.88], "rest-5": [12.8, 4.15], "rest-6": [17.25, 3.28], "rest-7": [20.83, 3.04], "rest-8": [24.17, 4.76] },
  },
};

/** Time to settle in before the first breath, while the introduction plays. */
export const SETTLE_SECONDS = 13.5;
export const INHALE_SECONDS = 4;
export const CYCLE_SECONDS = 10;
const INHALES = ["in-1", "in-2", "in-1", "in-3", "in-4"];
const EXHALES = ["out-2", "out-3", "out-4", "out-1", "out-6", "out-2", "out-5"];

/** What the voice says and when, in seconds from the first breath. Every inhale and exhale is spoken. */
export function breathingScript(cycles: number): { at: number; cue: string }[] {
  const script = [{ at: -13, cue: "intro-1" }, { at: -9.2, cue: "intro-2" }, { at: -4.2, cue: "intro-3" }];
  for (let cycle = 0; cycle < cycles; cycle++) {
    script.push({ at: cycle * CYCLE_SECONDS, cue: INHALES[cycle % INHALES.length] });
    script.push({ at: cycle * CYCLE_SECONDS + INHALE_SECONDS, cue: EXHALES[cycle % EXHALES.length] });
  }
  return [...script, { at: cycles * CYCLE_SECONDS + 0.8, cue: "end" }];
}

export async function loadGuide(context: BaseAudioContext, guide: Guide, locale: Locale): Promise<AudioBuffer> {
  const response = await fetch(`/audio/guide/${guide}-${locale}.mp3`);
  if (!response.ok) throw new Error("Guide unavailable");
  return context.decodeAudioData(await response.arrayBuffer());
}

/** Relaxation: one line at the start of each phrase, as audio nodes the session owns and stops. */
export async function relaxationVoice(context: AudioContext, locale: Locale) {
  const buffer = await loadGuide(context, "relaxation", locale);
  return Object.values(guideCues.relaxation[locale]).map(([offset, seconds]) => ({ buffer, offset, seconds }));
}

function noise(context: BaseAudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
  const data = buffer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) { low = (low + (Math.random() * 2 - 1) * 0.06) / 1.02; data[i] = low * 2.2 + (Math.random() * 2 - 1) * 0.12; }
  // Meets its own beginning, so the loop never clicks.
  const seam = Math.round(context.sampleRate / 4);
  for (let i = 0; i < seam; i++) { const mix = i / seam, end = data.length - seam + i; data[end] = data[end] * (1 - mix) + data[i] * mix; }
  return buffer;
}

export class BreathingSound {
  private readonly context: AudioContext;
  private readonly master: GainNode;
  private voice: AudioBuffer | null = null;
  private closed = false;
  private tail: ReturnType<typeof setTimeout> | undefined;

  /** Call inside the click: browsers only let a gesture open the sound. */
  constructor(audible: boolean) {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = audible ? 1 : 0;
    this.master.connect(this.context.destination);
    void this.context.resume().catch(() => {});
  }

  /** False when the sound cannot play here: the picture still guides. */
  async prepare(locale: Locale): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ready = (async () => {
      await this.context.resume();
      this.voice = await loadGuide(this.context, "breathing", locale);
      return this.context.state === "running";
    })().catch(() => false);
    const late = new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 5000); });
    const result = await Promise.race([ready, late]);
    clearTimeout(timer);
    return result && !this.closed;
  }

  /** Schedules the whole session. `settle` is the number of seconds before the first breath. */
  play(locale: Locale, cycles: number, settle: number) {
    if (this.closed || !this.voice) return;
    const { context, master, voice } = this;
    const first = context.currentTime + settle;
    for (const { at, cue } of breathingScript(cycles)) {
      const [offset, seconds] = guideCues.breathing[locale][cue];
      if (first + at < context.currentTime) continue;
      const line = context.createBufferSource();
      line.buffer = voice;
      line.connect(master);
      line.start(first + at, offset, seconds);
    }
    // Air: rises and opens on the way in, falls and closes on the way out. Audible between the words.
    const air = context.createBufferSource(), filter = context.createBiquadFilter(), breath = context.createGain();
    air.buffer = noise(context); air.loop = true;
    filter.type = "bandpass"; filter.Q.value = 0.7; filter.frequency.value = 320;
    breath.gain.value = 0;
    air.connect(filter); filter.connect(breath); breath.connect(master);
    // A low, warm chord underneath, barely there.
    const chord = context.createGain();
    chord.gain.value = 0;
    chord.connect(master);
    const end = first + cycles * CYCLE_SECONDS;
    for (const [frequency, level] of [[110, 0.5], [164.81, 0.28], [220, 0.14]]) {
      const tone = context.createOscillator(), part = context.createGain();
      tone.frequency.value = frequency; part.gain.value = level;
      tone.connect(part); part.connect(chord);
      tone.start(); tone.stop(end + 8);
    }
    chord.gain.setValueAtTime(0, context.currentTime);
    chord.gain.linearRampToValueAtTime(0.03, context.currentTime + 4);
    for (let cycle = 0; cycle < cycles; cycle++) {
      const inhale = first + cycle * CYCLE_SECONDS, exhale = inhale + INHALE_SECONDS, next = inhale + CYCLE_SECONDS;
      breath.gain.setValueAtTime(0.0001, inhale);
      breath.gain.linearRampToValueAtTime(0.3, inhale + 3);
      breath.gain.linearRampToValueAtTime(0.04, exhale);
      breath.gain.linearRampToValueAtTime(0.27, exhale + 1);
      breath.gain.linearRampToValueAtTime(0.0001, next - 0.3);
      filter.frequency.setValueAtTime(320, inhale);
      filter.frequency.exponentialRampToValueAtTime(1150, exhale);
      filter.frequency.exponentialRampToValueAtTime(260, next - 0.3);
      chord.gain.linearRampToValueAtTime(0.055, exhale);
      chord.gain.linearRampToValueAtTime(0.028, next);
    }
    chord.gain.linearRampToValueAtTime(0, end + 7);
    air.start(); air.stop(end + 1);
  }

  setAudible(audible: boolean) {
    if (!this.closed) this.master.gain.setTargetAtTime(audible ? 1 : 0, this.context.currentTime, 0.12);
  }

  /** Lets the last words finish. */
  finish() { this.tail ??= setTimeout(() => this.stop(), 8000); }

  stop() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.tail);
    this.master.gain.setTargetAtTime(0, this.context.currentTime, 0.06);
    setTimeout(() => void this.context.close().catch(() => {}), 350);
  }
}

/** Eyes closed, nobody touches the screen: without this a phone locks itself and ends the session. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null, released = false;
  void navigator.wakeLock?.request("screen").then(value => { if (released) void value.release(); else lock = value; }).catch(() => {});
  return () => { released = true; void lock?.release().catch(() => {}); };
}

/** One short pulse to breathe in, two to breathe out, on phones that can. */
export function pulse(phase: "inhale" | "exhale") { navigator.vibrate?.(phase === "inhale" ? 60 : [30, 110, 30]); }

/** The conversation steps aside: two voices at once would help no one, and the microphone goes off. */
export const HUSH = "nexo:hush";
export function hushNexo() { window.dispatchEvent(new Event(HUSH)); }
