// Données des maps, partagées entre le navigateur et le serveur.
// Convention : l'avant d'un objet est +z local ; yaw θ regarde vers (sin θ, cos θ).
export const HAUTEUR = 3.4, EPAIS = .24, PORTE_H = 2.35;
const front = (z, xs = [0]) => xs.map(x => [x, z]);
const autour = (hw, hd, m = .75) => [[0, hd + m], [hw + m, 0], [-hw - m, 0], [0, -hd - m]];

// w/d : emprise. solid : bloque le passage. haut : bloque aussi la vue. slots : places locales.
// anim : geste. label/nom : action et nom (absents = décor). tour : on peut en faire le tour.
export const PROPS = {
  statue:     { w: .9, d: .9, solid: true, tour: true, anim: 'look', nom: 'la statuette', label: 'Observer la statuette', slots: autour(.45, .45) },
  colosse:    { w: 1.5, d: 1.5, solid: true, tour: true, anim: 'look', nom: 'la grande statue', label: 'Admirer la grande statue', slots: autour(.75, .75, .9) },
  dino:       { w: 2.2, d: 6.4, solid: true, tour: true, anim: 'look', nom: 'le squelette', label: 'Observer le squelette', slots: [[1.95, 1.8], [1.95, -1.2], [-1.95, 1.2], [-1.95, -1.8], [0, 4.1]] },
  sarcophage: { w: 1.3, d: 2.6, solid: true, tour: true, anim: 'look', nom: 'le sarcophage', label: 'Étudier le sarcophage', slots: autour(.65, 1.3, .7) },
  mobile:     { w: 1.4, d: 1.4, solid: true, tour: true, anim: 'look', nom: 'la sculpture moderne', label: 'Interpréter la sculpture', slots: autour(.7, .7, .85) },
  vitrine:    { w: 1.6, d: .8, solid: true, tour: true, anim: 'look', nom: 'la vitrine', label: 'Examiner la vitrine', slots: [[-.4, 1.05], [.4, 1.05], [0, -1.05]] },
  accueil:    { w: 3, d: .9, solid: true, anim: 'type', nom: 'le comptoir', label: 'Lire le programme', slots: front(-1.05, [-.8, .8]) },
  baie:       { w: 2.2, d: .1, anim: 'look', nom: 'la vue', label: 'Regarder par la fenêtre', slots: front(.8, [-.6, .6]) },
  clock:      { w: .9, d: .1, anim: 'look', nom: "l'horloge", label: "Regarder l'horloge", slots: front(1.25, [-.45, .45]) },
  painting:   { w: 1.9, d: .1, anim: 'look', nom: 'le tableau', label: 'Contempler le tableau', slots: front(1.35, [-.5, .5]) },
  miroir:     { w: 1.1, d: .1, anim: 'look', nom: 'le miroir', label: 'Se regarder dans le miroir', slots: front(.9) },
  tele:       { w: 2, d: .12, anim: 'look', nom: 'la télé', label: 'Regarder la télé', slots: front(1.9, [-.6, .6]) },
  bookshelf:  { w: 2.2, d: .45, solid: true, anim: 'reach', nom: 'la bibliothèque', label: 'Consulter les livres', slots: front(.85, [-.55, .55]) },
  armoire:    { w: 1.8, d: .6, solid: true, anim: 'reach', nom: "l'armoire", label: "Fouiller l'armoire", slots: front(.95, [-.4, .4]) },
  bar:        { w: 2.6, d: .7, solid: true, tour: true, anim: 'drink', nom: 'le bar', label: 'Prendre un verre', slots: front(.95, [-.8, 0, .8]) },
  ilot:       { w: 2.8, d: 1.1, solid: true, tour: true, anim: 'drink', nom: "l'îlot", label: 'Boire un jus', slots: [[-.8, 1.15], [.8, 1.15], [0, -1.15]] },
  cuisine:    { w: 4, d: .7, solid: true, anim: 'type', nom: 'la cuisinière', label: 'Surveiller la cuisson', slots: front(.95, [-.9, .5]) },
  coffee:     { w: 1.5, d: .6, solid: true, anim: 'drink', nom: 'la machine à café', label: 'Boire un café', slots: front(.9, [-.4, .4]) },
  piano:      { w: 1.6, d: 1.5, solid: true, anim: 'type', nom: 'le piano', label: 'Jouer du piano', slots: front(1.25, [-.35, .35]) },
  globe:      { w: .8, d: .8, solid: true, tour: true, anim: 'reach', nom: 'le globe', label: 'Faire tourner le globe', slots: autour(.4, .4, .6) },
  fireplace:  { w: 2, d: .5, solid: true, anim: 'warm', nom: 'la cheminée', label: 'Se réchauffer au feu', slots: front(1.15, [-.5, .5]) },
  aquarium:   { w: 1.8, d: .6, solid: true, anim: 'look', nom: "l'aquarium", label: 'Observer les poissons', slots: front(.95, [-.45, .45]) },
  telescope:  { w: .7, d: .7, solid: true, anim: 'type', nom: 'le télescope', label: 'Régler le télescope', slots: [[-.3, .95], [.4, .95]] },
  lit:        { w: 2, d: 2.2, solid: true, anim: 'reach', nom: 'le lit', label: 'Refaire le lit', slots: [[1.5, .2], [-1.5, .2]] },
  baignoire:  { w: 1.9, d: .85, solid: true, anim: 'reach', nom: 'la baignoire', label: "Tester l'eau du bain", slots: front(.95) },
  lavabo:     { w: 1.5, d: .5, solid: true, anim: 'type', nom: 'le lavabo', label: 'Se laver les mains', slots: front(.8, [-.35, .35]) },
  poste:      { w: 3, d: 1.6, solid: true, tour: true, anim: 'type', nom: "l'îlot d'ordinateurs", label: "Utiliser l'ordinateur", slots: [[-.75, 1.35], [.75, 1.35], [-.75, -1.35], [.75, -1.35]] },
  bureau:     { w: 1.7, d: .8, solid: true, anim: 'type', nom: 'le bureau', label: "Utiliser l'ordinateur", slots: front(.9) },
  serveurs:   { w: 3, d: .9, solid: true, haut: 2.1, anim: 'type', nom: 'les serveurs', label: 'Contrôler les serveurs', slots: front(1, [-.9, .1, 1]) },
  whiteboard: { w: 2.2, d: .1, anim: 'reach', nom: 'le tableau blanc', label: 'Étudier le tableau blanc', slots: front(.95, [-.6, .6]) },
  printer:    { w: .9, d: .7, solid: true, anim: 'type', nom: "l'imprimante", label: "Vérifier l'imprimante", slots: front(.9, [-.3, .3]) },
  babyfoot:   { w: 1.5, d: .8, solid: true, tour: true, anim: 'type', nom: 'le baby-foot', label: 'Jouer au baby-foot', slots: [[-.3, .95], [.3, -.95]] },
  noyau:      { w: 6, d: 3.6, solid: true, haut: HAUTEUR, anim: 'reach', nom: 'les ascenseurs', label: "Appeler l'ascenseur", slots: front(2.45, [-1.4, 1.4]) },
  plant:      { w: .6, d: .6, solid: true },
  sofa:       { w: 2.4, d: .95, solid: true },
  table:      { w: 1.3, d: .8, solid: true },
  meeting:    { w: 3, d: 1.3, solid: true },
  bench:      { w: 1.8, d: .5, solid: true },
  column:     { w: .8, d: .8, solid: true, haut: HAUTEUR },
  rug:        { w: 4.4, d: 3.2 },
};
for (const t of ['ilot', 'poste', 'bar']) PROPS[t].tour = t === 'poste';

