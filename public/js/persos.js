// Relie les personnages de Kenshilike (modeles/) aux états de la simulation.
import * as THREE from 'three';
import { Humain, PERSO, preparer } from './modeles/humains.js';
import { GESTES, ST } from 'shared/sim.js';

// Le même casting à chaque partie : l'apparence ne dit donc rien sur l'identité de l'espion.
const F = 1, H = 0;
const INVITES = [ // nom, femme, taille, carrure, peau, cheveux, haut, bas, gilet, accent, corps, tête
  ['Nina', F, .97, .82, '#e0ac8a', '#8a3f22', '#7b1f2b', '#2a2326', '#2a2326', '#d9a441', { jupe: 2, bas: .5, manche: 1.8, bottes: .12 }, { cheveux: 'chignonHaut', sourire: .7, levre: 1.15, joue: 1.08 }],
  ['Hugo', H, 1.02, .96, '#d3a283', '#47301f', '#e8e6e0', '#23272e', '#23272e', '#7b1f2b', { gilet: 2, manche: 1.8, bas: .84, bottes: .12 }, { cheveux: 'court', mach: 1.05, nez: 1.08 }],
  ['Inès', F, .985, .83, '#b17f5e', '#1d1612', '#1f6f78', '#1c2024', '#e7dfd0', '#c98a35', { manche: 1.8, bas: .82, bottes: .12 }, { cheveux: 'long', levre: 1.1, mach: .92 }],
  ['Marcus', H, 1.045, 1.02, '#6d4833', '#14100e', '#39424e', '#1d2126', '#1d2126', '#b5863f', { manche: 1.8, bas: .84, bottes: .12, col: 1 }, { cheveux: 'ras', barbe: .35, mach: 1.12, nez: 1.12 }],
  ['Chloé', F, .96, .81, '#eabf9f', '#d9a860', '#f0ece2', '#3f5876', '#3f5876', '#b5533a', { manche: .9, bas: .88, bottes: .12 }, { cheveux: 'queue', sourire: .6, nez: .88, joue: 1.05 }],
  ['Victor', H, .99, .93, '#e6b797', '#a0602c', '#2f5d50', '#8c7a5c', '#8c7a5c', '#e8e6e0', { echarpe: 1, manche: 1.8, bas: .84, bottes: .12 }, { cheveux: 'boucles', sourire: .4, mach: .92, joue: 1.08 }],
  ['Yuki', F, .95, .8, '#e2b99c', '#17120f', '#23252b', '#23252b', '#c9c2b4', '#c9372c', { gilet: 2, manche: 1.8, bas: .82, bottes: .12 }, { cheveux: 'court', nez: .86, mach: .9 }],
  ['Karim', H, 1.0, .97, '#a8704c', '#1d1612', '#c9b48c', '#2b2f36', '#2b2f36', '#2b2f36', { manche: 1.8, bas: .85, bottes: .12 }, { cheveux: 'arriere', barbe: .6, nez: 1.15, sourcil: 1.2 }],
  ['Solène', F, 1.0, .84, '#d8a684', '#5a2219', '#3d3560', '#3d3560', '#3d3560', '#d9a441', { jupe: 2, bas: .34, manche: 1.3, bottes: .12 }, { cheveux: 'chignon', levre: 1.12, joue: 1.02 }],
  ['Émile', H, .97, .95, '#dbb091', '#c9c2b6', '#5a6572', '#2f3339', '#8a4a35', '#8a4a35', { gilet: 1, manche: 1.8, bas: .84, bottes: .12 }, { cheveux: 'gris', moustache: 1, age: .8, nez: 1.12 }],
  ['Rosa', F, .965, .88, '#99694b', '#241b18', '#d2694a', '#2c2a33', '#2c2a33', '#e8d9b4', { manche: 1.3, bas: .82, bottes: .12, echarpe: 1 }, { cheveux: 'boucles', sourire: .8, levre: 1.15 }],
  ['Théo', H, 1.03, .9, '#cb9a78', '#6b4a2c', '#1d1f24', '#1d1f24', '#1d1f24', '#e8e6e0', { gilet: 2, manche: 1.8, bas: .84, bottes: .12 }, { cheveux: 'queue', barbe: .2, nez: 1.02 }],
  ['Awa', F, .99, .84, '#80573e', '#14100e', '#e0b23f', '#1f2a3a', '#1f2a3a', '#1f2a3a', { manche: 1.8, bas: .83, bottes: .12 }, { cheveux: 'tresse', levre: 1.2, joue: 1.06 }],
  ['Boris', H, 1.03, 1.06, '#e6b797', '#8d7c6b', '#6b2f2a', '#33363c', '#33363c', '#c9b48c', { manche: 1.8, bas: .84, bottes: .12 }, { cheveux: 'court', barbe: .9, mach: 1.14, nez: 1.2, rond: .4 }],
  ['Maud', F, .94, .84, '#e2b99c', '#b9b2a6', '#8d9aa3', '#4a4456', '#4a4456', '#7b1f2b', { chale: 1, jupe: 2, bas: .3, manche: 1.8, bottes: .12 }, { cheveux: 'chignon', age: .8, sourire: .5 }],
  ['Diego', H, .985, .94, '#c79373', '#2f2119', '#f0ece2', '#6a5a4c', '#6a5a4c', '#2f5d50', { bretelles: 1, manche: 1.3, bas: .86, bottes: .12 }, { cheveux: 'arriere', moustache: 2, sourcil: 1.15 }],
];
export const CAST = INVITES.map(([nom, femme, taille, lar, peau, cheveux, haut, bas, gilet, extra, corps, tete], i) => {
  PERSO['spyx' + i] = { femme, taille, lar, gros: 0, peau, cheveux, clair: '#' + new THREE.Color(cheveux).lerp(new THREE.Color('#fff'), .16).getHexString(), iris: ['#5b4630', '#6f7f6a', '#5b8296', '#4a3320'][i % 4], haut, bas, gilet, extra, botte: '#1c1715', cuir: '#241d19', age: tete.age ? 1 : 0, corps: { bourse: 0, ...corps }, tete: { graine: 50 + i * 3, ...tete } };
  return { i, nom, n: 'spyx' + i, r: 'villageois', ar: null, a: null };
});

