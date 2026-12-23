// Les gestes de combat, posés image clé par image clé. Angles en radians : [avant/arrière, rotation, côté].
// Bras : x négatif = lève devant. Avant-bras : x négatif = plie. Torse : y positif = avance l'épaule droite.
const GARDE = { bassin: [0.08, -0.22, 0], torse: [0.24, -0.2, 0], cou: [0, 0.12, 0], tete: [-0.2, 0.26, 0], brasG: [-0.72, 0, 0.1], avantG: [-2.05, 0, -0.22], brasD: [-0.58, 0, -0.1], avantD: [-2.15, 0, 0.24], cuisseG: [-0.52, 0, 0.07], tibiaG: [0.62, 0, 0], piedG: [-0.12, 0, 0], cuisseD: [0.16, 0, -0.1], tibiaD: [0.52, 0, 0], piedD: [0.3, 0, 0], by: -0.095, bz: 0 };
const GARDE_ARME = { bassin: [0.06, 0.3, 0], torse: [0.16, 0.05, 0], tete: [-0.12, -0.32, 0], brasD: [-0.78, 0, -0.12], avantD: [-0.95, 0, 0], mainD: [0.15, 0, 0], brasG: [-0.55, 0, 0.22], avantG: [-1.35, 0, -0.3], cuisseG: [0.2, 0, 0.1], tibiaG: [0.4, 0, 0], piedG: [0.25, 0, 0], cuisseD: [-0.45, 0, -0.07], tibiaD: [0.5, 0, 0], by: -0.075, bz: 0 };

const miroir = p => { const r = {}; for (const [k, v] of Object.entries(p)) { if (k === 'by' || k === 'bz') { r[k] = v; continue; } const n = k.endsWith('G') ? k.slice(0, -1) + 'D' : k.endsWith('D') ? k.slice(0, -1) + 'G' : k; r[n] = [v[0], -v[1], -v[2]]; } return r; };
const inverser = g => ({ ...g, cles: g.cles.map(([t, p]) => [t, miroir(p)]) });

// ---------- Boxe : garde haute, tout part des jambes ----------
const JAB = { dur: 0.32, cles: [[0.12, { torse: [0.24, 0.05, 0], brasG: [-0.8, 0, 0.12], avantG: [-2.1, 0, -0.15] }],
  [0.34, { bassin: [0.12, -0.42, 0], torse: [0.24, -0.55, 0], tete: [-0.22, 0.72, 0], brasG: [-1.52, 0, -0.1], avantG: [-0.04, 0, 0], mainG: [0.05, 0, 0], cuisseG: [-0.72, 0, 0.06], tibiaG: [0.6, 0, 0], by: -0.11, bz: 0.13 }],
  [0.5, { torse: [0.24, -0.5, 0], brasG: [-1.48, 0, -0.08], avantG: [-0.2, 0, 0], bz: 0.1 }]] };
const DIRECT = { dur: 0.36, cles: [[0.12, { torse: [0.24, -0.4, 0], brasD: [-0.5, 0, -0.16], avantD: [-2.2, 0, 0.2] }],
  [0.33, { bassin: [0.12, 0.42, 0], torse: [0.28, 0.6, 0], tete: [-0.24, -0.8, 0], brasD: [-1.5, 0, 0.12], avantD: [-0.03, 0, 0], brasG: [-0.7, 0, 0.05], avantG: [-2.2, 0, -0.3], cuisseD: [0.38, 0, -0.05], tibiaD: [0.35, 0, 0], piedD: [0.65, 0, 0], by: -0.12, bz: 0.17 }],
  [0.5, { torse: [0.28, 0.56, 0], brasD: [-1.45, 0, 0.12], avantD: [-0.22, 0, 0], bz: 0.13 }]] };
const CROCHET_G = { dur: 0.4, cles: [[0.16, { bassin: [0.1, 0.12, 0], torse: [0.3, 0.5, 0.16], tete: [-0.24, -0.3, 0], brasG: [-0.95, 0, 0.75], avantG: [-1.3, 0, -0.5], by: -0.2 }],
  [0.34, { bassin: [0.08, -0.5, 0], torse: [0.16, -0.62, -0.1], tete: [-0.16, 0.85, 0], brasG: [-1.5, 0, 0.42], avantG: [-0.1, 0, -1.5], brasD: [-0.6, 0, -0.05], avantD: [-2.25, 0, 0.3], piedG: [0.4, 0.3, 0], by: -0.09, bz: 0.1 }],
  [0.52, { bassin: [0.08, -0.62, 0], torse: [0.16, -0.9, -0.12], tete: [-0.16, 1.05, 0], brasG: [-1.42, 0, -0.25], avantG: [-0.2, 0, -1.55], bz: 0.08 }]] };