// walls : [axe, position, début, fin, [centres des portes], options]. 'x' = mur à x constant.
// on : [axe, position, face, le long] pose un objet contre un mur intérieur.
export const MAPS = [
  {
    id: 'musee', name: 'Le Musée', w: 30, d: 22, floor: 'marbre', facade: 'pierre', wall: 'platre', teinte: 0xb9b2a2, altitude: .9, ambiance: 'soir',
    rooms: [['le hall', 3.4, 4.6], ['la salle des antiquités', -10, -3], ['la galerie de peinture', -10, 7.8], ['la salle égyptienne', 10.4, -9], ["l'art moderne", 10, 3]],
    walls: [['x', -5, -11, 11, [-6, 5]], ['x', 5, -11, 11, [-5, 6]], ['z', 0, -15, -5, [-11.5]], ['z', 0, 5, 15, [11.5]]],
    props: [
      { type: 'dino', x: 0, z: -.6 }, { type: 'colosse', x: 0, z: -7.6 }, { type: 'accueil', x: 0, z: 8.4 }, { type: 'clock', wall: 'n', at: 2.4 },
      { type: 'column', x: -3.9, z: -9.4 }, { type: 'column', x: 3.9, z: -9.4 }, { type: 'column', x: -3.9, z: 9.4 }, { type: 'column', x: 3.9, z: 9.4 },
      { type: 'painting', on: ['x', -5, 'e', 0], v: 3 }, { type: 'painting', on: ['x', 5, 'w', 1], v: 4 },
      { type: 'vitrine', x: -10, z: -6 }, { type: 'statue', x: -13, z: -3 }, { type: 'statue', x: -7.2, z: -9 }, { type: 'statue', x: -13, z: -8.8 }, { type: 'baie', wall: 'n', at: -10 }, { type: 'painting', on: ['z', 0, 'n', -7.8], v: 5 },
      { type: 'painting', wall: 's', at: -12, v: 0 }, { type: 'painting', wall: 's', at: -8, v: 1 }, { type: 'painting', wall: 'w', at: 3.4, v: 2 }, { type: 'painting', wall: 'w', at: 7.4, v: 4 }, { type: 'painting', on: ['z', 0, 's', -7.6], v: 3 }, { type: 'bench', x: -10, z: 5 }, { type: 'statue', x: -7, z: 8.3 },
      { type: 'sarcophage', x: 10, z: -5.4 }, { type: 'vitrine', x: 13.4, z: -8, r: 3 }, { type: 'vitrine', x: 7.2, z: -8.6, r: 1 }, { type: 'statue', x: 13.4, z: -2 }, { type: 'statue', x: 6.9, z: -2 }, { type: 'baie', wall: 'e', at: -5 },
      { type: 'mobile', x: 10, z: 6.4 }, { type: 'mobile', x: 7.2, z: 2.6, v: 1 }, { type: 'globe', x: 13.4, z: 9.2 }, { type: 'painting', wall: 'e', at: 3.4, v: 1 }, { type: 'painting', wall: 's', at: 7.8, v: 5 }, { type: 'telescope', x: 13.7, z: 6.4, r: 3 },
      { type: 'plant', x: -14.4, z: 10.4 }, { type: 'plant', x: 14.4, z: -10.4 }, { type: 'plant', x: -5.7, z: -.7 }, { type: 'plant', x: 5.7, z: 10.4 },
    ],
  },
  {
    id: 'penthouse', name: 'Le Penthouse', w: 28, d: 20, floor: 'chene', facade: 'verre', wall: 'platre', teinte: 0xcdbfae, altitude: 190, ambiance: 'nuit',
    rooms: [['le salon', 9, 3.4], ['le piano-bar', .5, -3], ['la cuisine', 7, -1], ['la chambre', -6, -.6], ['la salle de bains', -10.8, -6.2], ['le bureau', -9, 4]],
    walls: [['x', -4, -10, 10, [-3, 5.4]], ['z', 1, -14, -4, [-9]], ['x', -9, -10, -4.5, [-6.4], { w: 1.3 }], ['z', -4.5, -14, -9, []], ['x', 5, -10, 2, [-4]], ['z', 2, 5, 14, [11.8]]],
    props: [
      { type: 'rug', x: 9, z: 6.2 }, { type: 'sofa', x: 9, z: 8.1, r: 2 }, { type: 'table', x: 9, z: 6.2 }, { type: 'tele', on: ['z', 2, 's', 7.6] }, { type: 'baie', wall: 'e', at: 5.6 }, { type: 'baie', wall: 's', at: 4.6 }, { type: 'plant', x: 13.4, z: 9.4 }, { type: 'plant', x: 5.4, z: 2.8 },
      { type: 'piano', x: -1.4, z: 7.4, r: 1 }, { type: 'statue', x: 2, z: 5 }, { type: 'fireplace', on: ['x', -4, 'e', 1.2] }, { type: 'bar', x: .4, z: -7.6 }, { type: 'aquarium', on: ['x', 5, 'w', -.8] }, { type: 'painting', on: ['x', 5, 'w', -7.4], v: 1 }, { type: 'globe', x: 1, z: -.6 }, { type: 'baie', wall: 'n', at: 3 }, { type: 'plant', x: -3.4, z: -9.4 },
      { type: 'ilot', x: 9.8, z: -4 }, { type: 'cuisine', on: ['x', 5, 'e', -7.6] }, { type: 'baie', wall: 'e', at: -6.6 }, { type: 'clock', on: ['z', 2, 'n', 7.6] }, { type: 'plant', x: 13.4, z: 1.2 }, { type: 'baie', wall: 'n', at: 11 },
      { type: 'lit', x: -12, z: -2.2, r: 1 }, { type: 'miroir', on: ['z', 1, 'n', -6.2] }, { type: 'armoire', on: ['x', -4, 'w', -7] }, { type: 'baie', wall: 'n', at: -6.6 }, { type: 'painting', on: ['x', -9, 'e', -8.7], v: 2 },
      { type: 'baignoire', x: -13, z: -8, r: 1 }, { type: 'lavabo', on: ['z', -4.5, 'n', -11.6] },
      { type: 'bureau', x: -10.6, z: 6.6, r: 2 }, { type: 'bookshelf', on: ['z', 1, 's', -12.2] }, { type: 'bookshelf', on: ['z', 1, 's', -6] }, { type: 'telescope', x: -13, z: 8.2 }, { type: 'painting', on: ['x', -4, 'w', 8.2], v: 0 }, { type: 'statue', x: -7.2, z: 7.8 }, { type: 'baie', wall: 'w', at: 5 },
    ],
  },
  {
    id: 'bureau', name: "L'Agence", w: 32, d: 22, floor: 'beton', facade: 'verre', wall: 'platre', teinte: 0xd6d8d6, altitude: 95, ambiance: 'jour', acuite: .5,
    rooms: [['la salle de réunion', -12.5, -5], ['le bureau vitré', 12.5, -5], ["l'open space ouest", -9.6, 3], ["l'open space est", 9.6, 3], ['le coin détente', 0, 4], ['la zone serveurs', 0, -6.4]],
    walls: [['x', -8.5, -11, -4, [-6], { verre: 1 }], ['z', -4, -16, -8.5, [], { verre: 1 }], ['x', 8.5, -11, -4, [-6], { verre: 1 }], ['z', -4, 8.5, 16, [], { verre: 1 }]],
    props: [
      { type: 'noyau', x: 0, z: -1.6 }, { type: 'coffee', x: -3.31, z: -1.6, r: 3 }, { type: 'printer', x: 3.36, z: -1.6, r: 1 }, { type: 'clock', x: 0, z: -3.46, r: 2 },
      { type: 'meeting', x: -12.6, z: -7.6 }, { type: 'whiteboard', wall: 'n', at: -12.5 }, { type: 'baie', wall: 'w', at: -7 }, { type: 'plant', x: -9.2, z: -10.3 },
      { type: 'bureau', x: 12.6, z: -6.5 }, { type: 'aquarium', wall: 'n', at: 11 }, { type: 'baie', wall: 'e', at: -7 }, { type: 'plant', x: 9.2, z: -10.3 }, { type: 'statue', x: 14.1, z: -9.1 },
      ...[[-12.4, .4], [-7.2, .4], [-12.4, 5], [-7.2, 5], [12.4, .4], [7.2, .4], [12.4, 5], [7.2, 5], [-9.8, 9], [9.8, 9]].map(([x, z]) => ({ type: 'poste', x, z })),
      { type: 'serveurs', x: -3.2, z: -9 }, { type: 'serveurs', x: 3.2, z: -9 }, { type: 'baie', wall: 'n', at: 0 },
      { type: 'rug', x: 0, z: 7 }, { type: 'sofa', x: 0, z: 8.7, r: 2 }, { type: 'table', x: 0, z: 7.1 }, { type: 'babyfoot', x: 4.1, z: 7.4, r: 1 }, { type: 'globe', x: -4, z: 7.6 },
      { type: 'baie', wall: 's', at: -4.6 }, { type: 'baie', wall: 's', at: 4.6 }, { type: 'baie', wall: 'w', at: 2.7 }, { type: 'baie', wall: 'e', at: 2.7 },
      { type: 'plant', x: -15.3, z: 10.3 }, { type: 'plant', x: 15.3, z: 10.3 }, { type: 'plant', x: -4.2, z: 1.6 }, { type: 'plant', x: 4.2, z: 1.6 },
    ],
  },
];

