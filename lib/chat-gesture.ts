/** What Nexo can offer besides words. Decided here, from the last message, in the browser: an offer, never a diagnosis. */
export type ChatGesture = "breathing" | "relaxation";

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘ʼ]/g, "'");
const breathing = /\b(stress|angoiss|anxi|paniqu|panic|oppress|respir|breath|enerv|colere|angry|tendu|tense|nerveu|nervous|overwhelm|deborde|submerg|boule au ventre|trop vite)/;
const relaxation = /\b(fatigu|epuis|creve|lourd|heavy|tired|exhaust|dorm|sommeil|sleep|insomni|decroch|switch off|repos|rest\b|calme|calm\b|detend|relax)/;

export function chatGesture(message: string): ChatGesture | null {
  const text = normalize(message);
  return breathing.test(text) ? "breathing" : relaxation.test(text) ? "relaxation" : null;
}