const UPPERCUT_G = { dur: 0.62, cles: [[0.18, { bassin: [0.24, 0.18, 0.1], torse: [0.52, 0.42, 0.22], tete: [-0.4, -0.3, 0], brasG: [0.15, 0, 0.1], avantG: [-1.6, 0, -0.1], cuisseG: [-1.0, 0, 0.1], tibiaG: [1.3, 0, 0], piedG: [-0.3, 0, 0], cuisseD: [-0.35, 0, -0.1], tibiaD: [1.2, 0, 0], by: -0.31 }],
  [0.3, { bassin: [-0.12, -0.45, 0], torse: [-0.22, -0.6, -0.1], tete: [-0.12, 0.8, 0], brasG: [-1.62, 0, -0.08], avantG: [-1.15, 0, -0.1], brasD: [-0.6, 0, -0.05], avantD: [-2.2, 0, 0.3], cuisseG: [-0.25, 0, 0.06], tibiaG: [0.2, 0, 0], cuisseD: [0.3, 0, -0.08], tibiaD: [0.1, 0, 0], piedD: [0.7, 0, 0], piedG: [0.45, 0, 0], by: 0.05, bz: 0.16 }],
  [0.46, { torse: [-0.32, -0.75, -0.12], tete: [-0.05, 0.9, 0], brasG: [-2.35, 0, -0.1], avantG: [-1.0, 0, -0.1], by: 0.06, bz: 0.15 }]] };

// ---------- Lame : l'épaule, puis le bras, puis le fil ----------
const TAILLE = { dur: 0.6, arme: 1, cles: [[0.17, { bassin: [0, -0.35, 0], dos: [0, -0.22, 0], torse: [-0.08, -0.72, -0.12], tete: [-0.05, 0.85, 0], brasD: [-2.25, 0, -0.7], avantD: [-1.25, 0, 0], mainD: [-0.35, 0, 0], brasG: [-1.1, 0, 0.1], avantG: [-0.7, 0, 0], by: -0.05, bz: -0.06 }],
  [0.35, { bassin: [0.12, 0.25, 0], dos: [0.1, 0.12, 0], torse: [0.28, 0.35, 0.06], tete: [-0.2, -0.45, 0], brasD: [-1.4, 0, 0.08], avantD: [-0.12, 0, 0], mainD: [1.05, 0, 0], brasG: [-0.2, 0, 0.5], avantG: [-1.0, 0, 0], cuisseD: [-0.75, 0, -0.06], tibiaD: [0.7, 0, 0], cuisseG: [0.4, 0, 0.1], piedG: [0.5, 0, 0], by: -0.14, bz: 0.16 }],
  [0.52, { bassin: [0.16, 0.45, 0], dos: [0.14, 0.25, 0], torse: [0.38, 0.8, 0.12], tete: [-0.3, -0.85, 0], brasD: [-0.62, 0, 0.85], avantD: [-0.28, 0, 0], mainD: [1.25, 0, 0], brasG: [0.25, 0, 0.45], avantG: [-0.8, 0, 0], by: -0.15, bz: 0.17 }]] };
const REVERS = { dur: 0.6, arme: 1, cles: [[0.15, { bassin: [0.1, 0.45, 0], dos: [0, 0.22, 0], torse: [0.2, 0.75, 0.1], tete: [-0.15, -0.8, 0], brasD: [-1.0, 0, 1.0], avantD: [-1.35, 0, 0.2], mainD: [0.5, 0, 0], brasG: [-0.3, 0, 0.4], avantG: [-1.1, 0, 0], by: -0.13 }],
  [0.33, { bassin: [0.06, 0, 0], torse: [0.14, -0.05, 0], tete: [-0.12, 0, 0], brasD: [-1.48, 0, -0.05], avantD: [-0.08, 0, 0], mainD: [1.2, 0, 0], brasG: [0.1, 0, 0.55], avantG: [-0.6, 0, 0], cuisseG: [-0.6, 0, 0.06], tibiaG: [0.6, 0, 0], by: -0.1, bz: 0.14 }],
  [0.52, { bassin: [0, -0.35, 0], dos: [-0.05, -0.2, 0], torse: [-0.02, -0.75, -0.08], tete: [-0.05, 0.75, 0], brasD: [-1.5, 0, -1.05], avantD: [-0.18, 0, 0], mainD: [1.2, 0, 0], brasG: [0.35, 0, 0.7], avantG: [-0.5, 0, 0], by: -0.07, bz: 0.12 }]] };
