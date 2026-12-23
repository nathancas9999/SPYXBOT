# SPYXBOT

Un espion humain se cache parmi 15 bots et remplit 5 missions. Un sniper vole autour du bâtiment et doit trouver l'humain. Un seul bot abattu et le sniper perd.

## Jouer en ligne

Ouvrir le site, créer une partie et envoyer le lien d'invitation. Les deux navigateurs se connectent directement ; le créateur garde sa page ouverte. Le service public de PeerJS les met en relation.

## Lancer sur son PC

Double-clic sur `Jouer.bat`, ou `npm install` puis `npm start`, et ouvrir http://localhost:3000.
Sur le même réseau, l'autre joueur ouvre l'adresse « Même réseau » affichée par le serveur et entre le code.

## Règles

À trois, deux espions alliés affrontent le sniper. Chacun a 4 missions. Le sniper doit abattre les deux ; un espion encore debout suffit pour gagner. À chaque revanche, le sniper change.

- Les bots vont d'un objet à l'autre et l'observent 4 à 8 secondes. Ils ne font rien d'autre.
- Les missions obligent l'espion à sortir de ce schéma : fixer un objet 14 s, en faire le tour, passer dans toutes les pièces, suivre un invité, rester immobile, faire un aller-retour, poser un micro, photographier, murmurer.
- La manche dure 2 minutes. Regarder sa montre ajoute 12 secondes, mais seul l'espion le fait.
- Les 5 missions finies, l'espion doit encore survivre 10 secondes.

| Espion | Sniper |
| --- | --- |
| ZQSD : marcher | Q D : tourner autour du bâtiment |
| E : observer, comme un bot | Z S : monter, descendre |
| R : geste de mission | Clic droit : lunette, molette : zoom |
| F : montre | Clic gauche : tirer, E : marquer |

## Code

- `shared/` : maps et simulation, communes au navigateur et au serveur
- `public/js/` : `rendu.js` (post-traitement, matières), `ville.js` (extérieur), `decor.js` (intérieurs), `persos.js` (invités), `main.js` (jeu)
- `public/js/modeles/` : personnages repris de Kenshilike
- `tools/site.js` fabrique le site dans `dist/` ; chaque envoi sur `main` le publie sur GitHub Pages
- `npm test` ; `node tools/balance.js musee normal 40` pour des parties IA contre IA
