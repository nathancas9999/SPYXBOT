// Matières : toutes les textures sont calculées au chargement (couleur + relief) et rangées dans une seule pile.
import * as THREE from 'three'; // adresse complète : ce fichier sert aussi dans les ouvriers

import { M } from './sculpture.js';
export { M };
//                 SABLE HERBE TERRE ROC  PAVE GRAV CHAMP CREPI BOIS BOISH CHAUME TISSU CUIR METAL PEAU PIERRE ECORCE POIL
const ECHELLE =  [0.30, 0.42, 0.36, 0.16, 0.42, 0.5, 0.33, 0.33, 0.55, 0.55, 0.7, 5.0, 6.5, 1.6, 5.5, 0.42, 0.9, 3.2]; // répétitions par mètre
const RELIEF =   [0.024, 0.03, 0.03, 0.17, 0.04, 0.04, 0.10, 0.010, 0.011, 0.011, 0.03, 0.00045, 0.0009, 0.0004, 0.00006, 0.028, 0.026, 0.003]; // en mètres
const RUGOSITE = [0.97, 0.97, 0.96, 0.92, 0.82, 0.94, 0.97, 0.95, 0.84, 0.84, 0.95, 0.93, 0.68, 0.38, 0.56, 0.9, 0.95, 0.88];
const GAIN =     [1.3, 1.3, 1.3, 2.3, 1.6, 1.8, 1.3, 1.12, 2.6, 2.6, 2.0, 1.4, 1.7, 1.15, 1.3, 1.9, 2.7, 1.9]; // compense la double teinte (texture x couleur)
const METAL =    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.9, 0, 0, 0, 0];

// ---------- Bruit ----------
const P = new Uint8Array(1024); { let g = 1234567; const r = () => ((g = (Math.imul(g, 1664525) + 1013904223) >>> 0) / 4294967296); const t = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [t[i], t[j]] = [t[j], t[i]]; } for (let i = 0; i < 1024; i++) P[i] = t[i & 255]; }
const h2 = (x, y, s) => P[P[P[x & 255] + (y & 255)] + (s & 255)] / 255;
export function bruit2(x, y, s = 0, per = 256) {
  const ix = Math.floor(x), iy = Math.floor(y); let u = x - ix, v = y - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const x0 = ((ix % per) + per) % per, y0 = ((iy % per) + per) % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, s = 0, oct = 4, per = 256) { let a = 0.5, t = 0, n = 0; for (let i = 0; i < oct; i++) { t += a * bruit2(x, y, s + i * 17, per); n += a; a *= 0.5; x *= 2; y *= 2; per *= 2; } return t / n; }
export function bruit3(x, y, z) { const k = Math.floor(z), f = z - k, w = f * f * (3 - 2 * f); return bruit2(x, y, k * 7) * (1 - w) + bruit2(x, y, k * 7 + 7) * w; }
const W = { f1: 0, f2: 0, id: 0 };
function cellules(x, y, per, s, jeu = 0.8) { // Worley périodique
  const ix = Math.floor(x), iy = Math.floor(y); let f1 = 9, f2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ((ix + i) % per + per) % per, cy = ((iy + j) % per + per) % per;
    const dx = ix + i + 0.5 + (h2(cx, cy, s) - 0.5) * jeu - x, dy = iy + j + 0.5 + (h2(cx, cy, s + 9) - 0.5) * jeu - y, d = Math.sqrt(dx * dx + dy * dy);
    if (d < f1) { f2 = f1; f1 = d; id = h2(cx, cy, s + 21); } else if (d < f2) f2 = d;
  }
  W.f1 = f1; W.f2 = f2; W.id = id; return W;
}
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mel = (a, b, t) => a + (b - a) * t;

