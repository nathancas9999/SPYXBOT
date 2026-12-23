# SPYXBOT

Un espion humain se cache parmi 15 bots et remplit 5 missions. Un sniper vole autour du bâtiment et doit trouver l'humain. Un seul bot abattu et le sniper perd.

## Jouer en ligne

Dans **Jouer → Multijoueur**, crée un salon public pour apparaître dans la liste des parties ouvertes, ou un salon sur invitation à partager par code ou par lien. Les navigateurs se connectent directement quand c’est possible. Le créateur garde sa page ouverte. La liste publique en ligne s’appuie sur les mêmes relais que le mode de secours.

Dans **Jouer → Solo**, choisis ton rôle, le lieu et la difficulté pour affronter l’IA.

## Lancer sur son PC

Double-clic sur `Jouer.bat`, ou `npm install` puis `npm start`, et ouvrir http://localhost:3000.
Sur le même réseau, tous les joueurs ouvrent l’adresse « Même réseau » affichée par le serveur. Ils peuvent alors rejoindre un salon public de ce serveur ou saisir un code d’invitation.

## Règles

À trois, deux espions alliés affrontent le sniper. Chacun a 4 missions. Le sniper doit abattre les deux ; un espion encore debout suffit pour gagner. À chaque revanche, le sniper change.

- Les bots vont d'un objet à l'autre, l'observent 4 à 8 secondes et bavardent parfois avec un invité. L'espion peut lancer le même geste avec **G** pour semer le doute.
- Les missions obligent l'espion à sortir de ce schéma : fixer un objet 7 s, en faire le tour, passer dans toutes les pièces, suivre un invité, rester immobile, faire un aller-retour, poser un micro, photographier, murmurer.
- La manche dure 2 minutes. L'espion peut regarder sa montre pour ajouter 30 secondes, puis attendre 5 secondes avant de recommencer. À trois, la recharge est commune aux deux espions.
- Les 5 missions finies, l'espion doit encore survivre 10 secondes.

Clique sur **Verrouiller la souris** quand la partie en ligne démarre. **Échap** libère la souris, et **Reprendre** la verrouille de nouveau.

| Espion | Sniper |
| --- | --- |
| ZQSD : marcher | Q D : tourner autour du bâtiment |
| E : observer, comme un bot | Z S : monter, descendre |
| R : geste de mission | Clic droit : lunette, molette : zoom |
| F : montre | Clic gauche : tirer |
| G : bavarder près d'un invité | E : suspect, écarté, puis effacer |

## Code

- `shared/` : maps et simulation, communes au navigateur et au serveur
- `public/js/` : `rendu.js` (post-traitement, matières), `ville.js` (extérieur), `decor.js` (intérieurs), `persos.js` (invités), `main.js` (jeu)
- `public/js/modeles/` : personnages repris de Kenshilike
- `tools/site.js` fabrique le site dans `dist/` ; chaque envoi sur `main` le publie sur GitHub Pages
- `npm test` ; `node tools/balance.js musee normal 40` pour des parties IA contre IA
