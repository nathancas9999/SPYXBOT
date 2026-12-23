// Chaîne de rendu : reflets du sol, image HDR, occlusion ambiante, bloom, étalonnage.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const QUALITES = {
  rapide: { nom: 'Rapide', echelle: 1, max: 1, ms: 2, ao: false, reflet: 0, ombre: 2048 },
  eleve:  { nom: 'Élevé', echelle: 1, max: 1.5, ms: 4, ao: true, reflet: .5, ombre: 4096 },
  ultra:  { nom: 'Ultra', echelle: 1.3, max: 2, ms: 4, ao: true, reflet: 1, ombre: 4096 },
};
const VS = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const passe = (fragmentShader, uniforms, plus = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...plus }));
const cible = (w = 4, h = 4, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });

const AO = `varying vec2 u; uniform sampler2D tD; uniform mat4 inv; uniform vec2 px; uniform float foc;
vec3 P(vec2 q) { vec4 c = inv * vec4(vec3(q, textureLod(tD, q, 0.).r) * 2. - 1., 1.); return c.xyz / c.w; }
void main() {
  vec3 p = P(u); if (-p.z > 90.) { gl_FragColor = vec4(1.); return; }
  vec3 r = P(u + vec2(px.x, 0.)) - p, l = p - P(u - vec2(px.x, 0.)), t = P(u + vec2(0., px.y)) - p, b = p - P(u - vec2(0., px.y));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
  float R = .75, k = R * foc / -p.z, a = 0., rot = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  k = clamp(k, 4. * px.y, .25);
  for (int i = 0; i < 16; i++) { float f = (float(i) + .5) / 16., g = float(i) * 2.39996 + rot; vec3 v = P(u + vec2(cos(g) * px.x / px.y, sin(g)) * f * k) - p;
    float d2 = dot(v, v); a += max(0., dot(v, n) - .012 * -p.z * .12 - .008) / (d2 + .02) * smoothstep(R * R, 0., d2) * R; }
  gl_FragColor = vec4(vec3(clamp(1. - a * .17, 0., 1.)), 1.);
}`;
const FLOU = `varying vec2 u; uniform sampler2D tA, tD; uniform vec2 pas; uniform float n, f;
float z(vec2 q) { float d = textureLod(tD, q, 0.).r; return n * f / (f - d * (f - n)); }
void main() { float c = z(u), s = 0., w = 0.; for (int i = -3; i <= 3; i++) { vec2 q = u + pas * float(i); float k = exp(-float(i * i) * .13) * max(0., 1. - abs(z(q) - c) / (.06 * c * .3 + .05)); s += texture2D(tA, q).r * k; w += k; } gl_FragColor = vec4(vec3(s / max(w, 1e-4)), 1.); }`;
const BAS = `varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float seuil;
vec3 S(vec2 o) { vec3 c = min(texture2D(t, u + o * px).rgb, vec3(24.)); return c; }
void main() { vec3 c = S(vec2(0.)) * 4. + S(vec2(-1.)) + S(vec2(1.)) + S(vec2(1., -1.)) + S(vec2(-1., 1.)); c /= 8.; if (seuil > 0.) { float l = max(c.r, max(c.g, c.b)); c *= max(0., l - seuil) / max(l, 1e-3); } gl_FragColor = vec4(c, 1.); }`;
const HAUT = `varying vec2 u; uniform sampler2D t; uniform vec2 px;
void main() { vec3 c = vec3(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) c += texture2D(t, u + vec2(i, j) * px).rgb * float((2 - abs(i)) * (2 - abs(j))); gl_FragColor = vec4(c / 16., 1.); }`;
const FIN = `varying vec2 u; uniform sampler2D tC, tA, tB; uniform vec2 px; uniform float ex, ao, t, noir; uniform vec3 ombre, clair;
vec3 agx(vec3 c) {
  c = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * max(c, vec3(1e-9));
  c = clamp((log2(c) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(1.18)); c = l + (c - l) * 1.28;
  c = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * c;
  return clamp(c, 0., 1.);
}
vec3 lire(vec2 q) { vec3 c = texture2D(tC, q).rgb; if (ao > 0.) { float a = texture2D(tA, q).r, l = dot(c, vec3(.3, .6, .1)); c *= mix(vec3(1.), mix(vec3(a * a, a * a * .985 + .015 * a, a * a * .95 + .05 * a), vec3(1.), smoothstep(1.2, 5., l)), ao); } return agx((c + texture2D(tB, q).rgb * .075) * ex); }
void main() {
  vec3 c = lire(u), a = lire(u + vec2(px.x, 0.)), b = lire(u - vec2(px.x, 0.)), d = lire(u + vec2(0., px.y)), e = lire(u - vec2(0., px.y));
  c = clamp(c + (c * 4. - a - b - d - e) * .11, min(c, min(min(a, b), min(d, e))), max(c, max(max(a, b), max(d, e)))); // netteté sans halo
  float l = dot(c, vec3(.2126, .7152, .0722)); c *= mix(ombre, clair, smoothstep(.05, .75, l));
  vec2 v = u - .5; c *= 1. - .55 * smoothstep(.18, .95, dot(v, v) * 1.9);
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(t) * 91., vec2(.06711056, .00583715)))) - .5) * .014;
  gl_FragColor = vec4(c * (1. - noir), 1.);
}`;