// Chaque recette renvoie r, v, b et la hauteur (0-1) dans O.
const O = [0, 0, 0, 0];
const pose = (r, v, b, h, k = 1) => { O[0] = r * k; O[1] = v * k; O[2] = b * k; O[3] = h; };
const RECETTES = [
  (u, v) => { const g = fbm(u * 8, v * 8, 1, 4, 8), w = fbm(u * 4, v * 4, 5, 2, 4), rid = 0.5 + 0.5 * Math.sin((v * 22 + w * 5 + u * 2) * 6.2832), gr = h2(u * 512, v * 512, 3); pose(0.77, 0.62, 0.45, 0.35 * g + 0.4 * rid * sm(0.35, 0.65, w) + 0.12 * gr, 0.86 + 0.16 * g + 0.05 * (rid - 0.5) + 0.07 * (gr - 0.5)); },
  (u, v) => { const g = fbm(u * 10, v * 10, 11, 4, 10), f = fbm(u * 60, v * 14, 12, 2, 2 * 7), q = fbm(u * 14, v * 60, 13, 2, 14), b = Math.max(f, q); const t = sm(0.4, 0.7, g); pose(mel(0.53, 0.45, t), mel(0.43, 0.42, t), mel(0.28, 0.22, t), 0.3 * g + 0.7 * b, 0.62 + 0.55 * b); },
  (u, v) => { const g = fbm(u * 6, v * 6, 21, 5, 6), c = cellules(u * 26, v * 26, 26, 22), p = c.id > 0.72 ? sm(0.34, 0.2, c.f1) : 0; pose(mel(0.52, 0.55, p), mel(0.385, 0.42, p), mel(0.27, 0.31, p), 0.55 * g + 0.4 * p, 0.68 + 0.5 * g); },
  (u, v) => { const g = fbm(u * 5, v * 5, 31, 6, 5), str = fbm(u * 2, v * 22 + g * 4, 32, 3, 2 * 11), c = cellules(u * 6 + g, v * 6, 6, 33), fis = sm(0.0, 0.09, c.f2 - c.f1); pose(0.62, 0.45, 0.34, (0.5 * g + 0.4 * str) * (0.8 + 0.2 * fis), (0.5 + 0.35 * g + 0.4 * str) * (0.86 + 0.14 * fis)); },
  (u, v) => { const g = fbm(u * 9, v * 9, 41, 4, 9), c = cellules(u * 8 + g * 0.18, v * 8 + g * 0.18, 8, 42, 0.62), j = sm(0.05, 0.2, c.f2 - c.f1), t = 0.8 + 0.36 * c.id; pose(mel(0.42, 0.585, j), mel(0.33, 0.525, j), mel(0.25, 0.44, j), j * (0.62 + 0.25 * c.id) + 0.13 * g, (0.7 + 0.4 * g) * mel(1, t, j)); },
  (u, v) => { const g = fbm(u * 6, v * 6, 51, 4, 6), c = cellules(u * 22, v * 22, 22, 52), h = 1 - sm(0.05, 0.62, c.f1); pose(mel(0.46, 0.62, c.id), mel(0.34, 0.47, c.id), mel(0.26, 0.38, c.id), h * 0.8 + 0.2 * g, 0.55 + 0.35 * h + 0.25 * g); },
  (u, v) => { const g = fbm(u * 8, v * 8, 61, 5, 8), s = 0.5 + 0.5 * Math.cos((v * 5 + (g - 0.5) * 0.25) * 6.2832); pose(0.45, 0.325, 0.22, 0.65 * s + 0.35 * g, 0.55 + 0.35 * s + 0.4 * g); },
  (u, v) => { const g = fbm(u * 5, v * 5, 71, 5, 5), f = fbm(u * 40, v * 24, 72, 3, 8), c = cellules(u * 4 + g * 0.9, v * 4 + g * 0.9, 4, 73), fis = g > 0.52 ? sm(0.0, 0.022, c.f2 - c.f1) : 1; pose(0.95, 0.9, 0.83, (0.55 * g + 0.45 * f) * mel(0.5, 1, fis), (0.76 + 0.24 * g + 0.12 * (f - 0.5)) * mel(0.7, 1, fis)); },
  (u, v) => { const n = 6, i = Math.floor(u * n), l = u * n - i, id = h2(i, 3, 81), g = fbm(u * 48 + id * 9, v * 3 + id * 5 + fbm(u * 6, v * 3, 82, 2, 3) * 1.6, 83, 4, 48), j = sm(0, 0.05, Math.min(l, 1 - l)), nd = cellules(u * n, v * 3, 3, 84), no = nd.id > 0.7 ? sm(0.2, 0.05, nd.f1) : 0; pose(0.62, 0.53, 0.42, j * (0.6 + 0.4 * g), (0.58 + 0.45 * g) * mel(0.45, 1, j) * (0.84 + 0.3 * id) * (1 - 0.45 * no)); },
  (u, v) => RECETTES[8](v, u),
  (u, v) => { const a = fbm(u * 90, v * 5, 101, 3, 5 * 18), b = fbm(u * 45, v * 4, 102, 2, 45), r = v * 3 - Math.floor(v * 3), g = fbm(u * 6, v * 6, 103, 3, 6); pose(0.68, 0.61, 0.47, 0.55 * a + 0.3 * b + 0.25 * r, (0.38 + 0.55 * a + 0.3 * b) * (0.76 + 0.24 * r) * (0.8 + 0.4 * g)); },
  (u, v) => { const n = 32, a = Math.sin(u * n * 6.2832), b = Math.sin(v * n * 6.2832), pair = (Math.floor(u * n) + Math.floor(v * n)) & 1, h = pair ? 0.5 + 0.5 * Math.abs(a) : 0.5 + 0.5 * Math.abs(b), g = fbm(u * 7, v * 7, 111, 4, 7); pose(1, 0.985, 0.96, h, (0.68 + 0.17 * h) * (0.93 + 0.14 * g)); },
  (u, v) => { const g = fbm(u * 4, v * 4, 121, 5, 4), c = cellules(u * 30, v * 30, 30, 122), h = sm(0.02, 0.35, c.f2 - c.f1); pose(1, 0.95, 0.88, 0.7 * h + 0.3 * g, (0.52 + 0.62 * g) * (0.86 + 0.14 * h)); },
  (u, v) => { const g = fbm(u * 6, v * 6, 131, 5, 6), r = fbm(u * 5, v * 120, 132, 2, 5 * 24), ro = sm(0.6, 0.78, g); pose(mel(0.92, 0.62, ro), mel(0.92, 0.45, ro), mel(0.93, 0.33, ro), 0.5 * r + 0.5 * g, 0.66 + 0.3 * r + 0.18 * g); },
  (u, v) => { const g = fbm(u * 5, v * 5, 141, 4, 5), c = cellules(u * 44, v * 44, 44, 142), h = sm(0.02, 0.4, c.f2 - c.f1); pose(1, mel(0.93, 0.99, g), mel(0.9, 0.98, g), h, 0.86 + 0.16 * g); },
  (u, v) => { const n = 8, r = Math.floor(v * n), dec = h2(r, 1, 151) * 0.9, m = 4, g = fbm(u * 8, v * 8, 153, 5, 8), x = u * m + dec, i = Math.floor(x), lx = x - i, ly = v * n - r, bord = Math.min(Math.min(lx, 1 - lx) * 2, Math.min(ly, 1 - ly)) + (g - 0.5) * 0.09, j = sm(0.02, 0.13, bord), id = h2(((i % m) + m) % m, r, 152); pose(mel(0.6, 0.72, j), mel(0.51, 0.62, j), mel(0.4, 0.5, j), j * (0.6 + 0.2 * id) + 0.3 * g, (0.52 + 0.62 * g) * mel(0.85, 0.8 + 0.3 * id, j)); },
  (u, v) => { const g = fbm(u * 5, v * 5, 161, 4, 5), a = fbm(u * 18 + g * 2, v * 4, 162, 4, 2 * 9), r = 1 - Math.abs(a * 2 - 1); pose(0.6, 0.5, 0.41, r, 0.3 + 0.8 * r * (0.6 + 0.6 * g)); },
  (u, v) => { const g = fbm(u * 6, v * 6, 171, 3, 6), a = fbm(u * 80, v * 9, 172, 3, 80), b = fbm(u * 40, v * 6, 173, 2, 40); pose(1, 0.97, 0.93, 0.6 * a + 0.4 * b, (0.45 + 0.42 * a + 0.3 * b) * (0.8 + 0.35 * g)); },
];

