# L'Étranger, phrase par phrase

Bande thermique du roman de Camus, avec les arcs du procès. SvelteKit, Svelte 5 et d3.

- `npm install`, puis `npm run dev` pour travailler, `npm run build` pour générer le site statique dans `build/`.
- `npm run data` relit `etranger.txt` et régénère `src/lib/data/roman.json`.
- `scripts/lexique.mjs` : les mots de la chaleur et leur poids.
- `scripts/proces.mjs` : les moments, les dix faits et les textes du panneau. Chaque scène est ancrée par un fragment du roman. Le script s'arrête si un fragment est introuvable ou ambigu.

## Texte complet

Avec `npm run dev`, cliquer une phrase affiche son texte entier, lu sur le disque par un petit serveur local (`vite.config.ts`). Le site généré par `npm run build` n'a que l'extrait.

## La voix de Camus

Avec `npm run dev`, cliquer une phrase la fait lire par Camus. « Écouter la suite » enchaîne jusqu'à la fin du livre, en sautant les annonces de la radio. Le réglage « Débit de la voix » colore la bande selon le nombre de mots par minute.

Le navigateur ne lit jamais le MP3 d'origine (245 Mo) mais un petit fichier AAC mono par phrase (24 Ko en moyenne), demandé au clic, et seulement si le bouton « La voix de Camus » est activé. « Écouter la suite » ne télécharge d'avance que la phrase suivante.

Pour tout refabriquer dans `audio/`, avec `ffmpeg` et un Mac Apple Silicon :

```sh
mkdir -p audio
ffmpeg -i camus_lit_letranger.mp3 -map 0:a -ac 1 -ar 16000 audio/voix.wav
uv run --with mlx-whisper scripts/transcrire.py audio/voix.wav audio/mots-entendus.json
uv run --with numpy scripts/voix.py camus_lit_letranger.mp3
```

- `scripts/transcrire.py` : reconnaissance vocale, avec l'heure de chaque mot. Les trous de plus de six secondes sont retranscrits.
- `scripts/voix.py` : aligne ces mots sur `etranger.txt`, cale les coupures sur les silences, découpe l'audio et affiche les phrases absentes ou suspectes.
- `src/lib/data/voix.json` : le début et la fin de chaque phrase, en secondes dans son chapitre.

Deux phrases n'ont pas de bornes (`null`), vérifié en retranscrivant les passages avec whisper-large-v3-turbo et whisper-large-v3 et en mesurant l'énergie du son :

- 2246, « Les autres aussi, on les condamnerait un jour. » (partie 2, chapitre V) : Camus ne la lit pas. Les deux modèles enchaînent « privilégiés » et « Lui aussi » avec 0,15 s de silence entre les deux.
- 787, « Ah ! » (partie 1, chapitre IV) : le son est continu entre « charogne » et « il peut bien crever ». Un seul des deux modèles entend un « Oh ». Il est soit très bref et collé au mot précédent, soit absent : pas tranché sans écoute.

Les notes affichées pour ces phrases sont dans `absencesVoix` (`src/lib/roman.ts`), indexées par numéro de phrase : à mettre à jour si le découpage change.

À relancer si le découpage des phrases change.

Pour un site en ligne, héberger le contenu de `audio/phrases/` et donner son adresse au moment du build : `VITE_VOIX_URL=https://… npm run build`. Sans cette variable, le site généré n'a pas de son. Si l'adresse est sur un autre domaine, il doit autoriser les requêtes CORS.

## Droits

`etranger.txt` est exclu de git et n'est pas publié. Le site contient au plus les cinq premiers mots de chaque phrase. Le MP3 et le dossier `audio/` sont eux aussi exclus de git et du site généré : par défaut, le bouton d'écoute n'existe qu'en local. Mettre ces fichiers en ligne revient à publier le roman entier : il faut l'accord des ayants droit.

## Vidéo LinkedIn

`npm run video` fabrique `video/sortie/etranger-linkedin.mp4` : 1080 × 1350 (format 4:5), 30 images par seconde, 84 secondes. Chrome dessine chaque image dans un canevas ([video/film.ts](video/film.ts)), ffmpeg assemble les images et place cinq extraits de la voix de Camus à leur heure. `npm run video -- --vues=8,24` rend seulement quelques images fixes, pour contrôler la mise en page.

La vidéo cite cinq phrases du roman et en fait entendre environ 30 secondes de lecture. Elle se fabrique en local, à partir de `etranger.txt` et de `audio/`. Le dossier `video/sortie` n'est pas versionné.

La musique de fond est « Mirage » de Kevin MacLeod (CC BY 4.0, crédit obligatoire, présent au générique). Le script l'attend dans `audio/musique/mirage.mp3`, à télécharger sur https://incompetech.com/music/royalty-free/mp3-royaltyfree/Mirage.mp3. Elle démarre après la première phrase et baisse automatiquement quand Camus parle.
