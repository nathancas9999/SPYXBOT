// Construit un étage à partir des données de shared/maps.js.
import * as THREE from 'three';
import { Assembleur } from './modeles/formes.js';
import { M, matiere } from './modeles/matieres.js';
import { Humain } from './modeles/humains.js';
import { HAUTEUR as H, PORTE_H, layoutMap } from 'shared/maps.js';
import { CAST } from './persos.js';
import { matiereCuite, solPoli } from './rendu.js';
import { Exterieur } from './ville.js';

const std = o => new THREE.MeshStandardMaterial(o);
const OR = { c: '#c79a4a', m: M.METAL }, NOIR = { c: '#2a2a2e', m: M.METAL }, INOX = { c: '#c4c6c8', m: M.METAL }, BOIS = { c: '#7a5436', m: M.BOISH }, SOMBRE = { c: '#4a3122', m: M.BOISH }, MARBRE = { c: '#d9d4ca', m: M.PEAU }, TERRE = { c: '#a8643f', m: M.CREPI }, PIERRE = { c: '#a8977c', m: M.PIERRE };

function toile(w, h, dessin) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dessin(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function alea(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const TABLEAUX = [
  (g, w, h) => { // colline au couchant
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#2b3f63'); d.addColorStop(.55, '#e2895a'); d.addColorStop(1, '#f1c77c'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff0c4'; g.beginPath(); g.arc(w * .64, h * .5, h * .11, 0, 7); g.fill();
    ['#7a4a55', '#4d3547', '#2a2333'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, h * (.6 + i * .12) - Math.sin(x * (.012 + i * .004) + i * 2) * h * .08); g.lineTo(w, h); g.fill(); });
  },
  (g, w, h) => { // grand format géométrique
    g.fillStyle = '#e8dcc3'; g.fillRect(0, 0, w, h); const r = alea(77), c = ['#c0392b', '#20435c', '#e0a030', '#1d1d22', '#5d8a7c'];
    for (let i = 0; i < 15; i++) { g.fillStyle = c[i % 5]; g.globalAlpha = .88; g.beginPath(); if (i % 3) { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 3); g.fillRect(-w * .08, -h * .03, w * (.1 + r() * .25), h * .07); g.restore(); } else { g.arc(r() * w, r() * h, h * (.05 + r() * .16), 0, 7); g.fill(); } } g.globalAlpha = 1;
  },
  (g, w, h) => { // barque sur la mer, la nuit
    g.fillStyle = '#12263a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e9e4cc'; g.beginPath(); g.arc(w * .3, h * .28, h * .1, 0, 7); g.fill(); const r = alea(9);
    for (let i = 0; i < 190; i++) { const y = h * (.52 + r() * .48); g.strokeStyle = `rgba(${90 + r() * 90},${150 + r() * 60},180,.5)`; g.lineWidth = 2; const x = r() * w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + r() * 46, y); g.stroke(); }
    g.fillStyle = '#6d3a26'; g.beginPath(); g.ellipse(w * .65, h * .64, w * .13, h * .06, 0, 0, Math.PI); g.fill(); g.fillStyle = '#efe6d2'; g.beginPath(); g.moveTo(w * .65, h * .3); g.lineTo(w * .65, h * .61); g.lineTo(w * .77, h * .61); g.fill();
  },
  (g, w, h) => { // portrait en clair-obscur
    const d = g.createRadialGradient(w * .42, h * .4, 10, w * .5, h * .5, w * .6); d.addColorStop(0, '#7a5a35'); d.addColorStop(1, '#120d0a'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1416'; g.beginPath(); g.ellipse(w * .5, h * 1.05, w * .27, h * .5, 0, 0, 7); g.fill(); g.fillStyle = '#e8dcc6'; g.beginPath(); g.ellipse(w * .5, h * .63, w * .1, h * .07, 0, 0, 7); g.fill();
    const f = g.createLinearGradient(w * .4, 0, w * .6, 0); f.addColorStop(0, '#e6b48a'); f.addColorStop(.55, '#b57a52'); f.addColorStop(1, '#4b2c1e'); g.fillStyle = f; g.beginPath(); g.ellipse(w * .5, h * .4, w * .075, h * .17, 0, 0, 7); g.fill(); g.fillStyle = '#2a1810'; g.beginPath(); g.ellipse(w * .505, h * .27, w * .088, h * .1, 0, Math.PI, 0); g.fill(); g.beginPath(); g.ellipse(w * .57, h * .38, w * .025, h * .16, 0, 0, 7); g.fill();
    g.fillStyle = '#2b1710'; for (const x of [.475, .522]) { g.beginPath(); g.ellipse(w * x, h * .385, 5, 3, 0, 0, 7); g.fill(); } g.fillStyle = '#8e3a30'; g.fillRect(w * .482, h * .485, 18, 3);
  },
  (g, w, h) => { // champs de couleur
    for (const [y, l, c] of [[0, 1, '#5a1a1c'], [.07, .4, '#d9532c'], [.52, .14, '#e8a23a'], [.7, .24, '#2a1020']]) { g.fillStyle = c; if (l === 1) g.fillRect(0, 0, w, h); else { g.shadowColor = c; g.shadowBlur = 24; g.fillRect(w * .07, h * y, w * .86, h * l); g.shadowBlur = 0; } }
    const r = alea(12); for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? 'rgba(255,220,180,.05)' : 'rgba(0,0,0,.06)'; g.fillRect(r() * w, r() * h, 20 + r() * 60, 1.5); }
  },
  (g, w, h) => { // nymphéas
    g.fillStyle = '#2c5561'; g.fillRect(0, 0, w, h); const r = alea(23); for (let i = 0; i < 2600; i++) { const y = r() * h, x = r() * w, c = [[46, 96, 104], [74, 122, 104], [98, 108, 150], [38, 70, 92], [150, 160, 150]][(r() * 5) | 0]; g.fillStyle = `rgba(${c},.42)`; g.beginPath(); g.ellipse(x, y, 5 + r() * 16, 2 + r() * 4, r() * .5 - .25, 0, 7); g.fill(); }
    for (let i = 0; i < 34; i++) { const y = h * (.2 + r() * .75), x = r() * w; g.fillStyle = '#6f9a5a'; g.beginPath(); g.ellipse(x, y, 16 + r() * 16, 5 + r() * 4, 0, 0, 7); g.fill(); g.fillStyle = r() < .6 ? '#f0b6c4' : '#fbf0e4'; g.beginPath(); g.ellipse(x, y - 4, 6, 4, 0, 0, 7); g.fill(); }
  },
];
const cadran = () => toile(256, 256, g => {
  g.fillStyle = '#f4ecd8'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#2a2320';
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, r = i % 5 ? 112 : 98; g.lineWidth = i % 5 ? 2 : 7; g.beginPath(); g.moveTo(128 + Math.sin(a) * r, 128 - Math.cos(a) * r); g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.stroke(); }
});