const FAUCHE = { dur: 0.62, arme: 1, cles: [[0.17, { bassin: [0.12, -0.55, 0], dos: [0, -0.25, 0], torse: [0.2, -0.85, 0], tete: [-0.2, 1.05, 0], brasD: [-1.05, 0, -1.2], avantD: [-0.7, 0, 0], mainD: [0.9, 0, 0], brasG: [-1.2, 0, -0.2], avantG: [-1.2, 0, 0], by: -0.2 }],
  [0.33, { bassin: [0.16, 0.2, 0], torse: [0.24, 0.3, 0], tete: [-0.2, -0.4, 0], brasD: [-1.35, 0, -0.05], avantD: [-0.05, 0, 0], mainD: [1.3, 0, 0], brasG: [-0.2, 0, 0.7], avantG: [-0.6, 0, 0], cuisseD: [-0.8, 0, -0.05], tibiaD: [0.85, 0, 0], by: -0.19, bz: 0.16 }],
  [0.52, { bassin: [0.16, 0.6, 0], dos: [0, 0.3, 0], torse: [0.24, 1.0, 0], tete: [-0.2, -1.1, 0], brasD: [-1.3, 0, 1.0], avantD: [-0.25, 0, 0.2], mainD: [1.3, 0, 0], brasG: [0.3, 0, 0.7], by: -0.17, bz: 0.15 }]] };
const FENDU = { dur: 1.0, arme: 1, cles: [[0.16, { bassin: [-0.12, 0, 0], dos: [-0.15, 0, 0], torse: [-0.32, 0, 0], tete: [0.25, 0, 0], brasD: [-2.85, 0, 0.12], avantD: [-1.35, 0, 0], mainD: [-0.6, 0, 0], brasG: [-2.75, 0, -0.16], avantG: [-1.4, 0, 0], cuisseD: [-0.7, 0, -0.06], tibiaD: [0.9, 0, 0], by: 0.02, bz: -0.05 }],
  [0.285, { bassin: [0.24, 0, 0], dos: [0.2, 0, 0], torse: [0.45, 0.05, 0], tete: [-0.5, 0, 0], brasD: [-1.05, 0, 0.12], avantD: [-0.06, 0, 0], mainD: [1.15, 0, 0], brasG: [-1.05, 0, -0.35], avantG: [-0.4, 0, 0], cuisseD: [-1.1, 0, -0.06], tibiaD: [1.05, 0, 0], cuisseG: [0.5, 0, 0.1], tibiaG: [0.45, 0, 0], piedG: [0.7, 0, 0], by: -0.25, bz: 0.26 }],
  [0.55, { bassin: [0.28, 0, 0], dos: [0.24, 0, 0], torse: [0.52, 0.05, 0], tete: [-0.6, 0, 0], brasD: [-0.72, 0, 0.12], avantD: [-0.1, 0, 0], mainD: [1.1, 0, 0], brasG: [-0.75, 0, -0.35], avantG: [-0.45, 0, 0], by: -0.27, bz: 0.26 }]] };

// ---------- Outils et gestes de tous les jours ----------
// deux : les deux mains sur le manche. On arme derrière l'épaule, les hanches partent, le fer entre dans le bois et y reste un instant.
export const COUPE = { dur: 0.95, arme: 1, deux: 1, cles: [[0.27, { bassin: [0.04, -0.42, 0], dos: [0.02, -0.28, 0], torse: [0.05, -0.62, -0.1], tete: [0.02, 1.05, 0], brasD: [-1.35, 0, -0.75], avantD: [-1.35, 0, 0], mainD: [-0.1, 0, 0], brasG: [-1.35, 0, -0.45], avantG: [-0.7, 0, 0], cuisseG: [-0.3, 0, 0.14], tibiaG: [0.3, 0, 0], cuisseD: [0.16, 0, -0.16], tibiaD: [0.35, 0, 0], piedD: [0.2, 0, 0], by: -0.05, bz: -0.06 }],
  [0.42, { bassin: [0.16, 0.2, 0], dos: [0.14, 0.12, 0], torse: [0.36, 0.34, 0.06], tete: [-0.18, -0.4, 0], brasD: [-0.98, 0, 0.14], avantD: [-0.3, 0, 0], mainD: [0.75, 0, 0], brasG: [-0.95, 0, 0.1], avantG: [-0.4, 0, 0], cuisseG: [-0.55, 0, 0.14], tibiaG: [0.62, 0, 0], cuisseD: [0.3, 0, -0.16], tibiaD: [0.3, 0, 0], piedD: [0.45, 0, 0], by: -0.13, bz: 0.1 }],
  [0.6, { bassin: [0.17, 0.23, 0], torse: [0.38, 0.38, 0.06], brasD: [-0.96, 0, 0.16], avantD: [-0.34, 0, 0], mainD: [0.78, 0, 0], by: -0.135, bz: 0.1 }], [0.78, { bassin: [0.1, 0.05, 0], torse: [0.2, 0.05, 0], brasD: [-0.8, 0, -0.1], avantD: [-0.85, 0, 0], mainD: [0.4, 0, 0], by: -0.08, bz: 0.02 }]] };