let pile = null; export const MOY = []; // couleur moyenne de chaque matière, pour ce que l'on voit de loin
export async function fabriquerTextures(avance = () => {}) {
  const N = 512, couches = RECETTES.length, D = new Uint8Array(N * N * 4 * couches);
  let t = performance.now();
  for (let c = 0; c < couches; c++) {
    const f = RECETTES[c]; let k = c * N * N * 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { f(x / N, y / N); D[k++] = Math.min(255, Math.max(0, O[0] * 255)); D[k++] = Math.min(255, Math.max(0, O[1] * 255)); D[k++] = Math.min(255, Math.max(0, O[2] * 255)); D[k++] = Math.min(255, Math.max(0, O[3] * 255)); }
    if (performance.now() - t > 60) { avance((c + 1) / couches); await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
  for (let c = 0; c < couches; c++) { const m = [0, 0, 0]; let k = c * N * N * 4; for (let i = 0; i < N * N; i += 7, k += 28) for (let e = 0; e < 3; e++) m[e] += D[k + e]; MOY[c] = m.map(v => v / Math.ceil(N * N / 7) / 255); }
  pile = new THREE.DataArrayTexture(D, N, N, couches);
  pile.format = THREE.RGBAFormat; pile.wrapS = pile.wrapT = THREE.RepeatWrapping; pile.minFilter = THREE.LinearMipmapLinearFilter; pile.magFilter = THREE.LinearFilter; pile.generateMipmaps = true; pile.anisotropy = 16; pile.needsUpdate = true;
  U.tPile.value = pile;
}
export const U = { tPile: { value: null }, temps: { value: 0 }, vent: { value: 0.3 }, mouille: { value: 0 }, lueur: { value: 0 } };
export const gain = c => GAIN[c];

const liste = a => a.map(v => v.toFixed(5)).join(',');
const COMMUN = `
uniform highp sampler2DArray tPile;
const float ECH[18] = float[18](${liste(ECHELLE)});
const float REL[18] = float[18](${liste(RELIEF)});
const float RUG[18] = float[18](${liste(RUGOSITE)});
const float GAI[18] = float[18](${liste(GAIN)});
const float MET[18] = float[18](${liste(METAL)});
float mH = 0.0; float mRug = 0.9; float mMet = 0.0;
vec3 lin(vec3 c) { return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
vec3 relief(vec3 p, vec3 N, float h) { // incline la normale d'après la hauteur lue dans la texture
  vec3 sx = dFdx(p), sy = dFdy(p); vec3 r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - clamp(g, -abs(det) * 1.6, abs(det) * 1.6));
}`;

const VENT = `
float agite = max(0.0, position.y); vec3 orig = vec3(0.0);
#ifdef USE_INSTANCING
orig = instanceMatrix[3].xyz;
#endif
float ph = orig.x * 0.35 + orig.z * 0.27; float souffle = sin(temps * 1.7 + ph) * 0.6 + sin(temps * 3.9 + ph * 2.3) * 0.4 + 0.5;
transformed.xz += vec2(0.8, 0.45) * souffle * vent * AMPLEUR * agite * agite;`;

// Matière unique : la couche de texture est choisie sommet par sommet (attribut "couche").
export function matiere({ vent = 0, double = false, vernis = 1, feuillage = false, ...plus } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide, ...plus });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float couche; flat varying float vC; varying vec3 vP; varying vec3 vN2; uniform float temps; uniform float vent;\n#define AMPLEUR ${vent.toFixed(4)}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvC = couche; vP = position; vN2 = normal;${vent ? VENT : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMUN}\nflat varying float vC; varying vec3 vP; varying vec3 vN2;`)
      .replace('#include <map_fragment>', `
      { int c = int(vC + 0.5); vec3 w = pow(abs(normalize(vN2)), vec3(5.0)); w /= w.x + w.y + w.z; vec3 q = vP * ECH[c];
        vec4 t = texture(tPile, vec3(q.zy, vC)) * w.x + texture(tPile, vec3(q.xz, vC)) * w.y + texture(tPile, vec3(q.xy, vC)) * w.z;
        if (c == ${M.METAL}) t = mix(t, textureLod(tPile, vec3(0.5, 0.5, vC), 12.0), 0.86); // métal propre, sans rouille
        diffuseColor.rgb = min(diffuseColor.rgb * lin(t.rgb) * GAI[c], vec3(0.92)); mH = t.a * REL[c]; mRug = RUG[c] - 0.12 * (t.a - 0.5); mMet = MET[c]; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(mRug * ${vernis.toFixed(2)}, 0.08, 1.0);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = relief(-vViewPosition, normal, mH);');
    // feuillage : éclairé comme une masse ronde, quel que soit le côté de la feuille que l'on voit
    if (feuillage) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => `matiere${vent}_${vernis}_${feuillage}`;
  return m;
}

// Le sol : huit couches fondues selon le relief, et la roche projetée sur trois axes.
export function matiereSol() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pA; attribute vec4 pB; varying vec4 vA; varying vec4 vB; varying vec3 vP; varying vec3 vN2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = pA; vB = pB; vP = position; vN2 = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMUN}\nvarying vec4 vA; varying vec4 vB; varying vec3 vP; varying vec3 vN2;
      vec4 plan(float c, vec2 dx, vec2 dy) { float e = ECH[int(c)]; vec2 q = vP.xz * e; dx *= e; dy *= e; vec4 a = textureGrad(tPile, vec3(q, c), dx, dy); vec4 b = textureGrad(tPile, vec3(q.yx * 0.23 + 0.37, c), dx.yx * 0.23, dy.yx * 0.23); return vec4(a.rgb * (0.62 + 0.76 * dot(b.rgb, vec3(0.5))), a.a); }`)
      .replace('#include <map_fragment>', `
      { vec3 n = abs(normalize(vN2)); vec3 w = pow(n, vec3(6.0)); w /= w.x + w.y + w.z; vec3 q = vP * ECH[3], gx = dFdx(vP), gy = dFdy(vP), qx = gx * ECH[3], qy = gy * ECH[3];
        vec4 c[8]; float p[8]; p[0] = vA.x; p[1] = vA.y; p[2] = vA.z; p[3] = max(vA.w, smoothstep(0.72, 0.5, n.y)); p[4] = vB.x; p[5] = vB.y; p[6] = vB.z; p[7] = vB.w;
        // seules les matières vraiment présentes sont lues : deux ou trois sur huit, le plus souvent
        float mx = 0.0; for (int i = 0; i < 8; i++) { c[i] = vec4(0.0); if (p[i] < 0.01) { p[i] = 0.0; continue; }
          if (i == 3) c[i] = textureGrad(tPile, vec3(q.zy, 3.0), qx.zy, qy.zy) * w.x + textureGrad(tPile, vec3(q.xz, 3.0), qx.xz, qy.xz) * w.y + textureGrad(tPile, vec3(q.xy, 3.0), qx.xy, qy.xy) * w.z;
          else if (i == 7) c[i] = plan(2.0, gx.xz, gy.xz) * vec4(1.12, 1.1, 1.06, 0.7); else c[i] = plan(float(i), gx.xz, gy.xz);
          p[i] += c[i].a * 0.5; mx = max(mx, p[i]); }
        vec3 col = vec3(0.0); float tot = 0.0, h = 0.0, rg = 0.0; for (int i = 0; i < 8; i++) { float k = max(0.0, p[i] - mx + 0.22); tot += k; col += c[i].rgb * k; h += c[i].a * REL[i == 7 ? 2 : i] * k; rg += RUG[i == 7 ? 2 : i] * k; }
        diffuseColor.rgb *= lin(col / tot); mH = h / tot; mRug = rg / tot; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mRug, 0.1, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = relief(-vViewPosition, normal, mH);');
  };
  return m;
}

// Le lointain : couleur déjà cuite dans les sommets, une seule lecture de texture pour lui donner du grain.
export function matiereLoin() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray tPile; varying vec3 vP;').replace('#include <map_fragment>', 'diffuseColor.rgb *= 0.55 + 0.75 * texture(tPile, vec3(vP.xz * 0.06 + vP.y * vec2(0.05, 0.08), 3.0)).a;'); };
  m.customProgramCacheKey = () => 'loin'; return m;
}
// Carreaux : sombres le jour, éclairés de l'intérieur le soir (la couleur du sommet dit combien).
export function matiereVitre() {
  const m = new THREE.MeshStandardMaterial({ color: '#1d2224', roughness: 0.16, metalness: 0.2 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lampe; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = lampe;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float lueur;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vL * lueur;'); };
  m.customProgramCacheKey = () => 'vitre'; return m;
}
export function matiereEau() {
  const m = new THREE.MeshStandardMaterial({ color: '#2c4a43', roughness: 0.07, metalness: 0.1, transparent: true, opacity: 0.86 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float temps;').replace('#include <normal_fragment_maps>', 'vec2 q = vP.xz; float z = clamp(14.0 / length(vViewPosition), 0.0, 1.0); vec2 o = vec2(sin(q.x*3.1+temps*1.1)+sin(q.y*2.3-temps*2.1+q.x)+.6*sin(q.x*9.+q.y*5.-temps*3.1), cos(q.y*1.9-temps*1.9)+cos(q.x*3.9+temps*.8-q.y)+.6*cos(q.y*7.-q.x*5.-temps*2.8)); normal = normalize(normal + (viewMatrix * vec4(o.x*.022*z, 0., o.y*.022*z, 0.)).xyz);'); };
  m.customProgramCacheKey = () => 'eau'; return m;
}