export class Rendu {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, .12, 4000);
    this.pm = new THREE.PMREMGenerator(r);
    this.ao = passe(AO, { tD: null, inv: new THREE.Matrix4(), px: new THREE.Vector2(), foc: 1 });
    this.flou = passe(FLOU, { tA: null, tD: null, pas: new THREE.Vector2(), n: .12, f: 4000 });
    this.bas = passe(BAS, { t: null, px: new THREE.Vector2(), seuil: 0 });
    this.haut = passe(HAUT, { t: null, px: new THREE.Vector2() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fin = passe(FIN, { tC: null, tA: null, tB: null, px: new THREE.Vector2(), ex: 1, ao: 1, t: 0, noir: 0, ombre: new THREE.Color(1, 1, 1), clair: new THREE.Color(1, 1, 1) });
    // Miroir horizontal à hauteur du sol ; sa texture est lue, floutée, par la matière du sol
    this.miroir = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 4, textureHeight: 4, clipBias: .001, multisample: 0 });
    this.miroir.rotation.x = -Math.PI / 2; this.miroir.updateMatrixWorld();
    const m = this.miroir.getRenderTarget().texture; m.generateMipmaps = true; m.minFilter = THREE.LinearMipmapLinearFilter;
    this.U = { tReflet: { value: m }, mReflet: this.miroir.material.uniforms.textureMatrix, reflet: { value: 1 } };
    this.regler('eleve');
    addEventListener('resize', () => this.taille());
  }
  regler(q) {
    this.q = QUALITES[q]; this.rt?.dispose(); this.rt?.depthTexture?.dispose();
    this.rt = cible(4, 4, { samples: this.q.ms, depthBuffer: true }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.a1 ||= cible(4, 4, { type: THREE.UnsignedByteType }); this.a2 ||= cible(4, 4, { type: THREE.UnsignedByteType }); this.b ||= Array.from({ length: 6 }, () => cible());
    this.U.reflet.value = this.q.reflet ? 1 : 0; this.n = -1;
    this.taille();
  }
  taille() {
    const k = Math.min(devicePixelRatio * this.q.echelle, this.q.max), W = Math.max(2, Math.round(innerWidth * k)), H = Math.max(2, Math.round(innerHeight * k));
    this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix();
    this.rt.setSize(W, H); const w = W >> 1, h = H >> 1; this.a1.setSize(w, h); this.a2.setSize(w, h); this.b.forEach((t, i) => t.setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1))));
    this.miroir.getRenderTarget().setSize(Math.max(2, Math.round(W * (this.q.reflet || .01) * .7)), Math.max(2, Math.round(H * (this.q.reflet || .01) * .7)));
  }
  dessiner(p, vers) { this.r.setRenderTarget(vers); p.render(this.r); }
  image(t) {
    const { r, scene, cam, rt } = this, auto = r.autoClear;
    r.info.reset(); cam.updateMatrixWorld();
    // Hors Ultra, ombres et reflets se calculent une image sur deux, chacun leur tour
    const n = this.n = (this.n ?? -1) + 1, tout = n < 3 || this.q.reflet === 1;
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = tout || n % 2 === 0;
    if (this.q.reflet && (tout || n % 2)) { this.miroir.getReflectionCamera(cam).layers.set(0); this.miroir.onBeforeRender(r, scene, cam); r.shadowMap.needsUpdate = false; }
    r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
    if (this.q.ao) {
      const A = this.ao.material.uniforms, F = this.flou.material.uniforms, px = [2 / this.W, 2 / this.H];
      A.tD.value = F.tD.value = rt.depthTexture; A.inv.value.copy(cam.projectionMatrixInverse); A.px.value.set(...px); A.foc.value = cam.projectionMatrix.elements[5] * .5; this.dessiner(this.ao, this.a1);
      F.tA.value = this.a1.texture; F.pas.value.set(px[0], 0); this.dessiner(this.flou, this.a2); F.tA.value = this.a2.texture; F.pas.value.set(0, px[1]); this.dessiner(this.flou, this.a1);
    }
    const B = this.bas.material.uniforms, C = this.haut.material.uniforms;
    this.b.forEach((c, i) => { const s = i ? this.b[i - 1] : rt; B.t.value = s.texture; B.px.value.set(1 / s.width, 1 / s.height); B.seuil.value = i ? 0 : .9; this.dessiner(this.bas, c); });
    r.autoClear = false;
    for (let i = this.b.length - 1; i > 0; i--) { const s = this.b[i]; C.t.value = s.texture; C.px.value.set(1 / s.width, 1 / s.height); this.dessiner(this.haut, this.b[i - 1]); }
    r.autoClear = auto;
    const E = this.fin.material.uniforms; E.tC.value = rt.texture; E.tA.value = this.a1.texture; E.tB.value = this.b[0].texture; E.px.value.set(1 / this.W, 1 / this.H); E.ao.value = this.q.ao ? 1 : 0; E.t.value = t;
    this.dessiner(this.fin, null);
  }
}

