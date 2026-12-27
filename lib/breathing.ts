export const BREATHING_DURATION_MS = 60_000;
export const INHALE_MS = 4_000;
export const EXHALE_MS = 6_000;
const CYCLE_MS = INHALE_MS + EXHALE_MS;

export type BreathingStatus = "idle" | "settling" | "running" | "stopped" | "complete";
export type BreathingPhase = "inhale" | "exhale";
export type BreathingState = {
  status: BreathingStatus;
  phase: BreathingPhase;
  remainingSeconds: number;
  phaseSeconds: number;
};

/** A single monotonic clock supplies the text, countdown, and organic guide. No holds. */
export function breathingFrame(elapsedMs: number, durationMs = BREATHING_DURATION_MS) {
  const elapsed = Math.min(durationMs, Math.max(0, elapsedMs));
  const cycle = elapsed % CYCLE_MS;
  const phase: BreathingPhase = cycle < INHALE_MS ? "inhale" : "exhale";
  const progress = phase === "inhale" ? cycle / INHALE_MS : (cycle - INHALE_MS) / EXHALE_MS;
  const eased = (1 - Math.cos(Math.PI * progress)) / 2;
  return {
    phase,
    remainingSeconds: Math.ceil((durationMs - elapsed) / 1000),
    phaseSeconds: Math.ceil(((phase === "inhale" ? INHALE_MS : CYCLE_MS) - cycle) / 1000),
    expansion: elapsed === durationMs ? 0 : phase === "inhale" ? eased : 1 - eased,
    complete: elapsed === durationMs,
  };
}

/** Before the first breath: lungs half full, then one long way out that lands exactly on the first inhale. */
export function settlingExpansion(untilStartMs: number) {
  const out = Math.min(1, Math.max(0, untilStartMs / 4200));
  return 0.5 * (1 - Math.cos(Math.PI * out)) / 2;
}

export const initialBreathingState: BreathingState = {
  status: "idle", phase: "inhale", remainingSeconds: 60, phaseSeconds: 4,
};

export function formatBreathingTime(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

type Frame = ReturnType<typeof breathingFrame>;
type Clock = { now: () => number; request: (callback: () => void) => number; cancel: (id: number) => void };
const browserClock: Clock = {
  now: () => performance.now(),
  request: callback => requestAnimationFrame(callback),
  cancel: id => cancelAnimationFrame(id),
};

export class BreathingSession {
  private state = initialBreathingState;
  private startedAt = 0;
  private durationMs = BREATHING_DURATION_MS;
  private frameId: number | null = null;
  private generation = 0;
  private disposed = false;
  private readonly onState: (state: BreathingState) => void;
  private readonly onFrame: (frame: Frame) => void;
  private readonly clock: Clock;

  constructor(onState: (state: BreathingState) => void, onFrame: (frame: Frame) => void, clock: Clock = browserClock) {
    this.onState = onState; this.onFrame = onFrame; this.clock = clock;
  }

  start({ durationMs = BREATHING_DURATION_MS, settleMs = 0 } = {}) {
    if (this.disposed || this.active) return;
    this.cancel();
    this.durationMs = durationMs;
    this.startedAt = this.clock.now() + settleMs;
    this.state = { ...initialBreathingState, status: settleMs > 0 ? "settling" : "running", remainingSeconds: durationMs / 1000 };
    this.onState(this.state);
    this.onFrame(this.frame());
    this.schedule(this.generation);
  }

  stop() {
    if (this.disposed || !this.active) return;
    const frame = this.frame();
    this.cancel();
    this.onFrame(frame);
    this.state = { status: frame.complete ? "complete" : "stopped", phase: frame.phase, remainingSeconds: frame.remainingSeconds, phaseSeconds: frame.phaseSeconds };
    this.onState(this.state);
  }

  dispose() {
    this.cancel();
    this.disposed = true;
  }

  private get active() { return this.state.status === "running" || this.state.status === "settling"; }

  private frame(): Frame {
    const elapsed = this.clock.now() - this.startedAt;
    const frame = breathingFrame(elapsed, this.durationMs);
    return elapsed < 0 ? { ...frame, expansion: settlingExpansion(-elapsed) } : frame;
  }

  private cancel() {
    this.generation++;
    if (this.frameId !== null) this.clock.cancel(this.frameId);
    this.frameId = null;
  }

  private schedule(generation: number) {
    this.frameId = this.clock.request(() => {
      if (this.disposed || generation !== this.generation || !this.active) return;
      this.frameId = null;
      const frame = this.frame();
      this.onFrame(frame);
      const settling = this.clock.now() < this.startedAt;
      const next: BreathingState = { status: settling ? "settling" : frame.complete ? "complete" : "running", phase: frame.phase, remainingSeconds: frame.remainingSeconds, phaseSeconds: frame.phaseSeconds };
      if (next.status !== this.state.status || next.phase !== this.state.phase || next.remainingSeconds !== this.state.remainingSeconds || next.phaseSeconds !== this.state.phaseSeconds) {
        this.state = next;
        this.onState(next);
      }
      if (!frame.complete) this.schedule(generation);
    });
  }
}

/** Scope listeners with the session: hidden tabs never auto-resume. */
export function bindBreathingLifecycle(session: BreathingSession, visibility: Pick<Document, "visibilityState" | "addEventListener" | "removeEventListener">, page: Pick<Window, "addEventListener" | "removeEventListener">) {
  const stopHidden = () => { if (visibility.visibilityState === "hidden") session.stop(); };
  const stopPage = () => session.stop();
  visibility.addEventListener("visibilitychange", stopHidden);
  page.addEventListener("pagehide", stopPage);
  return () => {
    visibility.removeEventListener("visibilitychange", stopHidden);
    page.removeEventListener("pagehide", stopPage);
    session.dispose();
  };
}