// Réunit des géométries en une seule, d'une couleur de pierre unie
function unir(liste, c) {
  const P = [], N = [], I = [];
  for (const [g, m] of liste) { const h = new THREE.BufferGeometry(); h.setAttribute('position', g.attributes.position.clone()); h.setAttribute('normal', g.attributes.normal.clone()); h.applyMatrix4(m); const b = P.length / 3; for (const v of h.attributes.position.array) P.push(v); for (const v of h.attributes.normal.array) N.push(v); if (g.index) for (const i of g.index.array) I.push(b + i); else for (let i = 0; i < g.attributes.position.count; i++) I.push(b + i); }
  const g = new THREE.BufferGeometry(), n = P.length / 3, col = new Float32Array(P.length); for (let i = 0; i < n; i++) col.set(c, i * 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('couche', new THREE.BufferAttribute(new Float32Array(n).fill(M.PEAU), 1)); g.setIndex(I); return g;
}
// Un habitant figé dans la pierre : la pose est appliquée au squelette, puis cuite dans le maillage
const statues = {};
function sculpture(i, pose, c = [.66, .62, .55]) {
  const cle = i + JSON.stringify(pose); if (statues[cle]) return statues[cle].clone();
  const h = new Humain(CAST[i]); h.geste = { dur: 1, cles: [[.3, pose], [.7, pose]] }; h.coupDur = 1; for (let k = 0; k < 40; k++) { h.coup = h.t + .05 - .5; h.animer(.05, { v: 0, etat: '' }); }
  h.groupe.updateMatrixWorld(true); const L = [], v = new THREE.Vector3(), p = h.peau.geometry.clone(), q = p.attributes.position.clone();
  for (let k = 0; k < q.count; k++) { h.peau.getVertexPosition(k, v); q.setXYZ(k, v.x, v.y, v.z); } p.setAttribute('position', q); p.computeVertexNormals(); L.push([p, h.peau.matrixWorld]);
  for (const m of [h.tete, ...h.mains.map(x => x.m), ...h.yeux.map(y => y.o)]) L.push([m.geometry, m.matrixWorld]);
  return (statues[cle] = unir(L, c)).clone();
}

// Chaque recette : A assemble les volumes, X ajoute une pièce spéciale (lumineuse, transparente, mobile).
const pied = (A, l, d, h, o, e = .06) => { for (const x of [-1, 1]) for (const z of [-1, 1]) A.boite(e, h, e, { ...o, x: x * (l / 2 - e), y: h / 2, z: z * (d / 2 - e) }); };
const chaise = (A, x, z, r) => { A.placer(x, 0, z, r); A.boite(.48, .07, .46, { c: '#22282b', m: M.TISSU, y: .47 }); A.boite(.44, .5, .05, { c: '#22282b', m: M.TISSU, y: .82, z: -.23, rx: -.12 }); A.tube(.025, .025, .34, { ...INOX, y: .28 }); for (let i = 0; i < 5; i++) A.barre([0, .1, 0], [Math.sin(i * 1.257) * .28, .04, Math.cos(i * 1.257) * .28], .02, .015, NOIR); A.placer(0, 0, 0); };
const RECETTES = {
  statue(A, X, p) {
    A.boite(.9, .12, .9, { ...MARBRE, y: .06 }); A.boite(.62, .86, .62, { ...MARBRE, c: '#6f7a78', y: .55 }); A.boite(.76, .08, .76, { ...MARBRE, y: 1.02 }); A.tube(.13, .19, .14, { ...MARBRE, y: 1.13, seg: 20 });
    X.buste(p.index);
  },
  clock(A, X) { A.tube(.45, .45, .09, { ...OR, y: 2.15, rx: Math.PI / 2, seg: 40 }); X.horloge(); },
  vitrine(A, X) {
    A.boite(1.6, .8, .8, { ...SOMBRE, y: .4 }); A.boite(1.5, .03, .7, { c: '#7c2f32', m: M.TISSU, y: .82 }); X.verre(1.5, .5, .7, { y: 1.07 });
    A.tour([[.001, 0], [.09, 0], [.13, .1], [.05, .22], [.09, .3]], { ...TERRE, x: -.45, y: .84 }); A.tour([[.12, 0], [.15, .1], [.13, .11]], { ...OR, y: .84 }); for (let i = 0; i < 6; i++) A.ajouter(new THREE.ConeGeometry(.025, .09, 5), { ...OR, x: Math.sin(i * 1.047) * .14, z: Math.cos(i * 1.047) * .14, y: .98 }); A.boule(.12, { x: .45, y: .95, c: '#4aa08f', m: M.METAL });
  },
  bookshelf(A) {
    const r = alea(31), c = ['#7c2f32', '#29465a', '#4d6048', '#b08a45', '#5a3a52', '#ddd2b8']; A.boite(2.2, 2.4, .05, { ...SOMBRE, y: 1.2, z: -.2 }); for (const x of [-1.07, 0, 1.07]) A.boite(.06, 2.4, .45, { ...BOIS, x, y: 1.2 });
    for (let j = 0; j < 6; j++) { const y = .05 + j * .46; A.boite(2.2, .05, .45, { ...BOIS, y }); if (j < 5) for (let x = -1; x < .98;) { const l = .035 + r() * .045, h = .26 + r() * .12; if (Math.abs(x) > .05 && r() > .1) A.boite(l, h, .26, { x: x + l / 2, y: y + .025 + h / 2, z: .02, c: c[(r() * 6) | 0], m: M.CUIR }); x += l + .004; } }
  },
  bar(A, X) {
    A.boite(2.4, 1, .5, { ...SOMBRE, y: .5 }); A.boite(2.6, .07, .7, { ...MARBRE, c: '#3a4a48', y: 1.04 }); A.tube(.02, .02, 2.4, { ...OR, y: .2, z: .32, rz: Math.PI / 2 });
    for (let i = 0; i < 7; i++) X.bouteille(-1.05 + i * .17, 1.08, -.18, ['#3f8f5a', '#c8742f', '#8fc4d6', '#a22f3d'][i % 4]); for (let i = 0; i < 4; i++) A.tour([[.001, 0], [.04, 0], [.008, .01], [.008, .09], [.045, .12], [.04, .19]], { ...MARBRE, x: .35 + i * .2, y: 1.08, z: .05 });
  },
  coffee(A, X) { A.boite(1.4, .9, .6, { ...BOIS, y: .45 }); A.boite(1.45, .05, .62, { ...MARBRE, y: .92 }); A.boite(.5, .48, .4, { c: '#b5b2ae', m: M.METAL, x: -.3, y: 1.19, z: -.05 }); A.boite(.4, .06, .3, { ...NOIR, x: -.3, y: 1.0, z: .18 }); A.tube(.02, .02, .12, { ...NOIR, x: -.3, y: 1.16, z: .2 }); X.lampe(.06, .03, .02, 0x57e08a, { x: -.42, y: 1.33, z: .16 }); for (let i = 0; i < 4; i++) A.tube(.04, .032, .08, { ...MARBRE, x: .2 + (i % 2) * .13, y: .99, z: i > 1 ? .12 : -.05 }); },
  piano(A) {
    const n = { c: '#1c1a1c', m: M.METAL }; A.boite(1.55, .3, .9, { ...n, y: .85, z: .15 }); A.tube(.72, .72, .3, { ...n, y: .85, z: -.05, seg: 32 }); A.boite(1.4, .03, 1.1, { ...n, y: 1.38, x: -.2, z: -.2, rz: .55 }); A.barre([.45, 1, -.2], [.18, 1.5, -.2], .012, .012, OR); A.boite(1.4, .08, .28, { ...n, y: .76, z: .66 });
    for (let i = 0; i < 28; i++) { A.boite(.042, .025, .19, { c: '#f3eee2', m: M.PEAU, x: -.6 + i * .0445, y: .815, z: .68 }); if (![2, 6].includes(i % 7)) A.boite(.022, .03, .11, { ...n, x: -.578 + i * .0445, y: .835, z: .64 }); } for (const [x, z] of [[-.6, .5], [.6, .5], [0, -.55]]) A.tube(.05, .035, .72, { ...n, x, y: .36, z });
  },
  globe(A, X) { A.tube(.05, .05, .5, { ...SOMBRE, y: .3 }); for (let i = 0; i < 3; i++) A.barre([0, .28, 0], [Math.sin(i * 2.09) * .36, .02, Math.cos(i * 2.09) * .36], .035, .03, SOMBRE); A.ajouter(new THREE.TorusGeometry(.4, .025, 8, 40), { ...OR, y: 1 }); X.globe(); },
  fireplace(A, X) {
    A.boite(.36, 1.15, .5, { ...MARBRE, m: M.PIERRE, x: -.77, y: .57 }); A.boite(.36, 1.15, .5, { ...MARBRE, m: M.PIERRE, x: .77, y: .57 }); A.boite(2.05, .16, .58, { ...MARBRE, y: 1.2 }); A.boite(1.3, 1.95, .34, { ...MARBRE, m: M.PIERRE, y: 2.25, z: -.08 }); A.boite(1.2, 1.15, .06, { c: '#191513', m: M.PIERRE, y: .57, z: -.2 });
    for (let i = 0; i < 4; i++) A.barre([-.35, .1 + (i % 2) * .09, -.05 + i * .05], [.35, .12 + (i > 1) * .08, .1 - i * .05], .055, .05, { c: '#5a3a24', m: M.ECORCE }); X.feu(); for (const s of [-1, 1]) A.tour([[.001, 0], [.08, 0], [.03, .05], [.03, .2], [.05, .22]], { ...OR, x: s * .75, y: 1.28 });
  },
  aquarium(A, X) { A.boite(1.8, .75, .6, { ...SOMBRE, y: .37 }); for (const y of [.78, 1.52]) A.boite(1.8, .05, .6, { ...NOIR, y }); A.boite(1.7, .07, .5, { c: '#d0b98a', m: M.SABLE, y: .83 }); for (let i = 0; i < 9; i++) A.tube(.008, .022, .25 + (i % 3) * .12, { x: -.7 + i * .17, y: .98 + (i % 3) * .05, z: -.1 + (i % 2) * .2, c: '#4f9a55', m: M.PEAU }); X.poissons(); },
  telescope(A) { for (let i = 0; i < 3; i++) A.barre([0, 1.1, 0], [Math.sin(i * 2.09 + 1) * .34, 0, Math.cos(i * 2.09 + 1) * .34], .025, .02, SOMBRE); A.boule(.07, { ...OR, y: 1.14 }); A.barre([0, 1.12, .34], [0, 1.62, -.5], .055, .085, { ...OR, seg: 20 }); A.barre([0, 1.6, -.47], [0, 1.68, -.6], .1, .1, { ...NOIR, seg: 20 }); A.barre([0, 1.06, .44], [0, 1.12, .34], .035, .035, NOIR); },
  whiteboard(A, X) { X.plan(2, 1.15, toile(768, 440, (g, w, h) => { g.fillStyle = '#f4f6f5'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2458a6'; g.lineWidth = 5; g.strokeRect(70, 70, 160, 90); g.strokeRect(330, 70, 160, 90); g.beginPath(); g.moveTo(230, 115); g.lineTo(330, 115); g.stroke(); g.strokeStyle = '#c0392b'; g.beginPath(); g.ellipse(600, 115, 85, 58, 0, 0, 7); g.stroke(); g.beginPath(); g.moveTo(80, 370); g.bezierCurveTo(220, 370, 260, 230, 420, 260); g.lineTo(690, 210); g.stroke(); g.fillStyle = '#222'; g.font = 'bold 34px sans-serif'; g.fillText('QUI EST', 90, 126); g.fillText('LE', 390, 126); g.fillText('BOT ?', 552, 126); }), { y: 1.65, z: .02 }); for (const s of [-1, 1]) { A.boite(.05, 1.25, .06, { ...NOIR, x: s * 1.02, y: 1.65 }); A.boite(2.1, .05, .06, { ...NOIR, y: 1.65 + s * .6 }); } A.boite(1.4, .03, .1, { ...NOIR, y: 1.03, z: .06 }); },
  printer(A, X) { A.boite(.9, .95, .7, { c: '#cfd2d2', m: M.PEAU, y: .48 }); A.boite(.86, .1, .66, { ...NOIR, y: 1.0 }); A.boite(.5, .03, .35, { c: '#f4f2ea', m: M.PEAU, y: .78, z: .4 }); X.lampe(.2, .02, .1, 0x5ac8ff, { x: .22, y: 1.06, z: .2 }); },
  plant(A) { A.tour([[.001, 0], [.2, 0], [.29, .42], [.25, .44]], { ...TERRE, seg: 22 }); A.tube(.24, .24, .02, { y: .4, c: '#3b2a1d', m: M.TERRE }); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = .1 + (i % 5) * .055, y = .75 + (i % 6) * .16; A.barre([0, .4, 0], [Math.sin(a) * r, y, Math.cos(a) * r], .012, .008, { c: '#54743f', m: M.PEAU }); A.boule(.17, { x: Math.sin(a) * (r + .1), y, z: Math.cos(a) * (r + .1), sx: .55, sy: .12, sz: 1.2, ry: a, rx: .5, c: i % 2 ? '#3f7a44' : '#5a9450', m: M.PEAU }); } },
  table(A) { A.boite(1.3, .06, .8, { ...BOIS, y: .42 }); pied(A, 1.3, .8, .4, SOMBRE); A.boite(.3, .03, .22, { c: '#7c2f32', m: M.CUIR, x: -.3, y: .47, ry: .3 }); A.tour([[.001, 0], [.1, 0], [.14, .08], [.12, .08]], { ...OR, x: .3, y: .45 }); },
  meeting(A) { A.boite(2.8, .07, 1.2, { ...BOIS, y: .75 }); for (const s of [-1, 1]) A.boite(.12, .72, .8, { ...NOIR, x: s * .95, y: .36 }); for (let i = 0; i < 4; i++) A.boite(.21, .012, .3, { c: '#efece2', m: M.PEAU, x: -1 + i * .66, y: .795, z: i % 2 ? .3 : -.3, ry: .15 * (i - 1) }); A.tour([[.001, 0], [.07, 0], [.09, .14], [.04, .22]], { c: '#8fb0b8', m: M.PEAU, y: .79 }); },
  bench(A) { A.boite(1.8, .08, .5, { ...BOIS, y: .45 }); pied(A, 1.8, .5, .43, NOIR); },
  painting(A, X, p) { const w = p.v === 1 ? 1.9 : 1.6, h = p.v === 1 ? 1.25 : 1.05; X.plan(w, h, this.tableaux[p.v || 0] ||= toile(768, 510, TABLEAUX[p.v || 0]), { y: 1.75, z: .02 }); for (const s of [-1, 1]) { A.boite(.1, h + .2, .09, { ...OR, x: s * (w / 2 + .05), y: 1.75 }); A.boite(w + .2, .1, .09, { ...OR, y: 1.75 + s * (h / 2 + .05) }); A.boite(.03, h + .06, .12, { ...SOMBRE, x: s * (w / 2 + .015), y: 1.75 }); } A.tube(.03, .03, .7, { ...OR, y: 1.75 + h / 2 + .27, z: .2, rz: Math.PI / 2 }); X.lampe(.6, .015, .03, 0xffd9a0, { y: 1.75 + h / 2 + .24, z: .2 }); X.halo(w, h); },
  colosse(A, X) { A.boite(1.5, .2, 1.5, { ...MARBRE, y: .1 }); A.boite(1.2, .75, 1.2, { ...MARBRE, c: '#4e5a58', y: .57 }); A.boite(1.36, .1, 1.36, { ...MARBRE, y: .99 }); A.boite(.6, .2, .03, { ...OR, y: .6, z: .61 }); X.statue(10, { brasD: [-2.5, 0, -.25], avantD: [-.35, 0, 0], brasG: [-.5, 0, .1], avantG: [-1.4, 0, -.6], tete: [-.2, -.35, 0], torse: [-.06, -.2, 0], cuisseG: [-.3, 0, .05], tibiaG: [.35, 0, 0] }, 1.04, 1.18); },
  dino(A) {
    A.boite(2.2, .28, 6.4, { ...SOMBRE, y: .14 }); A.boite(2.06, .04, 6.26, { c: '#b59a6a', m: M.SABLE, y: .3 }); const o = { c: '#d3c19c', m: M.PEAU }, E = t => [0, 1.75 + .55 * Math.sin(t * 2.6 - .5) + (t > .72 ? (t - .72) * 1.9 : 0), -2.95 + t * 5.1]; // une grande bête : la colonne d'abord, tout le reste s'y accroche
    let q = E(0); for (let i = 1; i <= 34; i++) { const t = i / 34, n = E(t), g = .025 + .075 * Math.sin(Math.min(1, t * 1.5) * 1.75); A.barre(q, n, g, g, { ...o, seg: 8 }); A.barre(n, [0, n[1] + g * 3.2, n[2] - .07], g * .5, g * .2, o); q = n; }
    for (let i = 0; i < 10; i++) { const t = .42 + i * .032, c = E(t), r = .52 * Math.sin(.8 + i * .2); for (const s of [-1, 1]) { let a = c; for (let k = 1; k <= 7; k++) { const w = k / 7 * 2.5, b = [s * Math.sin(w) * r, c[1] - (1 - Math.cos(w)) * r * .92, c[2] + k * .012]; A.barre(a, b, .03 - k * .002, .028 - k * .002, { ...o, seg: 6 }); a = b; } } }
    for (const s of [-1, 1]) { const h = [s * .2, 1.98, -.75]; A.boule(.17, { ...o, x: s * .13, y: 2.02, z: -.75, sx: .6, sz: 1.6 }); const g = [s * .36, 1.35, -.2 + s * .22], c = [s * .34, .72, -.72 + s * .3], t = [s * .36, .38, -.35 + s * .3]; A.barre(h, g, .085, .07, o); A.boule(.1, { ...o, x: g[0], y: g[1], z: g[2] }); A.barre(g, c, .06, .045, o); A.barre(c, t, .045, .045, o); for (let k = -1; k <= 1; k++) A.barre(t, [t[0] + k * .13, .34, t[2] + .34], .035, .012, o); A.barre([s * .28, 1.75, .95], [s * .34, 1.5, 1.1], .035, .028, o); A.barre([s * .34, 1.5, 1.1], [s * .3, 1.42, 1.32], .026, .015, o); }
    const [, y, z] = E(1); for (const s of [-1, 1]) { A.barre([s * .17, y + .02, z], [s * .07, y - .1, z + .82], .1, .06, o); A.barre([s * .17, y - .16, z + .02], [s * .06, y - .42, z + .72], .055, .035, o); for (let i = 0; i < 9; i++) { const u = i / 9; A.ajouter(new THREE.ConeGeometry(.018, .11, 6), { ...o, x: s * (.16 - u * .09), y: y - .16 - u * .05, z: z + .2 + u * .6, rx: Math.PI, c: '#efe6cf' }); A.ajouter(new THREE.ConeGeometry(.015, .08, 6), { ...o, x: s * (.15 - u * .09), y: y - .22 - u * .14, z: z + .18 + u * .5, c: '#efe6cf' }); } A.boule(.06, { x: s * .17, y: y + .1, z: z + .24, c: '#1a1512', m: M.PEAU }); } A.boule(.2, { ...o, y: y + .04, z: z + .05, sz: 1.2 });
    A.tube(.025, .025, 1.75, { ...NOIR, y: 1.15, z: .3 }); A.tube(.025, .025, 1.6, { ...NOIR, y: 1.05, z: -1.5 }); for (const s of [-1, 1]) for (const e of [-3, 0, 3]) A.tube(.025, .04, .7, { ...OR, x: s * 1.03, y: .63, z: e }); for (const s of [-1, 1]) A.barre([s * 1.03, .93, -3], [s * 1.03, .93, 3], .018, .018, { c: '#7c2f32', m: M.TISSU }); for (const s of [-1, 1]) A.barre([-1.03, .93, s * 3], [1.03, .93, s * 3], .018, .018, { c: '#7c2f32', m: M.TISSU });
  },
  sarcophage(A, X) { A.boite(1.3, .3, 2.6, { ...PIERRE, y: .15 }); A.boite(1.05, .42, 2.3, { ...PIERRE, c: '#8a744f', y: .5 }); const o = { ...OR, seg: 26, seg2: 18 }; A.boule(.42, { ...o, y: .78, z: .25, sy: .62, sz: 2.05 }); A.boule(.36, { ...o, y: .8, z: -.5, sy: .7, sz: 1.2 }); A.boule(.22, { ...o, y: 1.0, z: -.75, sy: .8, sz: 1.15 }); for (let i = 0; i < 9; i++) A.boite(.8 - Math.abs(i - 2) * .05, .035, .06, { c: i % 2 ? '#1f4f8a' : '#b5432c', m: M.PEAU, y: 1.03 - Math.max(0, i - 3) * .022, z: -.25 + i * .15 }); for (const s of [-1, 1]) { A.boite(.12, .1, .5, { c: '#1f4f8a', m: M.PEAU, x: s * .2, y: .98, z: -.62 }); A.barre([s * .34, .95, -.2], [-s * .1, 1.08, .02], .05, .04, OR); A.boule(.03, { x: s * .08, y: 1.17, z: -.82, c: '#0d0d10', m: M.PEAU }); } X.verre(1.24, 1.05, 2.54, { y: .83 }); },
  mobile(A, X, p) {
    A.boite(1.4, .14, 1.4, { ...MARBRE, y: .07 }); A.boite(1.1, .3, 1.1, { ...NOIR, y: .29 });
    if (p.v) for (let i = 0; i < 9; i++) { const m = X.metal(new THREE.TorusGeometry(.62 - i * .045, .035, 14, 72), 0xd8a23f, { y: 1.35 + i * .02 }, .16); m.rotation.set(i * .3, i * .42, 0); } else X.metal(new THREE.TorusKnotGeometry(.42, .13, 220, 28, 2, 3), 0xe4e8ec, { y: 1.32 }, .06);
  },
  accueil(A, X) { A.boite(3, 1.02, .5, { ...SOMBRE, y: .51, z: .15 }); A.boite(3.08, .06, .62, { ...MARBRE, y: 1.05, z: .15 }); A.boite(2.9, .05, .4, { ...BOIS, y: .76, z: -.22 }); X.lampe(2.8, .02, .02, 0xffc070, { y: .08, z: .41 }); for (let i = 0; i < 5; i++) A.boite(.18, .012, .26, { c: ['#c0392b', '#efece2', '#20435c'][i % 3], m: M.PEAU, x: -.9 + i * .22, y: 1.09, z: .1, ry: i * .3 }); X.ecran({ x: .8, y: 1.34, z: .12 }, 1, Math.PI); A.boite(.74, .45, .03, { ...NOIR, x: .8, y: 1.34, z: .14 }); A.boite(.05, .25, .05, { ...NOIR, x: .8, y: 1.14, z: .16 }); },
  baie() {},
  miroir(A, X) { X.miroir(.9, 1.9, { y: 1.3, z: .03 }); for (const s of [-1, 1]) { A.boite(.07, 2.04, .07, { ...OR, x: s * .485, y: 1.3 }); A.boite(1.04, .07, .07, { ...OR, y: 1.3 + s * .985 }); } },
  tele(A, X) { A.boite(2, 1.16, .07, { ...NOIR, y: 1.5 }); X.plan(1.93, 1.08, toile(512, 288, (g, w, h) => { const d = g.createLinearGradient(0, 0, w, h); d.addColorStop(0, '#0b1f3a'); d.addColorStop(1, '#5b1d4a'); g.fillStyle = d; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd08a'; g.beginPath(); g.arc(w * .7, h * .42, 44, 0, 7); g.fill(); g.fillStyle = '#081019'; for (let x = 0; x < w; x += 22) { const k = 40 + Math.sin(x * .3) * 26 + Math.sin(x) * 16; g.fillRect(x, h - k - 40, 20, k); } g.fillRect(0, h - 40, w, 40); g.fillStyle = '#e0392b'; g.fillRect(0, h - 40, 116, 40); g.fillStyle = '#fff'; g.font = 'bold 24px sans-serif'; g.fillText('DIRECT', 14, h - 12); }), { y: 1.5, z: .04 }, 1.9); A.boite(2.4, .34, .42, { ...SOMBRE, y: .4, z: .16 }); A.boite(1, .08, .1, { ...NOIR, y: .62, z: .2 }); },
  armoire(A) { A.boite(1.8, 2.3, .6, { ...BOIS, y: 1.15 }); for (const s of [-1, 1]) { A.boite(.86, 2.14, .03, { ...SOMBRE, x: s * .44, y: 1.16, z: .305 }); A.boite(.68, .9, .02, { ...BOIS, x: s * .44, y: 1.68, z: .325 }); A.boite(.68, .9, .02, { ...BOIS, x: s * .44, y: .66, z: .325 }); A.tube(.012, .012, .2, { ...OR, x: s * .07, y: 1.15, z: .35 }); } A.boite(1.9, .08, .68, { ...SOMBRE, y: 2.34 }); },
  ilot(A, X) { A.boite(2.5, .88, .85, { c: '#26343a', m: M.PEAU, y: .46 }); A.boite(2.8, .06, 1.1, { ...MARBRE, y: .94 }); A.boite(.6, .02, .42, { ...INOX, x: .7, y: .975 }); A.tube(.018, .018, .34, { ...INOX, x: .7, y: 1.12, z: -.28 }); A.barre([.7, 1.29, -.28], [.7, 1.29, -.05], .016, .016, INOX); A.tour([[.001, 0], [.16, 0], [.24, .1], [.22, .1]], { ...TERRE, x: -.6, y: .97 }); for (let i = 0; i < 6; i++) A.boule(.06, { x: -.6 + Math.sin(i) * .1, y: 1.07 + (i % 2) * .05, z: Math.cos(i) * .1, c: ['#d9432e', '#e8a02c', '#7fa83c'][i % 3], m: M.PEAU }); for (const x of [-.8, 0, .8]) { A.tube(.008, .008, .95, { ...NOIR, x, y: 2.9 }); A.ajouter(new THREE.ConeGeometry(.17, .2, 24, 1, true), { ...OR, x, y: 2.42 }); X.boule(.06, 0xffc57a, { x, y: 2.36 }); } },
  cuisine(A, X) { const w = { c: '#26343a', m: M.PEAU }; A.boite(4, .88, .66, { ...w, y: .46 }); A.boite(4, .05, .7, { ...MARBRE, y: .925 }); A.boite(4, .6, .03, { ...MARBRE, y: 1.25, z: -.33 }); A.boite(2.9, .7, .36, { ...w, x: .55, y: 1.95, z: -.16 }); X.metal(new THREE.BoxGeometry(.95, 2.2, .72), 0xb8bdc0, { x: -1.52, y: 1.12 }, .34); A.boite(.01, 2.1, .02, { ...NOIR, x: -1.52, y: 1.12, z: .365 }); for (const s of [-1, 1]) A.tube(.012, .012, .7, { ...INOX, x: -1.52 + s * .06, y: 1.3, z: .4 }); for (let i = 0; i < 6; i++) { A.boite(.44, .8, .015, { ...w, c: '#31444b', x: -.78 + i * .49, y: .46, z: .335 }); A.boite(.16, .012, .02, { ...OR, x: -.78 + i * .49, y: .8, z: .35 }); } A.boite(.75, .015, .55, { c: '#0c0c0e', m: M.PEAU, x: -.5, y: .955 }); for (let i = 0; i < 4; i++) X.anneau(.09, 0xff4a1c, { x: -.68 + (i % 2) * .36, y: .966, z: i > 1 ? .13 : -.13 }); A.tour([[.001, 0], [.12, 0], [.12, .14], [.11, .14]], { ...INOX, x: -.32, y: .965, z: -.13 }); X.lampe(2.8, .015, .04, 0xffd6a0, { x: .55, y: 1.59, z: -.05 }); },
  lit(A, X) { A.boite(2, .3, 2.2, { ...SOMBRE, y: .2 }); A.boite(1.94, .26, 2.12, { c: '#efe9dc', m: M.TISSU, y: .47 }); A.boule(1, { sx: .99, sy: .13, sz: .74, y: .6, z: .32, c: '#40586a', m: M.TISSU, seg: 32, seg2: 14 }); A.boite(2, .1, 1.45, { c: '#40586a', m: M.TISSU, y: .59, z: .33 }); for (const s of [-1, 1]) { A.boule(.36, { x: s * .47, y: .68, z: -.75, sy: .32, sz: .62, c: '#f6f2ea', m: M.TISSU, seg: 20 }); A.boite(.42, .45, .4, { ...BOIS, x: s * 1.28, y: .22, z: -.88 }); A.tube(.02, .06, .22, { ...OR, x: s * 1.28, y: .56, z: -.88 }); X.abat(.14, 0xffb060, { x: s * 1.28, y: .78, z: -.88 }); } A.boite(2.2, 1.1, .12, { c: '#6a4a3c', m: M.CUIR, y: .72, z: -1.06 }); },
  baignoire(A, X) { const g = [[.001, .06], [.62, .06], [.78, .2], [.86, .58], [.9, .6], [.86, .62], [.8, .56], [.72, .22], [.001, .17]]; A.tour(g, { ...MARBRE, c: '#f4f3ef', seg: 48, sx: 1.05, sz: .5 }); X.eau(1.35, .55, { y: .48 }); A.tube(.018, .018, .8, { ...INOX, x: .84, y: .4, z: -.3 }); A.barre([.84, .8, -.3], [.6, .78, -.15], .016, .016, INOX); },
  lavabo(A, X) { A.boite(1.5, .5, .48, { ...SOMBRE, y: .55 }); A.boite(1.5, .05, .5, { ...MARBRE, y: .83 }); for (const x of [-.35, .35]) { A.tour([[.001, 0], [.12, 0], [.19, .12], [.17, .12]], { ...MARBRE, c: '#fbfaf6', x, y: .855, seg: 28 }); A.tube(.012, .012, .26, { ...INOX, x, y: .99, z: -.18 }); A.barre([x, 1.12, -.18], [x, 1.1, -.05], .011, .011, INOX); } X.miroir(1.4, .9, { y: 1.65, z: -.23 }); X.lampe(1.4, .03, .03, 0xfff0d8, { y: 2.14, z: -.2 }); },
  poste(A, X, p) {
    A.boite(3, .04, 1.6, { c: '#c9a878', m: M.BOISH, y: .74 }); for (const s of [-1, 1]) { A.boite(.05, .72, 1.5, { ...NOIR, x: s * 1.42, y: .36 }); for (const x of [-.75, .75]) { A.boite(.76, .46, .035, { ...NOIR, x, y: 1.12, z: s * .22 }); A.boite(.05, .3, .05, { ...NOIR, x, y: .88, z: s * .18 }); A.boite(.26, .015, .2, { ...NOIR, x, y: .77, z: s * .2 }); X.ecran({ x, y: 1.12, z: s * .243 }, p.index + (x > 0 ? 1 : 0) + s, s > 0 ? 0 : Math.PI); A.boite(.44, .02, .14, { c: '#33383b', m: M.PEAU, x, y: .775, z: s * .5 }); A.boule(.035, { x: x + .33, y: .775, z: s * .5, sy: .5, sz: 1.5, c: '#33383b', m: M.PEAU }); if ((p.index + (x > 0 ? 1 : 0)) % 3 === 0) A.tube(.04, .035, .1, { c: '#d5533a', m: M.PEAU, x: x - .42, y: .81, z: s * .45 }); if ((p.index + s) % 2) A.boite(.21, .02, .3, { c: '#efece2', m: M.PEAU, x: x + .55 * s, y: .77, z: s * .42, ry: .3 }); } } A.boite(2.9, .34, .03, { c: '#5e7c80', m: M.TISSU, y: .95 });
  },
  bureau(A, X) { RECETTES.vieuxBureau(A, X); },
  vieuxBureau(A, X) { A.boite(1.5, .05, .75, { ...BOIS, y: .76 }); pied(A, 1.5, .75, .75, NOIR); A.boite(.75, .46, .04, { ...NOIR, y: 1.14, z: -.18 }); A.tube(.02, .02, .15, { ...NOIR, y: .85, z: -.2 }); A.boite(.3, .02, .2, { ...NOIR, y: .79, z: -.2 }); A.boite(.46, .025, .16, { ...NOIR, y: .8, z: .16 }); A.boite(.3, .5, .5, { ...NOIR, x: .52, y: .3 }); X.ecran(); A.tube(.04, .035, .1, { ...TERRE, x: -.55, y: .84, z: .1 }); },
  serveurs(A, X, p) { for (let i = 0; i < 4; i++) { const x = -1.12 + i * .745; A.boite(.72, 2.1, .88, { c: '#17191c', m: M.METAL, x, y: 1.05 }); for (let j = 0; j < 14; j++) A.boite(.62, .105, .02, { c: j % 4 ? '#25282d' : '#33383f', m: M.METAL, x, y: .17 + j * .137, z: .445 }); X.diodes(x, i + p.index); } },
  babyfoot(A) { A.boite(1.5, .32, .8, { ...SOMBRE, y: .78 }); A.boite(1.36, .02, .66, { c: '#2f7d43', m: M.TISSU, y: .95 }); for (const s of [-1, 1]) { A.boite(1.5, .1, .05, { ...BOIS, y: .97, z: s * .375 }); A.boite(.05, .1, .8, { ...BOIS, x: s * .725, y: .97 }); } pied(A, 1.4, .72, .65, NOIR, .09); for (let i = 0; i < 6; i++) { const x = -.55 + i * .22; A.tube(.009, .009, 1.15, { ...INOX, x, y: 1.03, rx: Math.PI / 2 }); A.tube(.02, .02, .12, { ...NOIR, x, y: 1.03, z: (i % 2 ? 1 : -1) * .56, rx: Math.PI / 2 }); for (const z of [-.2, 0, .2]) { A.boite(.03, .1, .04, { c: i % 2 ? '#c93a2c' : '#2b5fa8', m: M.PEAU, x, y: 1.0, z }); A.boule(.02, { c: '#e0b48c', m: M.PEAU, x, y: 1.07, z }); } } },
  noyau(A, X) { for (const x of [-1.4, 1.4]) { A.boite(1.7, 2.4, .06, { ...NOIR, x, y: 1.2, z: 1.8 }); for (const s of [-1, 1]) X.metal(new THREE.BoxGeometry(.73, 2.25, .04), 0xaeb4b8, { x: x + s * .37, y: 1.13, z: 1.84 }, .32); X.lampe(.3, .09, .02, 0xffb050, { x, y: 2.52, z: 1.83 }); } A.boite(.14, .3, .03, { ...INOX, y: 1.15, z: 1.82 }); X.lampe(.05, .05, .02, 0x5ad6c0, { y: 1.2, z: 1.84 }); X.plan(1.5, .42, toile(512, 144, g => { g.fillStyle = '#0d1214'; g.fillRect(0, 0, 512, 144); g.fillStyle = '#ffb84a'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.fillText('L’AGENCE', 256, 102); }), { y: 2.98, z: 1.82 }, 2.2); },
  sofa(A) { const c = { c: '#2f555c', m: M.TISSU }; A.boite(2.3, .24, .9, { ...c, y: .24 }); for (const s of [-1, 1]) { A.boule(.5, { ...c, x: s * .5, y: .44, z: .08, sx: 1.02, sy: .26, sz: .72, seg: 24 }); A.boite(1, .16, .68, { ...c, c: '#386770', x: s * .5, y: .42, z: .08 }); A.boule(.5, { ...c, x: s * .5, y: .68, z: -.3, sx: 1.02, sy: .5, sz: .3, seg: 24 }); A.barre([s * 1.1, .5, -.4], [s * 1.1, .5, .4], .13, .13, { ...c, seg: 18 }); A.boite(.22, .35, .84, { ...c, x: s * 1.1, y: .32 }); A.boule(.24, { x: s * .74, y: .7, z: -.08, sz: .42, c: s > 0 ? '#d9a066' : '#b5532e', m: M.TISSU, seg: 18 }); } A.boite(2.3, .5, .14, { ...c, y: .55, z: -.4 }); pied(A, 2.2, .8, .12, OR); },
  column(A) { A.boite(.8, .18, .8, { ...MARBRE, y: .09 }); A.tour([[.36, .18], [.38, .24], [.33, .3], [.29, .34], [.25, 2.95], [.3, 3.02], [.34, 3.1], [.34, 3.16]], { ...MARBRE, seg: 40 }); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; A.barre([Math.sin(a) * .29, .34, Math.cos(a) * .29], [Math.sin(a) * .25, 2.95, Math.cos(a) * .25], .022, .02, { ...MARBRE, seg: 6 }); } A.boite(.76, .24, .76, { ...MARBRE, y: 3.28 }); },
  rug(A) { A.boite(4.4, .014, 3.2, { y: .008, c: '#23323a', m: M.TISSU }); A.boite(4.1, .016, 2.9, { y: .009, c: '#c9b48c', m: M.TISSU }); A.boite(3.95, .018, 2.75, { y: .01, c: '#7a2f2c', m: M.TISSU }); for (let i = 0; i < 5; i++) A.boite(1.1 - Math.abs(i - 2) * .22, .02, 1.1 - Math.abs(i - 2) * .22, { x: (i - 2) * .75, y: .0105, ry: Math.PI / 4, c: i % 2 ? '#c9b48c' : '#23323a', m: M.TISSU }); },
};

export class Decor {
  constructor(map, rendu) {
    this.map = map; this.layout = layoutMap(map); this.anim = []; this.solides = []; this.facades = {}; this.ecrans = []; this.tableaux = {};
    this.exterieur = new Exterieur(map, rendu); this.group = this.exterieur.group; this.mat = matiere();
    this.architecture(map, rendu);
    for (const p of this.layout.props) {
      const g = new THREE.Group(), B = new Assembleur(); g.position.set(p.x, 0, p.z); g.rotation.y = p.r * Math.PI / 2;
      RECETTES[p.type].call(this, B, this.outils(g), p); if (p.type === 'bureau') chaise(B, 0, .55, Math.PI); if (p.type === 'meeting') for (const s of [-1, 1]) for (const x of [-.95, 0, .95]) chaise(B, x, s * .62, s > 0 ? Math.PI : 0);
      if (!B.vide()) this.mesh(B, g); this.group.add(g); p.group = g;
    }
    this.boites = [...this.layout.murs.filter(m => !m.verre), ...this.layout.props.filter(p => p.def.solid).map(p => { const b = new THREE.Box3().setFromObject(p.group); return { x0: p.box[0], x1: p.box[2], z0: p.box[1], z1: p.box[3], y0: 0, y1: Math.min(H, b.max.y) }; })];
  }

  architecture(map, rendu) {
    const { w, d } = map, r = rendu.r, G = this.group, A = this.exterieur.A;
    const mat = { mur: matiereCuite(r, 'platre', { color: map.teinte, roughness: 1 }), accent: matiereCuite(r, map.id === 'musee' ? 'pierre' : 'noyer'), pierre: matiereCuite(r, 'pierre'), cadre: std({ color: map.id === 'bureau' ? 0x1b1e20 : 0x7a5a2c, metalness: .9, roughness: .35 }), plinthe: std({ color: map.id === 'bureau' ? 0x24282a : 0x2c1c12, roughness: .5 }), haut: std({ color: 0x15181a, roughness: .9 }) };
    const sol = solPoli(matiereCuite(r, map.floor), rendu.U, map.floor === 'marbre' ? 1.25 : map.floor === 'chene' ? .9 : .8);
    // Boîte dont la texture garde sa taille réelle
    const boite = (g, m, x0, x1, y0, y1, z0, z1, o = {}) => {
      const W = x1 - x0, Y = y1 - y0, Z = z1 - z0; if (W <= .001 || Y <= .001 || Z <= .001) return null;
      const b = new THREE.BoxGeometry(W, Y, Z), u = b.attributes.uv, p = b.attributes.position, n = b.attributes.normal, k = m.userData.cote || 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
      for (let i = 0; i < u.count; i++) { const X = p.getX(i) + cx, V = p.getY(i) + cy, S = p.getZ(i) + cz; Math.abs(n.getX(i)) > .5 ? u.setXY(i, S / k, V / k) : Math.abs(n.getY(i)) > .5 ? u.setXY(i, X / k, S / k) : u.setXY(i, X / k, V / k); }
      const q = new THREE.Mesh(b, m); q.position.set(cx, cy, cz); q.receiveShadow = true; q.castShadow = o.ombre !== false; g.add(q); if (!o.fantome) this.solides.push(q); return q;
    };
    this.verre = std({ color: 0x9fc4cf, metalness: .1, roughness: .02, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.1 });
    this.verre.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fv = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.); diffuseColor.a = .05 + .5 * fv;\n#include <opaque_fragment>'); };
    const vitre = (g, W, Y, x, y, z, ry) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(W, Y), this.verre); q.position.set(x, y, z); q.rotation.y = ry; q.renderOrder = 5; g.add(q); };
    // Sol et dalle
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), sol), su = s.geometry.attributes.uv; for (let i = 0; i < su.count; i++) su.setXY(i, (su.getX(i) - .5) * w / sol.userData.cote, (su.getY(i) - .5) * d / sol.userData.cote); s.rotation.x = -Math.PI / 2; s.receiveShadow = true; s.layers.set(1); /* jamais dans son propre reflet */ G.add(s); this.solides.push(s);
    boite(G, map.facade === 'pierre' ? mat.pierre : mat.haut, -w / 2 - .45, w / 2 + .45, map.facade === 'pierre' ? -map.altitude : -.75, -.012, -d / 2 - .45, d / 2 + .45, { ombre: false, fantome: true });
    if (map.facade === 'pierre') for (let i = 1; i < 4; i++) boite(G, mat.pierre, -w / 2 - .45 - i * .4, w / 2 + .45 + i * .4, -map.altitude, -i * map.altitude / 4, -d / 2 - .45 - i * .4, d / 2 + .45 + i * .4, { ombre: false, fantome: true });
    // Murs intérieurs, cadres de portes, plinthes ; un filet sombre dessine la coupe vue du dessus
    for (const m of this.layout.murs) {
      const long = m.x1 - m.x0 > m.z1 - m.z0;
      if (m.verre) { const g = G; if (long) vitre(g, m.x1 - m.x0, m.y1 - m.y0, (m.x0 + m.x1) / 2, (m.y0 + m.y1) / 2, m.z0 + .04, 0); else vitre(g, m.z1 - m.z0, m.y1 - m.y0, m.x0 + .04, (m.y0 + m.y1) / 2, (m.z0 + m.z1) / 2, Math.PI / 2);
        boite(g, mat.cadre, m.x0, m.x1, m.y1 - .06, m.y1, m.z0, m.z1); boite(g, mat.cadre, m.x0, m.x1, m.y0, m.y0 + .06, m.z0, m.z1); const n = Math.max(1, Math.round((long ? m.x1 - m.x0 : m.z1 - m.z0) / 1.6)); if (!m.y0) for (let i = 0; i <= n; i++) { const t = i / n; long ? boite(g, mat.cadre, m.x0 + t * (m.x1 - m.x0) - .025, m.x0 + t * (m.x1 - m.x0) + .025, 0, H, m.z0, m.z1) : boite(g, mat.cadre, m.x0, m.x1, 0, H, m.z0 + t * (m.z1 - m.z0) - .025, m.z0 + t * (m.z1 - m.z0) + .025); }
        continue; }
      boite(G, mat.mur, m.x0, m.x1, m.y0, m.y1 - .03, m.z0, m.z1); boite(G, mat.haut, m.x0, m.x1, m.y1 - .03, m.y1, m.z0, m.z1);
      const e = .025, c = .09;
      if (!m.y0) { boite(G, mat.plinthe, m.x0 - (long ? 0 : e), m.x1 + (long ? 0 : e), 0, .16, m.z0 - (long ? e : 0), m.z1 + (long ? e : 0)); boite(G, mat.mur, m.x0 - (long ? 0 : .05), m.x1 + (long ? 0 : .05), H - .16, H - .04, m.z0 - (long ? .05 : 0), m.z1 + (long ? .05 : 0)); }
      else { const f = .04; if (long) { boite(G, mat.cadre, m.x0, m.x1, PORTE_H - c, PORTE_H, m.z0 - f, m.z1 + f); for (const x of [m.x0, m.x1 - c]) boite(G, mat.cadre, x, x + c, 0, PORTE_H, m.z0 - f, m.z1 + f); } else { boite(G, mat.cadre, m.x0 - f, m.x1 + f, PORTE_H - c, PORTE_H, m.z0, m.z1); for (const z of [m.z0, m.z1 - c]) boite(G, mat.cadre, m.x0 - f, m.x1 + f, 0, PORTE_H, z, z + c); } }
    }
    for (const p of this.layout.props) if (p.type === 'noyau') { boite(G, mat.accent, p.box[0], p.box[2], 0, H - .03, p.box[1], p.box[3]); boite(G, mat.haut, p.box[0], p.box[2], H - .03, H, p.box[1], p.box[3]); }
    // Façades
    for (const [k, l, x, z, ry] of [['n', w, 0, -d / 2, 0], ['s', w, 0, d / 2, Math.PI], ['w', d, -w / 2, 0, Math.PI / 2], ['e', d, w / 2, 0, -Math.PI / 2]]) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; G.add(g); const sens = k === 'n' ? 1 : k === 's' ? -1 : k === 'w' ? -1 : 1; // le long du mur, repère local vers repère de la map
      if (map.facade === 'verre') {
        vitre(g, l, H, 0, H / 2, -.05, 0); const n = Math.round(l / 2); for (let i = 0; i <= n; i++) boite(g, mat.cadre, -l / 2 + i * l / n - .03, -l / 2 + i * l / n + .03, 0, H, -.13, .03, { ombre: false, fantome: true }); for (const [a, b] of [[0, .07], [.95, .98], [H - .12, H]]) boite(g, mat.cadre, -l / 2, l / 2, a, b, -.13, .03, { ombre: false, fantome: true });
      } else { // pierre percée de grandes fenêtres ; le côté du sniper s'efface
        this.facades[k] = g; const F = this.layout.props.filter(p => p.type === 'baie' && p.wall === k).map(p => p.at * sens).sort((a, b) => a - b); let u = -l / 2;
        const mur = (a, b, y0, y1) => { const q = boite(g, mat.mur, a, b, y0, y1, -.3, 0, { ombre: false }); return q; };
        for (const f of F) { mur(u, f - 1.35, 0, H); mur(f - 1.35, f + 1.35, 0, .55); mur(f - 1.35, f + 1.35, 3, H); u = f + 1.35; vitre(g, 2.7, 2.45, f, 1.775, -.2, 0); for (const t of [-1.35, -.45, .45, 1.32]) boite(g, mat.cadre, f + t - .02, f + t + .03, .55, 3, -.24, -.12, { ombre: false }); for (const y of [.55, 2.2, 2.96]) boite(g, mat.cadre, f - 1.35, f + 1.35, y, y + .05, -.24, -.12, { ombre: false }); boite(g, mat.pierre, f - 1.5, f + 1.5, .47, .56, -.3, .1, { ombre: false }); }
        mur(u, l / 2, 0, H); boite(g, mat.plinthe, -l / 2, l / 2, 0, .18, -.01, .03, { ombre: false }); boite(g, mat.mur, -l / 2, l / 2, H - .2, H - .02, -.01, .08, { ombre: false }); boite(g, mat.cadre, -l / 2, l / 2, .98, 1.02, -.01, .025, { ombre: false });
      }
    }
    // Plafond : visible seulement d'en dessous, avec ses gorges lumineuses
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std({ color: 0xe6e2da, roughness: .95 })); pl.rotation.x = Math.PI / 2; pl.position.y = H; G.add(pl);
    const chaud = new THREE.Color(1, .74, .46), blanc = new THREE.Color(.95, .98, 1), tl = map.id === 'bureau' ? blanc : chaud, lum = new THREE.MeshBasicMaterial({ color: tl.clone().multiplyScalar(A.nuit ? 5 : 3.4) });
    const tube = (x, z, a, b) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(a, b).rotateX(Math.PI / 2), lum); q.position.set(x, H - .012, z); G.add(q); };
    if (map.id === 'bureau') for (const x of [-12.4, -7.2, 7.2, 12.4]) for (const z of [.4, 5, 9]) tube(x, z, 2.6, .12); else for (let x = -w / 2 + 2; x < w / 2; x += 2.8) for (let z = -d / 2 + 1.7; z < d / 2; z += 2.6) tube(x, z, .16, .16);
    for (const { x, z } of this.layout.rooms) { const q = new THREE.PointLight(tl, A.lampe, 13, 1.6); q.position.set(x, 2.75, z); G.add(q); }
    if (A.nuit) { const q = new THREE.DirectionalLight(0xffc48a, 1); q.position.set(4, 20, 7); G.add(q); }
  }

  mesh(A, g) { const m = new THREE.Mesh(A.finir(), this.mat); m.castShadow = m.receiveShadow = true; g.add(m); this.solides.push(m); return m; }

  outils(g) {
    const add = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(o.x || 0, o.y || 0, o.z || 0); g.add(m); return m; }, anim = f => this.anim.push(f);
    const vif = (c, k = 4) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
    return {
      boule: (r, c, o) => add(new THREE.SphereGeometry(r, 16, 12), vif(c, 6), o),
      abat: (r, c, o) => add(new THREE.CylinderGeometry(r * .75, r, r * 1.5, 24, 1, true), Object.assign(vif(c, 2.2), { side: THREE.DoubleSide }), o),
      anneau: (r, c, o) => { const m = add(new THREE.RingGeometry(r * .7, r, 28).rotateX(-Math.PI / 2), vif(c, 2.5), o); return m; },
      halo: (w, h) => { const m = add(new THREE.PlaneGeometry(w * 1.5, h * 1.9), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: this.halo ||= toile(128, 128, g => { const d = g.createRadialGradient(64, 30, 2, 64, 56, 64); d.addColorStop(0, 'rgba(255,190,110,.5)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); }) }), { y: 1.85, z: .03 }); m.renderOrder = 1; },
      diodes: (x, n) => { const l = [0, 1, 2].map(k => { const P = []; for (let j = 0; j < 14; j++) for (let i = 0; i < 6; i++) if ((i * 7 + j * 13 + n) % 3 === k) P.push(new THREE.Matrix4().makeTranslation(x - .22 + i * .045, .17 + j * .137, .458)); const m = new THREE.InstancedMesh(new THREE.BoxGeometry(.018, .014, .006), vif([0x3dff8a, 0x4ab8ff, 0xffa62e][k], 4), P.length); P.forEach((q, i) => m.setMatrixAt(i, q)); g.add(m); return m; }); anim(t => l.forEach((m, k) => { m.visible = Math.sin(t * (5 + k * 2.3) + n + k) > -.5; })); },
      plan: (w, h, map, o, lum) => add(new THREE.PlaneGeometry(w, h), lum ? new THREE.MeshBasicMaterial({ map, color: new THREE.Color(lum, lum, lum) }) : std({ map, roughness: .8 }), o),
      lampe: (w, h, d, c, o) => add(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4) }), o),
      verre: (w, h, d, o) => add(new THREE.BoxGeometry(w, h, d), std({ color: 0xbfe4ee, transparent: true, opacity: .16, roughness: .05, depthWrite: false }), o),
      bouteille: (x, y, z, c) => { const m = add(new THREE.LatheGeometry([[.001, 0], [.042, 0], [.042, .17], [.014, .23], [.014, .3], [.001, .3]].map(p => new THREE.Vector2(...p)), 14), std({ color: c, roughness: .12, emissive: c, emissiveIntensity: .12 }), { x, y, z }); m.castShadow = true; },
      statue: (e, pose, y, k, c) => { const m = add(sculpture(e, pose, c), this.mat, { y }); m.scale.setScalar(k); m.castShadow = m.receiveShadow = true; this.solides.push(m); },
      buste: i => { const t = new Humain(CAST[i % CAST.length]).tete, geo = unir([[t.geometry, new THREE.Matrix4()]], [.66, .62, .55]); geo.computeBoundingBox(); const m = add(geo, this.mat, { y: 1.18 - geo.boundingBox.min.y * 1.7 }); m.scale.setScalar(1.7); m.castShadow = m.receiveShadow = true; this.solides.push(m); },
      miroir: (w, h, o) => add(new THREE.PlaneGeometry(w, h), std({ color: 0xffffff, metalness: 1, roughness: .02, envMapIntensity: 1.6 }), o),
      eau: (w, d, o) => add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), std({ color: 0x5fb0c4, roughness: .04, transparent: true, opacity: .75 }), o),
      metal: (geo, c, o, r = .2) => { const m = add(geo, std({ color: c, metalness: 1, roughness: r }), o); m.castShadow = true; return m; },
      horloge: () => {
        add(new THREE.CircleGeometry(.39, 48), std({ map: cadran(), roughness: .6 }), { y: 2.15, z: .055 }); const mat = std({ color: 0x1c1614 });
        const [h, m] = [[.035, .2], [.022, .31]].map(([w, l], i) => add(new THREE.BoxGeometry(w, l, .012).translate(0, l / 2 - .03, 0), mat, { y: 2.15, z: .07 + i * .012 })); anim(t => { m.rotation.z = -t * .05 - 1; h.rotation.z = -t * .05 / 12 - 2; });
      },
      globe: () => { const m = add(new THREE.SphereGeometry(.36, 36, 24), std({ roughness: .5, map: toile(512, 256, (c, w, h) => { c.fillStyle = '#3f7386'; c.fillRect(0, 0, w, h); const r = alea(41); for (let i = 0; i < 42; i++) { c.fillStyle = i % 3 ? '#c9a868' : '#8f9a5c'; c.beginPath(); c.ellipse([90, 250, 400][i % 3] + r() * 90 - 45, h * (.25 + r() * .5), 10 + r() * 30, 8 + r() * 20, r() * 3, 0, 7); c.fill(); } }) }), { y: 1 }); m.castShadow = true; m.rotation.z = .4; anim(t => { m.rotation.y = t * .12; }); },
      feu: () => { const l = new THREE.PointLight(0xff8a3a, 9, 6, 1.7); l.position.set(0, .6, .45); g.add(l); const f = [0, 1, 2, 3, 4].map(i => add(new THREE.ConeGeometry(.12, .5, 9).translate(0, .25, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color([0xff4a10, 0xff8a22, 0xffc04a][i % 3]).multiplyScalar(3), transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }), { x: -.28 + i * .14, y: .17, z: .02 })); anim(t => { l.intensity = 8 + Math.sin(t * 11) + Math.sin(t * 17.3); f.forEach((m, i) => { m.scale.set(1, .75 + .35 * Math.sin(t * (8 + i) + i * 2), 1); m.rotation.z = .12 * Math.sin(t * 5 + i); }); }); },
      poissons: () => { add(new THREE.BoxGeometry(1.72, .7, .52), std({ color: 0x3fb8d0, transparent: true, opacity: .32, roughness: .05, emissive: 0x1a7088, emissiveIntensity: .5, depthWrite: false }), { y: 1.15 }); for (let i = 0; i < 6; i++) { const m = add(new THREE.SphereGeometry(.05, 12, 8).scale(1.5, .9, .4), std({ color: [0xff8a2a, 0xffd23f, 0xf04a5a][i % 3], emissive: 0x401800 })); anim(t => { const a = t * (.35 + i * .05) + i * 2; m.position.set(Math.sin(a) * .68, 1.05 + (i % 3) * .14, Math.cos(a) * .15); m.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI; }); } },
      ecran: (o = { y: 1.14, z: -.155 }, n = 8, r = 0) => { const m = add(new THREE.PlaneGeometry(.69, .4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.7, 1.7), map: this.ecrans[n % 4] ||= toile(256, 148, c => { c.fillStyle = '#08222b'; c.fillRect(0, 0, 256, 148); const r = alea(8 + n * 13); for (let i = 0; i < 10; i++) { c.fillStyle = i % 4 ? '#5ad6c0' : '#ffb84a'; c.fillRect(14 + (i % 3) * 12, 12 + i * 13, 40 + r() * 130, 5); } }) }), o); m.rotation.y = r; },
    };
  }


  update(t, cam) {
    for (const f of this.anim) f(t);
    this.exterieur.update(t, cam);
    if (!this.facades.n) return;
    const { w, d } = this.map, vu = { n: cam.position.z > -d / 2, s: cam.position.z < d / 2, w: cam.position.x > -w / 2, e: cam.position.x < w / 2 };
    for (const k in vu) this.facades[k].visible = vu[k];
    for (const p of this.layout.props) if (p.wall) p.group.visible = vu[p.wall];
  }

  /** Distance exacte du premier obstacle visible, pour un tir. Le verre laisse passer. */
  obstacle(ray) {
    const hits = ray.intersectObjects(this.solides.filter(m => m.parent.visible), false);
    return hits.length ? hits[0].distance : Infinity;
  }
}