// ---------- Matières calculées une fois par la carte graphique : couleur, relief, rugosité ----------
const BRUIT = `
float H(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float N(vec2 p, vec2 per) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = mod(i, per), b = mod(i + 1., per); return mix(mix(H(a), H(vec2(b.x, a.y)), f.x), mix(H(vec2(a.x, b.y)), H(b), f.x), f.y); }
float F(vec2 p, vec2 per) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * N(p, per); p *= 2.; per *= 2.; a *= .5; } return s; }
float veine(vec2 p, float s) { vec2 L = vec2(997.); float w = F(p * 1.3 + s * 31., L) * 2.4; float a = abs(sin((p.x * .8 + p.y * 1.7 + w * 2.2 + s) * 2.1)), b = abs(sin((p.x * 1.9 - p.y + F(p * 2.6 + s * 7., L) * 5.) * 1.7)); return pow(1. - a, 9.) * .75 + pow(1. - b, 22.) * .5; }`;
const RECETTES = { // q : uv de 0 à 1 ; c couleur linéaire, r rugosité, h hauteur en mètres ; côté = taille réelle
  marbre: [4, `vec2 g = q * 4., i = floor(g), f = fract(g); float s = H(i + .5), d = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), j = smoothstep(.0015, .004, d), v = veine(f * 1.4 + i * 3.1, s * 9.), n = F(f * 5. + s * 40., vec2(997.));
    bool nr = mod(i.x + i.y, 2.) > .5; c = nr ? mix(vec3(.022, .03, .031), vec3(.16, .15, .12), v * .8) * (.7 + .6 * n) : mix(vec3(.62, .57, .49), vec3(.30, .26, .22), v * .75) * (.82 + .3 * n); c *= .93 + .14 * s; c = mix(vec3(.12, .1, .08), c, j); r = mix(.7, .13 + .1 * n, j); h = j * .0012;`],
  chene: [4, `vec2 g = vec2(q.x * 3., q.y * 25.); float l = floor(g.y), dec = H(vec2(l, 3.)); g.x += dec; float k = mod(floor(g.x), 3.), s = H(vec2(k, l) + 7.); vec2 f = vec2(fract(g.x), fract(g.y)); float d = min(min(f.x, 1. - f.x) * 1.333, min(f.y, 1. - f.y) * .16), j = smoothstep(.0008, .0028, d);
    vec2 p = vec2(f.x * 1.6 + s * 37., f.y * .9 + s * 11.); float w = F(p * vec2(1.2, 3.), vec2(997.)), an = sin((p.y * 11. + w * 9. + s * 6.) * 2.4) * .5 + .5, fi = F(p * vec2(6., 150.), vec2(9973.));
    c = mix(vec3(.23, .115, .05), vec3(.46, .27, .135), an * .5 + fi * .6) * (.68 + .6 * s); c *= .8 + .35 * fi; c = mix(vec3(.02, .011, .006), c, j); r = mix(.8, .27 + .22 * fi, j); h = j * .0015 + fi * .0004;`],
  beton: [6, `float n = F(q * 5., vec2(5.)), m = F(q * 24., vec2(24.)), g = F(q * 160., vec2(160.)); vec2 f = fract(q * 2.); float d = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * 3., j = smoothstep(.003, .007, d);
    c = vec3(.33, .335, .33) * (.62 + .6 * n + .22 * (m - .5) + .1 * (g - .5)); c = mix(vec3(.05), c, j); r = mix(.8, .2 + .22 * m, j); h = j * .002 + m * .0004;`],
  platre: [3, `float n = F(q * 6., vec2(6.)), m = F(q * 70., vec2(70.)); c = vec3(.86 + .12 * n + .05 * (m - .5)); r = .82 + .12 * m; h = m * .0011 + n * .002;`],
  pierre: [3, `vec2 g = vec2(q.x * 3., q.y * 6.); float l = floor(g.y); g.x += .5 * mod(l, 2.); vec2 i = vec2(mod(floor(g.x), 3.), l), f = fract(g); float s = H(i + 2.), d = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y) * .5), j = smoothstep(.004, .012, d), n = F(q * 10., vec2(10.)), m = F(q * 90., vec2(90.));
    c = vec3(.56, .49, .39) * (.66 + .34 * s) * (.6 + .6 * n + .25 * (m - .5)); c = mix(c * .35, c, j); r = .8 + .15 * m; h = j * .007 + n * .004 + m * .0016;`],
  noyer: [2.4, `vec2 g = vec2(q.x * 4., q.y); float k = floor(g.x), s = H(vec2(k, 5.)); vec2 f = vec2(fract(g.x), q.y); float j = smoothstep(.004, .012, min(f.x, 1. - f.x)); vec2 p = vec2(f.x * .8 + s * 21., f.y * 1.6 + s * 9.);
    float w = F(p * vec2(2.6, 1.), vec2(997.)), an = sin((p.x * 8. + w * 8.) * 2.6) * .5 + .5, fi = F(p * vec2(120., 5.), vec2(9973.)); c = mix(vec3(.05, .024, .012), vec3(.2, .1, .05), an * .5 + fi * .55) * (.75 + .5 * s); c = mix(vec3(.004), c, j); r = .38 + .25 * fi; h = j * .004 + fi * .0004;`],
};
const cuits = {};
export function matiereCuite(r, nom, o = {}) {
  if (!cuits[nom]) {
    const [cote, code] = RECETTES[nom], N = 2048;
    const faire = (sortie, srgb) => {
      const c = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, anisotropy: 12 });
      const p = passe(`precision highp float; varying vec2 u; ${BRUIT} void M(vec2 q, out vec3 c, out float r, out float h) { q = fract(q); ${code} }
        void main() { vec3 c; float r, h; M(u, c, r, h); ${sortie} }`, {});
      const av = r.getRenderTarget(); r.setRenderTarget(c); p.render(r); r.setRenderTarget(av); p.material.dispose(); return c.texture;
    };
    cuits[nom] = { cote, map: faire('gl_FragColor = vec4(c, 1.);', true), roughnessMap: faire('gl_FragColor = vec4(1., r, 0., 1.);'),
      normalMap: faire(`float e = 1. / ${N}., hx, hy; vec3 z; float y; M(u + vec2(e, 0.), z, y, hx); M(u + vec2(0., e), z, y, hy); vec3 n = normalize(vec3(h - hx, h - hy, e * ${cote.toFixed(2)})); gl_FragColor = vec4(n * .5 + .5, 1.);`) };
  }
  const { cote, ...t } = cuits[nom], m = new THREE.MeshStandardMaterial({ ...t, ...o }); m.userData.cote = cote; return m;
}
/** Sol poli : ajoute le reflet de la scène, d'autant plus flou que la matière est rugueuse. */
export function solPoli(m, U, force = 1) {
  m.envMapIntensity = .35;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.uniforms.forceR = { value: force };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mReflet; varying vec4 vR; varying vec3 vPm;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 pm = modelMatrix * vec4(transformed, 1.); vPm = pm.xyz; vR = mReflet * vec4(pm.x, -pm.z, 0., 1.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tReflet; uniform float reflet, forceR; varying vec4 vR; varying vec3 vPm;')
      .replace('#include <opaque_fragment>', `if (reflet > 0.) { vec2 q = vR.xy / vR.w; vec3 nm = inverseTransformDirection(normal, viewMatrix); q += nm.xz * .05; float lod = clamp((roughnessFactor - .08) * 11., 0., 5.), e = exp2(lod) * .0011; vec3 rf = vec3(0.);
        for (int i = 0; i < 5; i++) { float a = float(i) * 2.4; rf += textureLod(tReflet, q + vec2(cos(a), sin(a)) * e * sqrt(float(i)), lod).rgb; } rf = min(rf / 5., vec3(6.));
        float fr = .045 + .75 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.); outgoingLight = outgoingLight * (1. - fr * .6 * forceR) + rf * fr * forceR * (1. - roughnessFactor * .7); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'solPoli'; return m;
}
