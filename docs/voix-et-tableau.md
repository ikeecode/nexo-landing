# Le tableau de mots et la voix de Nexo

## Le tableau
Chaque texte écrit dans `/experience` devient un morceau de tissu : 13 tissus, 7 motifs, jamais deux voisins d'écriture identiques.
- `lib/quilt.ts` place les morceaux sans trou et les dessine. La page et le PNG utilisent le même dessin.
- `components/word-board.tsx` affiche le tableau à côté du film, en grand, et le télécharge.
- Les mots vivent dans `LandingProvider`, en mémoire seulement (80 au plus). Ils survivent aux changements de page, pas au rechargement. Rien n'est envoyé.
- `detectCrisis` passe avant tout ajout, au clavier comme à la voix.

## La voix
Le bouton « Parler à Nexo » n'apparaît que si `GET /landing/config` renvoie `agent_enabled: true`.
- `lib/dot-sphere.ts` et `components/dot-sphere.tsx` : la sphère de points. Bleue quand Nexo écoute, ocre quand il parle ; la taille des points suit les fréquences du son. On la tourne au doigt, on la disperse au toucher.
- `components/nexo-voice.tsx` : plein écran pour parler, réduite dans le coin dès que Nexo agit.
- `lib/nexo-actions.ts` : la liste fermée des actions, revérifiée dans le navigateur. Le serveur propose la même liste (`nexo-backend/landing/muse.py`) ; un test compare les deux.
- Nexo n'envoie aucun formulaire, ne lit pas ce qui est tapé et ne vide jamais le tableau.

Côté serveur : `LANDING_VOICE_PROVIDER=meta` et `META_API_KEY` dans `nexo-backend/.env`. Muse Realtime Voice parle et transcrit, Muse Ember choisit l'action. Le délai de fin de phrase n'accepte que 200, 400, 600, 800 ou 1000 ms : toute autre valeur fait refuser la session.

## Dans la Démo

La voix est une activité comme les autres : `DemoActivities` lui prête un élément (`voiceStage`), et `NexoVoice` s’y affiche par un portail (`data-view="stage"`), sous la rangée des compagnons. La session vit dans `NexoVoice`, pas dans l’activité : changer d’activité pendant l’appel la fait passer dans le petit globe, et l’agrandir ramène à l’activité Voix. Ailleurs sur le site, elle s’ouvre en plein écran. Le bouton flottant est masqué dans la Démo.
