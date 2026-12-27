# La page d'accueil

Le défilement est du temps, pas une descente : une scène fixe (`.film-stage`) et une seule timeline GSAP, `lib/film.ts`, pilotée par ScrollTrigger. Une unité de timeline = un « temps » ; `SCREENS_PER_BEAT` règle la longueur du défilement.

L'histoire se joue avec les peluches, en stop-motion : `pose` remplace une photo par une autre, `play` enchaîne une planche, `squash` écrase puis relâche.

| Temps | Scène | Images |
| --- | --- | --- |
| 0–3 | Ils se prennent la main et sautent | `jump-1…8` |
| 3–7,5 | Ciel tombe dans le ciel, atterrit, respire | `fall-1…8`, poses |
| 7,5–12,5 | Les ordres s'empilent sur Noir, il s'en débarrasse | poses |
| 12,5–18 | On entre dans le noir de Noir ; il rejoint Ciel la nuit | poses |
| 18–22 | Où vont les mots | poses |
| 22–25 | Le câlin | `hug-1…8` |

Les planches `jump`, `fall` et `hug` ont été générées (GPT Image, via ElevenLabs) à partir des poses d'origine. Fichiers sources : `nexo-media/companions/motion/v1`.

La barre de défilement en pointillés est `components/dot-scrollbar.tsx`, commune à toutes les pages.

Règles à garder :

- La phrase d'ouverture est modifiable. Les mots s'effacent en s'envolant ; rien n'est envoyé ni gardé.
- `detectCrisis` passe avant toute disparition : la page revient aux mots et ouvre l'aide.
- Sans JavaScript ou avec « réduire les animations », les mêmes scènes se lisent l'une sous l'autre (`data-live` absent).
- N'animer que des transformations et l'opacité (seule exception : le flou des six lettres qui s'évaporent).
