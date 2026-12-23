// Outils de modelage : volumes organiques (champ de distance -> maillage) et assemblage de pièces.
import * as THREE from 'three'; // adresse complète : ce fichier sert aussi dans les ouvriers
import { bruit3 } from './matieres.js';
import { sculpterBrut } from './sculpture.js';

export function versGeometrie(b) {
  const G = new THREE.BufferGeometry(), at = (n, a, t) => G.setAttribute(n, new THREE.BufferAttribute(a, t));
  at('position', b.pos, 3); at('normal', b.nor, 3); at('couche', b.cou, 1); G.setIndex(new THREE.BufferAttribute(b.ind, 1)); if (b.si) { at('skinIndex', b.si, 4); at('skinWeight', b.sw, 4); }
  G.userData = { zones: b.zones, mix: b.mix, tei: b.tei, bou: b.bou }; G.computeBoundingSphere(); return G;
}
export const sculpter = (P, res, { nbOs = 0 } = {}) => versGeometrie(sculpterBrut(P, res, nbOs));

const _c = new THREE.Color();
export const rvb = c => (Array.isArray(c) ? c : (_c.set(c), [_c.r, _c.g, _c.b]));
// Colorie une sculpture avec une palette (une couleur par zone). "salete" assombrit le bas.
export function peindre(G, palette, salete = 0) {
  const { zones, mix, tei } = G.userData, n = mix.length, c = new Float32Array(n * 3), p = G.attributes.position.array, pal = palette.map(rvb);
  for (let v = 0; v < n; v++) {
    const a = pal[zones[v * 2]] || pal[0], b = pal[zones[v * 2 + 1]] || a, t = mix[v];
    let k = (tei ? 0.95 : 0.86) + (tei ? 0.1 : 0.28) * bruit3(p[v * 3] * 9, p[v * 3 + 1] * 9, p[v * 3 + 2] * 9 + zones[v * 2] * 3);
    if (salete) k *= 1 - salete * Math.max(0, 1 - p[v * 3 + 1] / 0.55) * (0.5 + bruit3(p[v * 3] * 14, p[v * 3 + 1] * 14, p[v * 3 + 2] * 14));
    for (let i = 0; i < 3; i++) c[v * 3 + i] = (a[i] + (b[i] - a[i]) * t) * k * (tei ? tei[v * 3 + i] : 1);
  }
  const g = new THREE.BufferGeometry(); g.index = G.index; for (const k in G.attributes) g.setAttribute(k, G.attributes[k]);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.boundingSphere = G.boundingSphere;
  return g;
}

// ---------- Assemblage : des pièces simples réunies en un seul maillage ----------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3();
export class Assembleur {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.i = []; this.base = new THREE.Matrix4(); }
  placer(x, y, z, ry = 0, s = 1) { this.base.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)); return this; }
  ajouter(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx, sy, sz, c = '#ffffff', m = 7, irr = 0, bas = 0, lisse = false } = {}) {
    if (irr) { const p = g.attributes.position; if (!lisse) g.computeVertexNormals(); }
    _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx ?? s, sy ?? s, sz ?? s)); _m.premultiply(this.base);
    const h = g.clone().applyMatrix4(_m), p = h.attributes.position, b0 = this.p.length / 3, col = rvb(c);
    if (irr) { for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), d = p.getZ(i); p.setXYZ(i, a + (bruit3(a * 1.7 + 5, b * 1.7, d * 1.7) - 0.5) * irr * 2, b + (bruit3(a * 1.7, b * 1.7 + 9, d * 1.7) - 0.5) * irr, d + (bruit3(a * 1.7, b * 1.7, d * 1.7 + 3) - 0.5) * irr * 2); } h.computeVertexNormals(); }
    const n = h.attributes.normal, det = _m.determinant() < 0;
    let y0 = 1e9; if (bas) for (let i = 0; i < p.count; i++) y0 = Math.min(y0, p.getY(i));
    for (let i = 0; i < p.count; i++) {
      this.p.push(p.getX(i), p.getY(i), p.getZ(i)); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.t.push(m);
      let k = 0.9 + 0.2 * bruit3(p.getX(i) * 0.9, p.getY(i) * 0.9, p.getZ(i) * 0.9); if (bas) k *= 1 - bas * Math.max(0, 1 - (p.getY(i) - y0) / 0.7);
      this.c.push(col[0] * k, col[1] * k, col[2] * k);
    }
    const ix = h.index ? h.index.array : [...Array(p.count).keys()]; for (let i = 0; i < ix.length; i += 3) det ? this.i.push(b0 + ix[i], b0 + ix[i + 2], b0 + ix[i + 1]) : this.i.push(b0 + ix[i], b0 + ix[i + 1], b0 + ix[i + 2]);
    return this;
  }
  boite(w, h, d, o = {}) { const g = o.irr ? new THREE.BoxGeometry(w, h, d, Math.max(1, Math.round(w / 0.4)), Math.max(1, Math.round(h / 0.4)), Math.max(1, Math.round(d / 0.4))) : new THREE.BoxGeometry(w, h, d); return this.ajouter(g, o); }
  tube(r1, r2, h, o = {}) { return this.ajouter(new THREE.CylinderGeometry(r1, r2, h, o.seg || 10, o.irr ? Math.max(1, Math.round(h / 0.4)) : 1, o.ouvert), o); }
  // tube tendu entre deux points
  barre(a, b, r1, r2, o = {}) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r2, r1, l, o.seg || 7, o.div || 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.ajouter(g, { ...o, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 });
  }
  boule(r, o = {}) { return this.ajouter(new THREE.SphereGeometry(r, o.seg || 12, o.seg2 || 8), o); }
  tour(pts, o = {}) { return this.ajouter(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.seg || 16), o); }
  rocher(r, o = {}) { // galet bosselé
    const g = new THREE.IcosahedronGeometry(r, o.det ?? 3), p = g.attributes.position, gr = o.gr ?? 7;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 0.62 + 0.55 * bruit3(x * 1.4 + gr, y * 1.4 + gr, z * 1.4 + gr) + 0.22 * bruit3(x * 4 + gr, y * 4, z * 4); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * (o.plat ?? 0.8), p.getZ(i) * k); }
    // sommets réunis pour des normales douces
    const cle = new Map(), pos = [], ind = []; for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join(); if (!cle.has(q)) { cle.set(q, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } ind.push(cle.get(q)); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(ind); h.computeVertexNormals(); return this.ajouter(h, o);
  }
  // surface pliée le long d'une grille de points [ [ [x,y,z]... ]... ]
  nappe(L, o = {}) {
    const pos = [], ind = [], w = L[0].length; for (const l of L) for (const p of l) pos.push(...p);
    for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ind.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ind); g.computeVertexNormals(); return this.ajouter(g, o);
  }
  vide() { return !this.p.length; }
  finir() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('couche', new THREE.Float32BufferAttribute(this.t, 1));
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
