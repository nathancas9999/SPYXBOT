// Tout ce qui est dehors : ciel, soleil, ville procédurale, rues, tour sous l'étage.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const C = (r, g, b) => new THREE.Color(r, g, b);
export const AMBIANCES = {
  soir: { az: 2.45, el: .2, soleil: C(1, .56, .27), force: 7, zenith: C(.10, .20, .42), horizon: C(1.05, .55, .30), brume: C(.80, .45, .30), densite: .0021, lit: .4, lum: 3.2, nuages: 1, nuit: 0, hemi: [C(.75, .72, .85), C(.55, .36, .22), .55], lampe: 13, env: .55, ex: 1.2, ombre: C(.96, .98, 1.06), clair: C(1.04, 1, .95) },
  nuit: { az: -.8, el: .62, soleil: C(.5, .66, 1), force: 1.1, zenith: C(.004, .008, .024), horizon: C(.075, .06, .12), brume: C(.05, .045, .09), densite: .0019, lit: .5, lum: 5, nuages: .35, nuit: 1, hemi: [C(.55, .55, .8), C(.55, .35, .2), .3], lampe: 24, env: .8, ex: 1.35, ombre: C(.95, .98, 1.1), clair: C(1.04, 1, .95) },
  jour: { az: .85, el: .62, soleil: C(1, .9, .74), force: 7.5, zenith: C(.10, .27, .68), horizon: C(.62, .78, .95), brume: C(.55, .70, .88), densite: .0014, lit: .06, lum: 1.2, nuages: .9, nuit: 0, hemi: [C(.8, .9, 1), C(.5, .48, .44), .8], lampe: 5, env: .75, ex: 1.25, ombre: C(.97, 1, 1.05), clair: C(1.01, 1, .98) },
};
const HASH = 'float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n';