const deux = (x, z, a, az = 0) => ({ brasD: [x, 0, -z], avantD: [a, 0, -az], brasG: [x, 0, z], avantG: [a, 0, az] });
const pose = (a, b, speed = 1) => ({ dur: 1, speed, cles: [[.3, a], [.7, b]] });
const POSES = {
  look: pose({ brasD: [-.62, 0, .3], avantD: [-2.2, 0, .3], brasG: [-.4, 0, -.2], avantG: [-1.45, 0, -.75], tete: [.02, -.12, 0] },
    { brasD: [-.66, 0, .3], avantD: [-2.15, 0, .3], brasG: [-.4, 0, -.2], avantG: [-1.45, 0, -.75], tete: [-.06, .14, .04] }, .8),
  reach: pose({ brasD: [-1.5, 0, .1], avantD: [-.35, 0, 0], tete: [-.05, -.1, 0] }, { brasD: [-1.3, 0, -.2], avantD: [-.6, 0, 0], tete: [.06, .1, 0] }, 1.6),
  drink: pose({ brasD: [-.6, 0, .1], avantD: [-1.3, 0, 0], tete: [.08, 0, 0] }, { brasD: [-.95, 0, .3], avantD: [-2.1, 0, .2], tete: [-.16, 0, 0] }, 1.3),
  type: pose({ ...deux(-.75, .02, -.9), torse: [.1, 0, 0], tete: [.22, 0, 0] }, { brasD: [-.82, 0, .06], avantD: [-.75, 0, 0], brasG: [-.68, 0, .04], avantG: [-1.02, 0, 0], torse: [.12, 0, 0], tete: [.18, .06, 0] }, 5),
  warm: pose({ ...deux(-1.05, .06, -.45), torse: [.08, 0, 0] }, { ...deux(-.95, .0, -.7), torse: [.1, 0, 0] }, 1.2),
  micro: pose({ brasD: [-1.0, 0, -.1], avantD: [-.35, 0, 0], brasG: [-.3, 0, .1], avantG: [-.5, 0, 0], torse: [.42, 0, 0], tete: [.25, .3, 0] }, { brasD: [-1.12, 0, .05], avantD: [-.3, 0, 0], brasG: [-.3, 0, .1], avantG: [-.5, 0, 0], torse: [.5, 0, 0], tete: [.2, -.35, 0] }, 3),
  photo: pose({ ...deux(-1.25, .02, -.75), tete: [.06, 0, 0] }, { ...deux(-1.3, .02, -.75), tete: [.1, .03, 0] }, 1.2),
  parle: pose({ brasD: [-.9, 0, .25], avantD: [-2.1, 0, .25], torse: [.18, 0, 0], tete: [.12, .25, .12] }, { brasD: [-.95, 0, .25], avantD: [-2.05, 0, .25], torse: [.21, 0, 0], tete: [.08, .15, .16] }, 4),
  watch: pose({ brasG: [-.85, 0, -.1], avantG: [-1.55, 0, -.85], tete: [.42, .16, 0], cou: [.12, 0, 0] }, { brasG: [-.88, 0, -.1], avantG: [-1.6, 0, -.85], tete: [.46, .16, 0], cou: [.12, 0, 0] }, 1),
};

