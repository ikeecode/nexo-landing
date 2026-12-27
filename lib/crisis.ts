// Port of the app's detector (nexo/lib/safety/crisis_detector.dart). Keep both in step.
// Deliberately broad: a false positive only opens the help sheet, a false negative is worse.
// Runs in the browser. Nothing is sent, stored or counted.
function normalize(input: string) {
  return input.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘ʼ]/g, "'").replace(/\s+/g, " ");
}

const patterns = [
  /suicid/,
  /\b(me|m') ?(tuer|suicider|pendre|foutre en l'air|jeter (sous|d'un|du haut))/,
  /\b(en finir|mettre fin a (ma vie|mes jours|tout))/,
  /\b(envie|besoin|desir) de (mourir|disparaitre|plus exister|plus etre la)/,
  /\b(je )?(veux|voudrais|aimerais|prefere(rais)?) (juste )?(mourir|disparaitre|plus exister|plus etre la)/,
  /\b(plus|pas|aucune) (envie|raison) de vivre/,
  /\bmarre de (la vie|vivre)/,
  /\b(me|m') ?(faire du mal|blesser|couper|mutiler|scarifier)/,
  /\b(scarif|automutil|auto-mutil)/,
  /\bmieux sans moi\b/,
  /\b(prendre|avaler) tous (mes|les) (medicaments|cachets|comprimes)/,
  /\bkill(ing)? my ?self\b/,
  /\b(end(ing)?|take|taking) (it all|my (own )?life)\b/,
  /\bself[- ]?harm/,
  /\b(hurt|hurting|cut|cutting|harm|harming) my ?self\b/,
  /\b(want|wanna|wanted) (to )?die\b/,
  /\bwish (i was|i were|to be) dead\b/,
  /\bbetter off (dead|without me)\b/,
  /\b(don'?t|do not|no longer) want to (live|be alive|exist)\b/,
  /\bno (reason|point) (to|in) (live|living)\b/,
  /\b(want|wanna) to disappear\b/,
  /\boverdose\b/,
];

export function detectCrisis(input: string) {
  const text = normalize(input);
  return patterns.some(pattern => pattern.test(text));
}