export const PIOCHER = { dur: 0.95, arme: 1, deux: 1, cles: [[0.28, { bassin: [-0.06, 0, 0], dos: [-0.12, 0, 0], torse: [-0.24, 0, 0], tete: [0.15, 0, 0], brasD: [-2.6, 0, 0.1], avantD: [-1.0, 0, 0], mainD: [-0.4, 0, 0], brasG: [-2.5, 0, -0.14], avantG: [-1.0, 0, 0], cuisseG: [-0.3, 0, 0.12], tibiaG: [0.3, 0, 0], cuisseD: [0.1, 0, -0.14], tibiaD: [0.25, 0, 0], by: -0.02, bz: -0.04 }],
  [0.42, { bassin: [0.3, 0, 0], dos: [0.24, 0, 0], torse: [0.46, 0, 0], tete: [-0.4, 0, 0], brasD: [-0.98, 0, 0.1], avantD: [-0.2, 0, 0], mainD: [0.7, 0, 0], brasG: [-1.0, 0, -0.1], avantG: [-0.3, 0, 0], cuisseG: [-0.75, 0, 0.12], tibiaG: [0.85, 0, 0], cuisseD: [0.05, 0, -0.14], tibiaD: [0.6, 0, 0], piedD: [0.3, 0, 0], by: -0.19, bz: 0.08 }],
  [0.6, { torse: [0.48, 0, 0], brasD: [-0.95, 0, 0.1], by: -0.195 }], [0.8, { bassin: [0.12, 0, 0], torse: [0.2, 0, 0], brasD: [-0.9, 0, 0], avantD: [-0.8, 0, 0], by: -0.08 }]] };
export const RAMASSER = { dur: 0.85, cles: [[0.38, { bassin: [0.45, 0, 0], dos: [0.32, 0, 0], torse: [0.38, 0.22, 0], tete: [-0.3, 0, 0], brasD: [-1.05, 0, 0.05], avantD: [-0.12, 0, 0], brasG: [-0.55, 0, 0.12], avantG: [-0.8, 0, 0], cuisseG: [-1.35, 0, 0.1], tibiaG: [1.45, 0, 0], piedG: [-0.35, 0, 0], cuisseD: [-0.7, 0, -0.1], tibiaD: [1.6, 0, 0], piedD: [0.2, 0, 0], by: -0.4, bz: 0 }], [0.56, { brasD: [-0.95, 0, 0.05], avantD: [-0.4, 0, 0], by: -0.38 }], [0.8, { torse: [0.12, 0, 0], brasD: [-0.35, 0, -0.1], avantD: [-1.5, 0, 0.2], by: -0.06 }]] };
export const HOCHER = { dur: 1, cles: [[0.2, { tete: [0.3, 0, 0], cou: [0.12, 0, 0] }], [0.4, { tete: [-0.05, 0, 0] }], [0.62, { tete: [0.26, 0, 0] }], [0.85, { tete: [0, 0, 0] }]] };
export const TOQUER = { dur: 0.8, cles: [[0.2, { torse: [0.06, 0.18, 0], brasD: [-1.25, 0, 0.1], avantD: [-1.45, 0, 0], mainD: [-0.2, 0, 0] }], [0.3, { avantD: [-0.85, 0, 0], mainD: [0.15, 0, 0] }], [0.42, { avantD: [-1.4, 0, 0] }], [0.52, { avantD: [-0.85, 0, 0] }], [0.63, { avantD: [-1.35, 0, 0] }], [0.73, { avantD: [-0.85, 0, 0] }]] };