export async function chargerPersos(avance) {
  for (;;) {
    const n = CAST.filter(e => preparer(e, e.i)).length;
    avance(n / CAST.length);
    if (n === CAST.length) return;
    await new Promise(r => setTimeout(r, 60));
  }
}

const verre = new THREE.CylinderGeometry(.034, .026, .1, 14).translate(0, .02, 0);
const matVerre = new THREE.MeshStandardMaterial({ color: 0xe9b04c, roughness: .15, metalness: .1, emissive: 0x3a2000 });

const geoTel = new THREE.BoxGeometry(.15, .008, .075), matTel = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: .2, metalness: .6, emissive: 0x3a5a70 });

export class Perso {
  constructor(id, scene) {
    this.h = new Humain(CAST[id % CAST.length]);
    this.group = this.h.groupe;
    this.verre = new THREE.Mesh(verre, matVerre);
    this.verre.visible = false;
    this.h.osDe('mainD').add(this.verre);
    this.verre.position.set(0, -.1, .02); this.verre.rotation.x = 1.6;
    this.montre = new THREE.Mesh(new THREE.TorusGeometry(.03, .007, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffcf5a, metalness: .9, roughness: .25, emissive: 0x5a3a00 }));
    this.montre.rotation.x = Math.PI / 2;
    this.h.osDe('mainG').add(this.montre);
    this.tel = new THREE.Mesh(geoTel, matTel); this.tel.visible = false; this.tel.position.set(.05, -.12, .03); this.tel.rotation.x = 1.45; this.h.osDe('mainD').add(this.tel);
    this.f = 0; this.yaw = null;
    scene.add(this.group);
  }

  update(dt, x, z, yaw, st, anim, geste) {
    const h = this.h;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = yaw;
    const tour = this.yaw === null || !dt ? 0 : Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / dt;
    this.yaw = yaw;
    const nom = st === ST.watch ? 'watch' : st === ST.act ? anim : st === ST.geste ? GESTES[geste] : null, P = POSES[nom];
    if (P) {
      if (this.nom !== nom) this.f = 0;
      this.f += dt;
      const u = this.f < .45 ? this.f / .45 * .3 : .5 - .2 * Math.cos((this.f - .45) * P.speed);
      h.geste = P; h.coupDur = 1; h.coup = h.t + dt - u;
    } else if (this.nom) h.geste = null;
    this.nom = nom;
    this.verre.visible = nom === 'drink'; this.tel.visible = nom === 'photo';
    h.animer(dt, { v: st === ST.walk ? 1.7 : 0, tour: st === ST.walk ? tour : 0, mort: st === ST.dead, etat: '' });
  }

  dispose() { this.h.detruire(); }
}
