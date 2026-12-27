// What Nexo's voice may do on the site. The server proposes from the same closed list (nexo-backend/landing/muse.py);
// this side checks again, so an unexpected message can never become an action.
import { z } from "zod";

export type ActionReason = "done" | "unavailable" | "refused" | "empty";
export const pagePath = { home: "/", discover: "/decouvrir", experience: "/experience", privacy: "/confidentialite", terms: "/conditions" } as const;

const nothing = z.strictObject({});
const schemas = {
  go_to: z.strictObject({ page: z.enum(["home", "discover", "experience", "privacy", "terms"]) }),
  show_step: z.strictObject({ step: z.enum(["mood", "video", "demo", "waitlist"]) }),
  open_activity: z.strictObject({ activity: z.enum(["breathing", "relaxation", "chat"]) }),
  start_activity: z.strictObject({ activity: z.enum(["breathing", "relaxation"]) }),
  stop_activity: nothing,
  add_word: z.strictObject({ text: z.string().trim().min(1).max(300) }),
  remove_last_word: nothing,
  shuffle_board: nothing,
  show_board: nothing,
  download_board: nothing,
  play_video: nothing,
  pause_video: nothing,
  set_language: z.strictObject({ language: z.enum(["fr", "en"]) }),
  scroll: z.strictObject({ direction: z.enum(["down", "up", "top", "bottom"]) }),
  open_help: nothing,
  end_conversation: nothing,
};
type Schemas = typeof schemas;
export type NexoAction = { [Name in keyof Schemas]: { name: Name; args: z.infer<Schemas[Name]> } }[keyof Schemas];
export const actionNames = Object.keys(schemas) as (keyof Schemas)[];

export function parseAction(name: string, args: unknown): NexoAction | null {
  if (!Object.hasOwn(schemas, name)) return null;
  const parsed = schemas[name as keyof Schemas].safeParse(args);
  return parsed.success ? { name, args: parsed.data } as NexoAction : null;
}

export function pageName(pathname: string): keyof typeof pagePath {
  return (Object.keys(pagePath) as (keyof typeof pagePath)[]).find(name => pagePath[name] === pathname) ?? "home";
}

/** The activity's own button: Nexo presses what the user would press. */
export function activityToggle(activity: "breathing" | "relaxation", intent: "start" | "stop") {
  const states = intent === "stop" ? ["stop"] : ["start", "restart"];
  return document.querySelector<HTMLButtonElement>(states.map(state => `[data-${activity}-toggle][data-action="${state}"]:not(:disabled)`).join(", "));
}

export async function waitFor<T>(find: () => T | null, milliseconds = 4000): Promise<T | null> {
  const deadline = performance.now() + milliseconds;
  for (;;) {
    const found = find();
    if (found || performance.now() > deadline) return found;
    await new Promise(resolve => setTimeout(resolve, 80));
  }
}

export function scrollPage(direction: "down" | "up" | "top" | "bottom"): boolean {
  const room = document.documentElement.scrollHeight - innerHeight;
  if (room < 8) return false;
  const top = direction === "top" ? 0 : direction === "bottom" ? room : scrollY + innerHeight * (direction === "down" ? 0.85 : -0.85);
  scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return true;
}