// Les petits gestes des dialogues, par nom
const bras = (x, z, a, az = 0) => ({ brasD: [x, 0, -z], avantD: [a, 0, -az], brasG: [x, 0, z], avantG: [a, 0, az] });
export const GESTES = {
  hoche: HOCHER, langue: { dur: 1.1, cles: [[0.25, { tete: [-0.12, 0.25, 0.22], torse: [0.16, 0, 0] }], [0.7, { tete: [-0.15, 0.25, 0.24] }]] },
  leve: { dur: 1.3, cles: [[0.25, { ...bras(-2.5, 0.5, -0.5), tete: [-0.3, 0, 0] }], [0.65, bras(-2.4, 0.55, -0.6)]] },
  non: { dur: 1.3, cles: [[0.15, { tete: [0.1, 0.4, 0] }], [0.35, { tete: [0.1, -0.4, 0] }], [0.55, { tete: [0.1, 0.35, 0] }], [0.75, { tete: [0.1, -0.25, 0] }]] },
  hausse: { dur: 1.1, cles: [[0.3, { ...bras(-0.35, 0.55, -1.3, 0.7), tete: [0, 0, 0.2] }], [0.6, bras(-0.35, 0.55, -1.3, 0.7)]] },
  montre: { dur: 1.7, cles: [[0.25, { brasD: [-1.5, 0, 0.05], avantD: [-0.1, 0, 0] }], [0.75, { brasD: [-1.48, 0, 0.05], avantD: [-0.12, 0, 0] }]] },
  main: { dur: 2.4, cles: [[0.25, { brasD: [-1.0, 0, 0.1], avantD: [-0.45, 0, 0], torse: [0.35, 0, 0] }], [0.8, { brasD: [-0.95, 0, 0.1], avantD: [-0.5, 0, 0], torse: [0.35, 0, 0] }]] },
  tend: { dur: 1.6, cles: [[0.35, { brasD: [-1.35, 0, 0], avantD: [-0.15, 0, 0] }], [0.7, { brasD: [-1.25, 0, 0], avantD: [-0.2, 0, 0] }]] },
  borde: { dur: 1.8, cles: [[0.3, { torse: [0.5, 0, 0], ...bras(-1.0, 0.1, -0.3) }], [0.6, { torse: [0.45, 0.2, 0], ...bras(-0.9, 0.2, -0.4) }]] },
  baisse: { dur: 2.6, cles: [[0.2, { tete: [0.5, 0, 0], cou: [0.15, 0, 0] }], [0.8, { tete: [0.5, 0, 0], cou: [0.15, 0, 0] }]] },
  remue: { dur: 1.8, cles: [[0.2, { brasD: [-0.8, 0, 0.1], avantD: [-1.0, 0, 0] }], [0.4, { avantD: [-1.15, 0, 0.3] }], [0.6, { avantD: [-0.95, 0, -0.1] }], [0.8, { avantD: [-1.15, 0, 0.3] }]] },
  prend: RAMASSER, pince: { dur: 1.2, cles: [[0.3, { brasD: [-1.5, 0, 0.1], avantD: [-0.6, 0, 0.1] }], [0.6, { brasD: [-1.5, 0.15, 0.15], avantD: [-0.75, 0, 0.1] }]] },
  danse: { dur: 2.6, cles: [[0.18, { ...bras(-0.5, 0.7, -0.9), bassin: [0, 0.5, 0.1], cuisseG: [-0.4, 0, 0], tibiaG: [0.6, 0, 0] }], [0.4, { ...bras(-0.7, 0.8, -0.7), bassin: [0, -0.5, -0.1], cuisseG: [0, 0, 0], tibiaG: [0, 0, 0], cuisseD: [-0.4, 0, 0], tibiaD: [0.6, 0, 0] }], [0.62, { bassin: [0, 0.5, 0.1], cuisseD: [0, 0, 0], tibiaD: [0, 0, 0] }], [0.8, { bassin: [0, 0, 0] }]] },
  torchon: { dur: 0.9, cles: [[0.25, { brasD: [-2.2, 0, -0.4], avantD: [-1.2, 0, 0] }], [0.45, { brasD: [-1.1, 0, 0.2], avantD: [-0.1, 0, 0], torse: [0.2, 0.3, 0] }]] },
  souffle: { dur: 0.9, cles: [[0.35, { torse: [0.4, 0, 0], tete: [0.05, 0, 0], brasD: [-1.0, 0, 0.35], avantD: [-1.3, 0, 0] }], [0.65, { torse: [0.5, 0, 0], tete: [-0.12, 0, 0] }]] },
  pousse: { dur: 0.95, cles: [[0.3, { ...bras(-1.35, 0, -0.9), torse: [0.02, 0, 0] }], [0.6, { ...bras(-1.45, 0, -0.1), torse: [0.26, 0, 0] }]] },
  sale: { dur: 1.2, cles: [[0.2, { brasD: [-1.35, 0, 0.1], avantD: [-0.7, 0, 0] }], [0.35, { avantD: [-0.95, 0, 0.25] }], [0.5, { avantD: [-0.65, 0, -0.1] }], [0.65, { avantD: [-0.95, 0, 0.25] }], [0.8, { avantD: [-0.65, 0, 0] }]] },
  goute: { dur: 1.5, cles: [[0.25, { brasD: [-0.95, 0, 0.1], avantD: [-0.9, 0, 0], torse: [0.2, 0, 0] }], [0.5, { brasD: [-0.95, 0, 0.35], avantD: [-2.1, 0, 0.2], torse: [0.05, 0, 0], tete: [0.1, 0, 0] }], [0.8, { brasD: [-0.9, 0, 0.3], avantD: [-1.9, 0, 0.2], tete: [-0.18, 0, 0] }]] },
  grimace: { dur: 1.6, cles: [[0.2, { tete: [0.12, 0.45, 0.2], torse: [-0.1, 0, 0], ...bras(-0.5, 0.2, -1.5, 0.3) }], [0.45, { tete: [0.15, -0.35, 0.1] }], [0.7, { tete: [0.12, 0.3, 0.2] }]] },
  epaule: { dur: 1.5, cles: [[0.25, { brasD: [-1.35, 0, 0.1], avantD: [-0.35, 0, 0], torse: [0.1, 0.25, 0] }], [0.4, { avantD: [-0.55, 0, 0] }], [0.55, { avantD: [-0.3, 0, 0] }], [0.7, { avantD: [-0.55, 0, 0] }]] },
  dormeur: { dur: 2.6, cles: [[0.18, { ...bras(-1.6, -0.35, -2.0, -0.25), tete: [0.25, 0, 0.45], torse: [0.06, 0, 0.1] }], [0.45, { tete: [0.12, 0, 0.48], torse: [-0.06, 0, 0.1] }], [0.7, { tete: [0.28, 0, 0.45], torse: [0.08, 0, 0.1] }]] },
  sursaute: { dur: 1.2, cles: [[0.12, { ...bras(-1.25, 0.35, -1.6, 0.3), torse: [-0.22, 0, 0], tete: [-0.2, 0, 0], by: 0.03 }], [0.6, { ...bras(-1.15, 0.2, -1.8, 0), torse: [-0.1, 0, 0] }]] },
  compte: { dur: 2.4, cles: [[0.15, { brasG: [-0.95, 0, 0], avantG: [-0.9, 0, -0.2], brasD: [-0.95, 0, 0.1], avantD: [-0.95, 0, 0.2], tete: [0.3, 0, 0] }], [0.3, { avantD: [-1.1, 0, 0.3] }], [0.45, { avantD: [-0.9, 0, 0.2] }], [0.6, { avantD: [-1.1, 0, 0.3] }], [0.75, { avantD: [-0.9, 0, 0.2] }]] },
  rit: { dur: 1.5, cles: [[0.18, { tete: [-0.3, 0, 0.08], torse: [-0.1, 0, 0] }], [0.34, { torse: [0.1, 0, 0] }], [0.5, { tete: [-0.25, 0, 0.08], torse: [-0.06, 0, 0] }], [0.68, { torse: [0.08, 0, 0] }]] },
  pieds: { dur: 3.2, cles: [[0.15, { cuisseG: [-0.7, 0, 0], tibiaG: [0.75, 0, 0], tete: [0.35, 0, 0] }], [0.45, { cuisseG: [-0.7, 0, 0], tibiaG: [0.75, 0, 0] }], [0.58, { cuisseG: [0, 0, 0], tibiaG: [0.05, 0, 0], cuisseD: [-0.7, 0, 0], tibiaD: [0.75, 0, 0] }], [0.85, { cuisseD: [-0.7, 0, 0], tibiaD: [0.75, 0, 0] }]] },
  chuchote: { dur: 3, cles: [[0.15, { torse: [0.2, 0.2, 0.1], tete: [0.05, 0.3, 0.1], brasD: [-1.2, 0, 0.3], avantD: [-2.05, 0, 0.1] }], [0.8, { torse: [0.2, 0.2, 0.1], tete: [0.08, 0.35, 0.1], brasD: [-1.2, 0, 0.3], avantD: [-2.0, 0, 0.1] }]] },
  balaie: { dur: 0.62, arme: 1, deux: 1, cles: [[0.25, { torse: [0.3, 0.42, 0], brasD: [-0.75, 0, -0.35], avantD: [-0.5, 0, 0], brasG: [-0.95, 0, 0.1], avantG: [-0.7, 0, 0] }], [0.65, { torse: [0.32, -0.4, 0], brasD: [-0.85, 0, 0.4], avantD: [-0.3, 0, 0], brasG: [-0.75, 0, 0.45], avantG: [-0.8, 0, 0] }]] },
  pose: { dur: 0.7, cles: [[0.4, { torse: [0.3, 0, 0], tete: [0.15, 0, 0], brasD: [-0.95, 0, 0.05], avantD: [-0.35, 0, 0] }], [0.6, { torse: [0.28, 0, 0], brasD: [-0.95, 0, 0.05] }]] },
  croise: { dur: 3, cles: [[0.12, { ...bras(-0.62, -0.28, -1.75, -0.85), torse: [-0.05, 0, 0] }], [0.88, { ...bras(-0.62, -0.28, -1.75, -0.85), torse: [-0.05, 0, 0] }]] },
  pique: { dur: 0.9, cles: [[0.3, { brasD: [-0.9, 0, 0], avantD: [-1.7, 0, 0] }], [0.5, { brasD: [-1.45, 0, 0.05], avantD: [-0.1, 0, 0], torse: [0.16, 0.2, 0] }], [0.72, { brasD: [-1.0, 0, 0], avantD: [-1.3, 0, 0] }]] },
  cache: { dur: 2, cles: [[0.2, { brasD: [0.55, 0, -0.1], avantD: [-0.75, 0, 0.7], brasG: [0.55, 0, 0.1], avantG: [-0.75, 0, -0.7], tete: [0.18, 0.25, 0] }], [0.8, { tete: [0.2, -0.2, 0] }]] },
  soupire: { dur: 2, cles: [[0.3, { torse: [-0.14, 0, 0], tete: [-0.16, 0, 0], ...bras(-0.05, 0.16, -0.2), by: 0.015 }], [0.62, { torse: [0.2, 0, 0], tete: [0.28, 0, 0], ...bras(0.05, 0.05, -0.1), by: -0.02 }], [0.85, { torse: [0.16, 0, 0], tete: [0.24, 0, 0] }]] },
  tape: { dur: 1.2, cles: [[0.2, { brasD: [-1.1, 0, 0.3], avantD: [-1.5, 0, 0] }], [0.36, { brasD: [-0.95, 0, 0.35], avantD: [-0.9, 0, 0] }], [0.5, { avantD: [-1.4, 0, 0] }], [0.64, { avantD: [-0.9, 0, 0] }], [0.8, { avantD: [-1.3, 0, 0] }]] },
  secoue: { dur: 1.2, cles: [[0.15, { ...bras(-1.0, 0.1, -0.7) }], [0.3, { ...bras(-0.7, 0.15, -1.1) }], [0.45, { ...bras(-1.05, 0.1, -0.6) }], [0.6, { ...bras(-0.7, 0.15, -1.1) }], [0.75, { ...bras(-1.0, 0.1, -0.7) }]] },
  refuse: { dur: 1.5, cles: [[0.2, { brasD: [-1.3, 0, 0.1], avantD: [-0.75, 0, 0], mainD: [-0.9, 0, 0], tete: [0, 0.35, 0], torse: [-0.08, 0, 0] }], [0.45, { tete: [0, -0.35, 0] }], [0.7, { brasD: [-1.3, 0, 0.1], avantD: [-0.75, 0, 0], tete: [0, 0.3, 0] }]] },
  etire: { dur: 2.6, cles: [[0.3, { ...bras(-2.9, 0.25, -0.35), torse: [-0.26, 0, 0], tete: [-0.3, 0, 0], by: 0.02 }], [0.55, { ...bras(-2.85, 0.35, -0.2), torse: [-0.28, 0, 0.12] }], [0.78, { brasD: [0.4, 0, -0.25], avantD: [-1.3, 0, 0.6], torse: [-0.16, 0, 0] }]] },
  toise: { dur: 2.2, cles: [[0.25, { tete: [0.42, 0.08, 0], torse: [-0.06, 0, 0], brasD: [0.1, 0, -0.55], avantD: [-1.25, 0, 0.9], brasG: [0.1, 0, 0.55], avantG: [-1.25, 0, -0.9] }], [0.7, { tete: [-0.12, -0.05, 0.06] }]] },
  pouce: { dur: 1.7, cles: [[0.25, { brasD: [-1.1, 0, 0.05], avantD: [-1.0, 0, 0], mainD: [0, 1.5, 0], tete: [0.06, 0, 0.1] }], [0.75, { brasD: [-1.1, 0, 0.05], avantD: [-1.0, 0, 0], mainD: [0, 1.5, 0] }]] },
  plie: { dur: 1.7, cles: [[0.25, { ...bras(-0.8, 0.1, -1.5, 0.2), tete: [0.3, 0, 0] }], [0.45, { ...bras(-0.9, -0.1, -1.3, -0.3) }], [0.65, { ...bras(-0.8, 0.1, -1.5, 0.2) }], [0.82, { ...bras(-0.85, -0.1, -1.4, -0.3) }]] },
  tate: { dur: 1.6, cles: [[0.25, { brasD: [-0.35, 0, 0.1], avantD: [-1.2, 0, 0.4], tete: [0.4, -0.2, 0] }], [0.5, { brasG: [-0.35, 0, -0.1], avantG: [-1.2, 0, -0.4], tete: [0.4, 0.2, 0] }], [0.75, { brasD: [0.1, 0, 0], avantD: [-0.6, 0, 0.2] }]] },
  garde: { dur: 1.8, cles: [[0.2, GARDE], [0.8, GARDE]] },
  penche: { dur: 2.2, cles: [[0.25, { torse: [0.55, 0, 0], tete: [0.2, 0, 0], ...bras(-0.5, 0.05, -0.6), bassin: [0.15, 0, 0] }], [0.78, { torse: [0.55, 0, 0], tete: [0.15, 0, 0], bassin: [0.15, 0, 0] }]] },
  signe: { dur: 1.5, cles: [[0.18, { brasD: [-2.5, 0, -0.35], avantD: [-0.5, 0, 0] }], [0.34, { brasD: [-2.5, 0, -0.6], avantD: [-0.5, 0, -0.35] }], [0.5, { brasD: [-2.5, 0, -0.25], avantD: [-0.5, 0, 0.25] }], [0.66, { brasD: [-2.5, 0, -0.6], avantD: [-0.5, 0, -0.35] }], [0.82, { brasD: [-2.4, 0, -0.3] }]] },
  ciel: { dur: 2.6, cles: [[0.2, { tete: [-0.6, 0, 0], cou: [-0.2, 0, 0], torse: [-0.12, 0, 0] }], [0.4, { brasD: [-2.35, 0, 0], avantD: [-0.1, 0, 0] }], [0.8, { tete: [-0.6, 0, 0], cou: [-0.2, 0, 0], brasD: [-2.3, 0, 0], avantD: [-0.12, 0, 0] }]] },
  crie: { dur: 1.4, cles: [[0.2, { brasD: [-1.35, 0, 0.35], avantD: [-2.0, 0, 0.1], brasG: [-1.35, 0, -0.35], avantG: [-2.0, 0, -0.1], tete: [-0.15, 0, 0], torse: [-0.08, 0, 0] }], [0.45, { torse: [0.18, 0, 0] }], [0.8, { torse: [0.12, 0, 0] }]] },
  redresse: { dur: 1.7, cles: [[0.25, { torse: [0.4, 0, 0], tete: [0.25, 0, 0] }], [0.6, { torse: [-0.16, 0, 0], tete: [-0.12, 0, 0], brasD: [0.35, 0, -0.3], avantD: [-1.25, 0, 0.7] }], [0.82, { torse: [-0.08, 0, 0] }]] },
  trace: { dur: 2.4, cles: [[0.15, { torse: [0.5, 0, 0], brasD: [-0.95, 0, 0.1], avantD: [-0.2, 0, 0], tete: [0.25, 0, 0], bassin: [0.12, 0, 0] }], [0.35, { brasD: [-0.75, 0, 0.3] }], [0.55, { brasD: [-1.0, 0, -0.1] }], [0.75, { brasD: [-0.75, 0, 0.25], torse: [0.5, 0, 0] }]] },
  supplie: { dur: 1.8, cles: [[0.2, { brasD: [-1.0, 0, 0.42], avantD: [-1.65, 0, 0.2], brasG: [-1.0, 0, -0.42], avantG: [-1.65, 0, -0.2], torse: [0.16, 0, 0], tete: [-0.1, 0, 0.15] }], [0.8, { torse: [0.18, 0, 0], tete: [-0.1, 0, 0.15] }]] },
  jette: { dur: 1, cles: [[0.28, { brasD: [-0.35, 0, -0.1], avantD: [-1.5, 0, 0], torse: [0.05, -0.2, 0] }], [0.5, { brasD: [-1.2, 0, -0.25], avantD: [-0.15, 0, 0], torse: [0.14, 0.2, 0] }]] },
  sourit: { dur: 1.4, cles: [[0.3, { tete: [0.06, 0, 0.16] }], [0.7, { tete: [0.06, 0, 0.16] }]] },
};