const FACE = { s: 0, e: 1, n: 2, w: 3 }, WALL_ROT = { n: 0, w: 1, s: 2, e: 3 };
export function rotate(x, z, r) {
  const a = r * Math.PI / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a));
  return [x * c + z * s, -x * s + z * c];
}

/** Calcule les murs, puis position, rotation, boîte et places de chaque objet. */
export function layoutMap(map) {
  const slots = [], murs = [], vue = [];
  for (const [axe, pos, a, b, portes, o = {}] of map.walls) {
    const e = (o.verre ? .08 : EPAIS) / 2, l = (o.w || 1.8) / 2, verre = !!o.verre;
    const bout = (u, v, y0, y1) => murs.push(axe === 'x' ? { x0: pos - e, x1: pos + e, z0: u, z1: v, y0, y1, verre } : { x0: u, x1: v, z0: pos - e, z1: pos + e, y0, y1, verre });
    let u = a;
    for (const p of portes) { bout(u, p - l, 0, HAUTEUR); bout(p - l, p + l, PORTE_H, HAUTEUR); u = p + l; }
    bout(u, b, 0, HAUTEUR);
  }
  const props = map.props.map((p, index) => {
    const def = PROPS[p.type], off = def.d / 2;
    let { x = 0, z = 0, r = 0 } = p;
    if (p.wall) {
      r = WALL_ROT[p.wall];
      if (p.wall === 'n') [x, z] = [p.at, -map.d / 2 + off];
      if (p.wall === 's') [x, z] = [p.at, map.d / 2 - off];
      if (p.wall === 'w') [x, z] = [-map.w / 2 + off, p.at];
      if (p.wall === 'e') [x, z] = [map.w / 2 - off, p.at];
    }
    if (p.on) {
      const [axe, pos, face, at] = p.on, k = pos + (face === 'e' || face === 's' ? 1 : -1) * (EPAIS / 2 + off + .005);
      r = FACE[face]; [x, z] = axe === 'x' ? [k, at] : [at, k];
    }
    const flip = r % 2 === 1, hw = (flip ? def.d : def.w) / 2, hd = (flip ? def.w : def.d) / 2;
    const prop = { ...p, def, index, x, z, r, hw, hd, box: [x - hw, z - hd, x + hw, z + hd], slots: [] };
    if (def.haut) vue.push({ x0: x - hw, x1: x + hw, z0: z - hd, z1: z + hd, y0: 0, y1: def.haut });
    for (const [sx, sz] of def.slots || []) {
      const [ox, oz] = rotate(sx, sz, r), cote = Math.abs(sz) >= def.d / 2;
      const [ax, az] = cote ? rotate(sx * .5, 0, r) : rotate(0, sz * .5, r);
      const slot = { id: slots.length, prop: index, x: x + ox, z: z + oz, ax: x + ax, az: z + az, by: -1 };
      prop.slots.push(slot.id); slots.push(slot);
    }
    return prop;
  });
  return {
    map, props, slots, murs,
    solids: [...props.filter(p => p.def.solid).map(p => p.box), ...murs.filter(m => m.y0 === 0).map(m => [m.x0, m.z0, m.x1, m.z1])],
    opaques: [...murs.filter(m => !m.verre), ...vue],
    rooms: map.rooms.map(([nom, x, z]) => ({ nom, x, z })),
  };
}

// Le sniper vole autour du bâtiment sur un anneau : a = angle, h = hauteur.
export const RAIL = { hMin: 2, hMax: 7.5, h0: 5 };
export const railPos = (map, a, h) => ({ x: Math.sin(a) * (map.w / 2 + 10.5), y: h, z: Math.cos(a) * (map.d / 2 + 11) });
