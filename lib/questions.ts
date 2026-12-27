type Text = { fr: string; en: string };
/** Always the first one: the same on the server and in the browser. */
const FIRST: Text = { fr: "Comment tu te sens ?", en: "How do you feel?" };
const byHour = (hour: number): Text => hour >= 5 && hour < 11 ? { fr: "Bien dormi ?", en: "Did you sleep well?" }
  : hour >= 11 && hour < 18 ? { fr: "Ta journée se passe bien ?", en: "Is your day going well?" }
  : hour >= 18 && hour < 23 ? { fr: "Et ta journée, alors ?", en: "So, how was your day?" }
  : { fr: "Tu ne dors pas encore ?", en: "Still awake?" };
/** Once someone has written, Nexo does not ask the same thing again. Short enough for the narrowest phone. */
const NEXT: readonly Text[] = [
  { fr: "Tu veux en dire plus ?", en: "Want to say more?" },
  { fr: "À quoi tu penses ?", en: "What’s on your mind?" },
  { fr: "Et ton corps, ça va ?", en: "And your body, is it ok?" },
  { fr: "Un sourire, aujourd’hui ?", en: "Any smile today?" },
  { fr: "Qu’est-ce qui te pèse ?", en: "What weighs on you?" },
  { fr: "De quoi tu as envie ?", en: "What do you feel like?" },
  { fr: "Tu penses à quelqu’un ?", en: "Thinking of someone?" },
  { fr: "Un mot pour demain ?", en: "A word for tomorrow?" },
];
/** `turn` counts the questions already shown, `written` the texts already left. */
export function askQuestion(turn: number, written: number, hour: number): Text {
  const pool = written ? NEXT : [FIRST, byHour(hour), NEXT[1]];
  return pool[turn % pool.length];
}