export const POINGS = [JAB, DIRECT, CROCHET_G, inverser(CROCHET_G), UPPERCUT_G], LAMES = [TAILLE, REVERS, FAUCHE, FENDU];
export { GARDE, GARDE_ARME };

const lis = u => u * u * (3 - 2 * u), fuse = u => 1 - (1 - u) ** 3;
// Mélange la pose courante B (tableau de vecteurs par os) vers le geste g à l'instant u (0-1). Renvoie [by, bz].
export function appliquer(g, u, B, I, jambes, by, bz) {
  const c = g.cles; let i = 0; while (i < c.length && u > c[i][0]) i++;
  const lire = (k, n) => { for (let j = k; j >= 0; j--) if (c[j] && c[j][1][n] !== undefined) return c[j][1][n]; return null; }; // une clé muette garde la précédente
  const t0 = i ? c[i - 1][0] : 0, t1 = i < c.length ? c[i][0] : 1, f = (u - t0) / (t1 - t0), k = i === 1 ? fuse(f) : lis(f); // l'armé est souple, la frappe fuse
  const noms = new Set(c.flatMap(q => Object.keys(q[1])));
  for (const n of noms) {
    const a = i ? lire(i - 1, n) : null, b = i < c.length ? lire(i, n) : null;
    if (n === 'by' || n === 'bz') { const r = n === 'by' ? by : bz, v = (a ?? r) + ((b ?? r) - (a ?? r)) * k; if (n === 'by') by = v; else bz = v; continue; }
    if (!jambes && /cuisse|tibia|pied/.test(n)) continue;
    const o = B[I[n]], x = a || [o.x, o.y, o.z], y = b || [o.x, o.y, o.z]; o.set(x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k);
  }
  return [by, bz];
}