function ciel(A, dir) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { dir: { value: dir }, sol: { value: A.soleil }, ze: { value: A.zenith }, ho: { value: A.horizon }, br: { value: A.brume }, t: { value: 0 }, nu: { value: A.nuages }, nuit: { value: A.nuit }, disque: { value: 1 } },
    vertexShader: 'varying vec3 v; void main() { v = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww * vec4(1., 1., .99999, 1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 dir, sol, ze, ho, br; uniform float t, nu, nuit, disque; ${HASH}
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }
      float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
      void main() {
        vec3 d = normalize(v);
        float h = max(d.y, 0.), c = max(dot(d, dir), 0.);
        vec3 k = mix(ho, ze, pow(h, .38));
        k += sol * (pow(c, 7.) * mix(.32, .04, nuit) + pow(c, 90.) * mix(.72, .12, nuit));
        if (nuit > .5) {
          vec2 g = vec2(atan(d.x, d.z) * 130., d.y * 170.);
          float s = hs(floor(g)), etoile = 1. - smoothstep(.06, .38, length(fract(g) - .5));
          k += mix(vec3(.64, .79, 1.), vec3(1., .8, .61), fract(s * 493.)) * etoile
            * pow(smoothstep(.958, 1., s), 2.) * smoothstep(.04, .45, h);
          vec3 bord = normalize(cross(dir, vec3(0., 1., 0.)));
          float cratere = n2(vec2(dot(d, bord), d.y - dir.y) * 310.);
          k += sol * disque * smoothstep(.99959, .99962, c) * (2.1 + cratere * 1.6);
        } else {
          k += sol * disque * smoothstep(.99975, .99987, c) * 22.;
        }
        if (d.y > .01) {
          vec2 p = d.xz / (h + .16);
          vec2 q = p * 1.55 + t * vec2(.007, -.003);
          float w = fb(q + fb(q * 1.45) * .8);
          float a = smoothstep(.43, .71, w) * nu * smoothstep(.01, .18, h);
          float l = clamp((w - fb(q + dir.xz * .24)) * 4. + .38, 0., 1.);
          float voile = smoothstep(.47, .78, n2(p * vec2(.86, 2.6) - t * .002));
          k = mix(k, mix(ho, sol, .16), voile * mix(.24, .12, nuit) * smoothstep(.07, .42, h));
          vec3 ombre = mix(ho, ze, .63) * mix(.72, .56, nuit);
          vec3 clair = mix(ho * .42 + sol * .75, ze * .95 + sol * .055, nuit);
          k = mix(k, mix(ombre, clair, l), a * .94);
        }
        gl_FragColor = vec4(mix(br, k, smoothstep(-.04, .095, d.y)), 1.);
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

const PAS = 58, RUE = 17;
export class Exterieur {
  constructor(map, rendu) {
    const A = this.A = AMBIANCES[map.ambiance], g = this.group = new THREE.Group(), dir = this.dir = new THREE.Vector3(Math.sin(A.az) * Math.cos(A.el), Math.sin(A.el), Math.cos(A.az) * Math.cos(A.el));
    this.t = { value: 0 }; this.brouillard = new THREE.FogExp2(A.brume, A.densite);
    this.ciel = ciel(A, dir); g.add(this.ciel);
    // Lumière ambiante : le ciel réel, plus quelques panneaux chauds pour l'intérieur
    const s = new THREE.Scene(), c2 = ciel(A, dir); c2.material.uniforms.disque.value = 0; s.add(c2);
    for (const [x, z] of [[-3, 2], [3, -2], [0, 4]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, .1, 1), new THREE.MeshBasicMaterial({ color: C(1, .8, .58).multiplyScalar(A.nuit ? 3.5 : 2.2) })); p.position.set(x, 4, z); s.add(p); }
    const bas = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C(.2, .15, .11).multiplyScalar(A.nuit ? .35 : 1.1) })); bas.position.y = -3; s.add(bas);
    this.env = rendu.pm.fromScene(s, .02, .1, 2000).texture;
    const l = this.soleil = new THREE.DirectionalLight(A.soleil, A.force); l.position.copy(dir).multiplyScalar(60); l.castShadow = true; l.shadow.mapSize.setScalar(rendu.q.ombre);
    Object.assign(l.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 10, far: 110 }); l.shadow.bias = -.0003; l.shadow.normalBias = .035; l.shadow.radius = 2.2;
    g.add(l, l.target, new THREE.HemisphereLight(...A.hemi));
    this.ville(map, A); this.sol(map, A);
    if (map.altitude < 5) this.place(map, A);
  }

  ville(map, A) {
    let s = 4242 + map.altitude; const al = () => (s = (s * 16807) % 2147483647) / 2147483647, base = -map.altitude, B = [], tours = map.altitude > 5, L = [];
    const bloc = (x, z, w, d, h, y = base) => B.push([x, y + h / 2, z, w, h, d, al()]);
    for (let i = -15; i <= 15; i++) for (let j = -15; j <= 15; j++) {
      const cx = i * PAS, cz = j * PAS, D = Math.hypot(cx, cz), n = al() < .35 ? 1 : 2, t = (PAS - RUE) / n;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const x = cx + (a - (n - 1) / 2) * t, z = cz + (b - (n - 1) / 2) * t, r = Math.hypot(x, z); if (r < (tours ? 34 : 62)) continue;
        const centre = Math.exp(-(((D - 260) / 260) ** 2)); let h = 14 + al() * 34 + centre * al() ** 2.2 * 190 + (al() < .05 ? 60 : 0);
        if (tours && r < 75) h = Math.min(h, map.altitude - 16 - al() * 30); if (!tours && r < 130) h = 16 + al() * 26;
        const w = t - 1.5 - al() * 4, d = t - 1.5 - al() * 4; bloc(x, z, w, d, h);
        let top = base + h, k = 1; if (h > 45 && al() < .6) { k = .55 + al() * .25; const h2 = h * (.12 + al() * .25); if (!(tours && r < 75)) { bloc(x, z, w * k, d * k, h2, top); top += h2; } }
        if (r < 300) for (let q = 0; q < 3; q++) bloc(x + (al() - .5) * w * k * .6, z + (al() - .5) * d * k * .6, 2 + al() * 4, 2 + al() * 3, 1.2 + al() * 2, top);
        if (h > 110) { bloc(x, z, .5, .5, 16, top); L.push([x, top + 16, z]); }
      }
    }
    if (tours) { bloc(0, 0, map.w + .5, map.d + .5, map.altitude - .7); bloc(0, 0, map.w + 9, map.d + 9, map.altitude * .55); }
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff }), t = this.t;
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, { temps: t, allume: { value: A.lit }, lumi: { value: A.lum }, bas: { value: base } });
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float graine; varying float vG; varying vec3 vW, vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = graine; vW = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vNw = normal;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vG; varying vec3 vW, vNw; uniform float allume, lumi, bas; float fen, feu; vec3 teinte; ${HASH}`)
        .replace('#include <map_fragment>', `vec3 an = abs(vNw); float lar = 1.7 + 2.2 * fract(vG * 7.3), hau = 3.5; vec2 g0 = vec2((an.x > .5 ? vW.z : vW.x) / lar, (vW.y - bas) / hau), fw = fwidth(g0), i0 = floor(g0), f0 = fract(g0);
          float bx = fract(vG * 13.7) < .4 ? .03 : .16, by = fract(vG * 5.1) < .5 ? .1 : .24; vec2 w0 = smoothstep(vec2(bx) - fw, vec2(bx) + fw, f0) * smoothstep(vec2(bx * .7, by) - fw, vec2(bx * .7, by) + fw, 1. - f0);
          float net = smoothstep(.9, .35, max(fw.x, fw.y)), mur = an.y < .5 ? 1. : 0.; fen = mix(.62, w0.x * w0.y, net) * mur; float id = hs(i0 + floor(vG * 991.)), etage = hs(vec2(i0.y, floor(vG * 577.)));
          float on = mix(allume * .7, step(1. - allume * (.45 + .9 * etage), id), net); teinte = mix(vec3(1., .66, .32), vec3(.78, .9, 1.), step(.78, fract(id * 17. + etage * 3.))); feu = fen * on * (.35 + .9 * fract(id * 31.));
          float p = fract(vG * 3.7); vec3 mu = p < .3 ? vec3(.42, .36, .29) : p < .55 ? vec3(.24, .25, .27) : p < .8 ? vec3(.52, .5, .46) : vec3(.30, .17, .12); diffuseColor.rgb = mix(mu * (.8 + .2 * hs(i0)), vec3(.035, .05, .065), fen); if (mur < .5) diffuseColor.rgb = vec3(.13);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.88, .1, fen);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(0., .55, fen);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += teinte * feu * lumi * .32;');
    };
    const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, B.length), M = new THREE.Matrix4(), G = new Float32Array(B.length);
    B.forEach((b, i) => { M.makeScale(b[3], b[4], b[5]).setPosition(b[0], b[1], b[2]); I.setMatrixAt(i, M); G[i] = b[6]; }); I.geometry.setAttribute('graine', new THREE.InstancedBufferAttribute(G, 1)); I.frustumCulled = false; this.group.add(I);
    this.feux = new THREE.InstancedMesh(new THREE.SphereGeometry(.9, 8, 6), new THREE.MeshBasicMaterial({ color: C(9, .5, .3), fog: false }), Math.max(1, L.length)); this.feux.count = L.length; L.forEach((p, i) => this.feux.setMatrixAt(i, M.makeTranslation(...p))); this.feux.frustumCulled = false; this.group.add(this.feux);
  }

  sol(map, A) {
    const m = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: .9 }), t = this.t, place = map.altitude < 5;
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, { temps: t, nuitR: { value: A.lit } });
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float temps, nuitR; vec3 lueur; ${HASH}
        vec3 voie(float tr, float lo, float id, inout vec3 c, float px) { vec3 e = vec3(0.); float a = abs(tr); float r = smoothstep(6. + px, 6., a); c = mix(c, vec3(.045), r); c = mix(c, vec3(.55), r * smoothstep(.12 + px, .1, a) * step(.5, fract(lo / 6.)) * min(1., .2 / max(px, .2)));
          for (int k = 0; k < 2; k++) { float s = k == 0 ? 1. : -1., v = lo * s - temps * (9. + 5. * hs(vec2(id, s))), n = floor(v / 19.), f = fract(v / 19.) * 19. - 9.; if (hs(vec2(n, id * 3. + s)) > .45) { vec2 p = vec2(tr - s * 3., f); float ca = step(abs(p.x), .95) * step(abs(p.y), 2.1); c = mix(c, mix(vec3(.6), vec3(.35, .05, .04), step(.5, hs(vec2(n, id)))) * .5, ca * r);
            e += r * (vec3(1., .85, .6) * exp(-dot(p - vec2(0., 3.4), p - vec2(0., 3.4)) * .35) * 2.2 + vec3(1., .06, .03) * exp(-dot(p + vec2(0., 2.4), p + vec2(0., 2.4)) * 1.6) * 3.); } } return e; }`)
        .replace('#include <map_fragment>', `vec2 q = vW.xz + ${(PAS / 2).toFixed(1)}, b = floor(q / ${PAS}.), f = (fract(q / ${PAS}.) - .5) * ${PAS}.; vec2 R = ${(PAS / 2).toFixed(1)} - abs(f); vec2 S = sign(f) * R * -1.; float px = length(fwidth(vW.xz)); vec3 c = vec3(.27, .26, .25) * (.85 + .15 * hs(floor(vW.xz / 1.5))); lueur = vec3(0.); float D = length(vW.xz);
          ${place ? 'if (D > 58.) {' : '{'} vec2 rid = b + step(0., f); if (R.x < 8.5) lueur += voie(S.x, vW.z, rid.x, c, px); if (R.y < 8.5) lueur += voie(S.y, vW.x, rid.y + 50., c, px);
          float bord = min(R.x, R.y); vec2 lp = vec2(R.x < R.y ? R.x - 7.4 : R.y - 7.4, mod(R.x < R.y ? vW.z : vW.x, 21.) - 10.5); lueur += vec3(1., .55, .22) * exp(-dot(lp, lp) * .035) * .75; }
          ${place ? 'if (D <= 58.) { vec2 g = vW.xz / 1.6, ff = abs(fract(g) - .5); float jo = smoothstep(.5, .47, max(ff.x, ff.y)); c = mix(vec3(.12), vec3(.42, .37, .30) * (.82 + .3 * hs(floor(g))), mix(.8, jo, smoothstep(.5, .1, px))); float he = step(33., D) * step(D, 47.) * step(.42, abs(fract(atan(vW.x, vW.z) / 1.5708) - .5) + .1 + .2); if (abs(vW.x) > 5. && abs(vW.z) > 5. && D > 34. && D < 48.) c = vec3(.07, .115, .035) * (.7 + .6 * hs(floor(vW.xz * 5.))); }' : ''}
          diffuseColor.rgb = c;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lueur * nuitR * 1.5;');
    };
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200).rotateX(-Math.PI / 2), m); p.position.y = -map.altitude; p.receiveShadow = place; this.group.add(p);
  }

  // Le musée est au sol : une place, des arbres, des réverbères
  place(map, A) {
    const n = 46, y0 = -map.altitude, tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .24, 3.4, 8).translate(0, 1.7, 0), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: .95 }), n), ico = new THREE.IcosahedronGeometry(1, 12), geo = mergeVertices(ico.deleteAttribute('uv').deleteAttribute('normal')), p = geo.attributes.position, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * Math.sin(x * 7 + y * 5) * Math.sin(z * 6 + y * 3) + .11 * Math.sin(x * 17 + z * 13) * Math.sin(y * 15) + .07 * Math.sin(x * 41 + y * 23) * Math.sin(z * 37 - y * 19); p.setXYZ(i, x * k, y * k, z * k); } geo.computeVertexNormals();
    const fe = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 }), n * 4); let s = 77; const al = () => (s = (s * 16807) % 2147483647) / 2147483647, col = C(0, 0, 0);
    for (let i = 0; i < n; i++) { let a = i / n * 6.283 + al() * .06, r = 38 + (i % 2) * 7 + al() * 2; const x = Math.sin(a) * r, z = Math.cos(a) * r, h = .85 + al() * .5; tr.setMatrixAt(i, M.compose(V.set(x, y0, z), Q.identity(), S.setScalar(h)));
      for (let k = 0; k < 4; k++) { const b = k * 1.7 + al(), e = (k ? 1.2 : 1.75) * h * (.8 + al() * .4); fe.setMatrixAt(i * 4 + k, M.compose(V.set(x + (k ? Math.sin(b) * 1.2 * h : 0), y0 + (k ? 3.6 + al() : 4.6) * h, z + (k ? Math.cos(b) * 1.2 * h : 0)), Q.setFromAxisAngle(S.set(0, 1, 0), b * 2), S.set(e, e * .85, e))); fe.setColorAt(i * 4 + k, col.setRGB(.13 + al() * .1, .2 + al() * .08, .05)); } }
    tr.castShadow = fe.castShadow = false; this.group.add(tr, fe);
    const m = 16, po = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .09, 4.4, 8).translate(0, 2.2, 0), new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: .4, metalness: .8 }), m), bo = new THREE.InstancedMesh(new THREE.SphereGeometry(.26, 16, 12), new THREE.MeshBasicMaterial({ color: C(7, 4.4, 2.1) }), m);
    for (let i = 0; i < m; i++) { const a = (i + .5) / m * 6.283, x = Math.sin(a) * 31, z = Math.cos(a) * 31; po.setMatrixAt(i, M.makeTranslation(x, y0, z)); bo.setMatrixAt(i, M.makeTranslation(x, y0 + 4.6, z)); } this.group.add(po, bo);
  }

  update(t, cam) { this.t.value = t; this.ciel.material.uniforms.t.value = t; this.ciel.position.copy(cam.position); this.feux.visible = t % 1.6 < .9; }
  poser(rendu) {
    rendu.n = -1; const { scene, fin } = rendu, U = fin.material.uniforms; scene.add(this.group); scene.fog = this.brouillard; scene.environment = this.env; scene.environmentIntensity = this.A.env;
    U.ex.value = this.A.ex; U.ombre.value.copy(this.A.ombre); U.clair.value.copy(this.A.clair);
    if (this.soleil.shadow.mapSize.x !== rendu.q.ombre) { this.soleil.shadow.mapSize.setScalar(rendu.q.ombre); this.soleil.shadow.map?.dispose(); this.soleil.shadow.map = null; }
  }
}
