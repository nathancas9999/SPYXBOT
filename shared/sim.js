// Simulation du jeu : aucune dépendance au rendu. Tourne dans le navigateur (solo) ou sur le serveur (à deux).
import { MAPS, layoutMap, railPos, RAIL } from './maps.js';

export const STEP = 1 / 30;
export const ROUND_TIME = 120, EXTRACT_TIME = 10, NB_BOTS = 15, NB_MISSIONS = 5, MISSIONS_EQUIPE = 4;
export const MONTRE = { gain: 30, duree: 2.2, attente: 5 };
export const ST = { idle: 0, walk: 1, act: 2, watch: 3, dead: 4, geste: 5 };
export const GESTES = ['micro', 'photo', 'parle'];
const SPEED = 1.7, TURN = 7, RADIUS = .28, RELOAD = 4, PORTEE = 1;
export const OBSERVATION = 7;
const RECHARGE_BAVARDAGE = 8;

// tells : maladresses de l'IA espionne. eye : acuité de l'IA sniper.
export const LEVELS = { facile: { tells: .2, eye: .55 }, normal: { tells: .1, eye: .75 }, difficile: { tells: .03, eye: 1.2 } };

// hint : ce que le sniper sait de la mission.
export const KINDS = {
  longue:      { hint: `Fixer un objet ${OBSERVATION} secondes` },
  orbite:      { hint: "Faire le tour complet d'un objet" },
  tour:        { hint: 'Passer dans toutes les pièces' },
  filature:    { hint: 'Suivre un invité de près' },
  statique:    { hint: 'Rester planté 6 secondes au milieu de rien' },
  allerretour: { hint: "Faire l'aller-retour entre deux objets" },
  micro:       { hint: 'Poser un micro sous un objet', geste: 0, dur: 2.6 },
  photo:       { hint: 'Photographier un objet', geste: 1, dur: 2.4 },
  contact:     { hint: "Murmurer à l'oreille d'un invité", geste: 2, dur: 2.6 },
};

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dirOf = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
export const viser = (o, x, y, z) => ({ yaw: Math.atan2(x - o.x, z - o.z), pitch: Math.atan2(y - o.y, Math.hypot(x - o.x, z - o.z)) });

function rngFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distance entre un rayon et l'axe vertical d'un personnage. */
export function rayMiss(o, d, x, z) {
  let best = Infinity;
  for (let y = .15; y <= 1.75; y += .1) {
    const vx = x - o.x, vy = y - o.y, vz = z - o.z, t = Math.max(0, vx * d[0] + vy * d[1] + vz * d[2]);
    best = Math.min(best, Math.hypot(vx - d[0] * t, vy - d[1] * t, vz - d[2] * t));
  }
  return best;
}
/** Distance d'entrée d'un rayon dans une boîte, Infinity s'il la manque. */
export function rayBox(o, d, b) {
  let a = 0, z = Infinity;
  for (const [p, v, lo, hi] of [[o.x, d[0], b.x0, b.x1], [o.y, d[1], b.y0, b.y1], [o.z, d[2], b.z0, b.z1]]) {
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return Infinity; continue; }
    const t1 = (lo - p) / v, t2 = (hi - p) / v;
    a = Math.max(a, Math.min(t1, t2)); z = Math.min(z, Math.max(t1, t2));
  }
  return a <= z ? a : Infinity;
}
export function voit(o, x, y, z, boites) {
  const l = Math.hypot(x - o.x, y - o.y, z - o.z), d = [(x - o.x) / l, (y - o.y) / l, (z - o.z) / l];
  return boites.every(b => rayBox(o, d, b) > l);
}

export class Nav {
  constructor(layout, cell = .25, clear = .33) {
    const { w, d } = layout.map;
    Object.assign(this, { cell, w, d, nx: Math.round(w / cell), nz: Math.round(d / cell) });
    this.blocked = new Uint8Array(this.nx * this.nz);
    for (let i = 0; i < this.blocked.length; i++) {
      const [x, z] = this.pos(i);
      const out = Math.abs(x) > w / 2 - clear || Math.abs(z) > d / 2 - clear;
      this.blocked[i] = out || layout.solids.some(b => x > b[0] - clear && x < b[2] + clear && z > b[1] - clear && z < b[3] + clear) ? 1 : 0;
    }
  }
  pos(i) { return [(i % this.nx + .5) * this.cell - this.w / 2, (Math.floor(i / this.nx) + .5) * this.cell - this.d / 2]; }
  at(x, z) {
    return clamp(Math.floor((z + this.d / 2) / this.cell), 0, this.nz - 1) * this.nx + clamp(Math.floor((x + this.w / 2) / this.cell), 0, this.nx - 1);
  }
  nearest(x, z) {
    const i = this.at(x, z);
    if (!this.blocked[i]) return i;
    let best = i, bd = Infinity;
    for (let j = 0; j < this.blocked.length; j++) if (!this.blocked[j]) {
      const [a, b] = this.pos(j), dd = (a - x) ** 2 + (b - z) ** 2;
      if (dd < bd) { bd = dd; best = j; }
    }
    return best;
  }
  clearLine(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .1);
    for (let k = 1; k < n; k++) if (this.blocked[this.at(ax + (bx - ax) * k / n, az + (bz - az) * k / n)]) return false;
    return true;
  }
  path(ax, az, bx, bz) {
    if (this.clearLine(ax, az, bx, bz)) return [[bx, bz]];
    const s = this.nearest(ax, az), g = this.nearest(bx, bz), [gx, gz] = this.pos(g), { nx, nz } = this;
    const cost = new Float32Array(nx * nz).fill(Infinity), from = new Int32Array(nx * nz).fill(-1), shut = new Uint8Array(nx * nz);
    const heap = [];
    const push = (f, i) => {
      let k = heap.push([f, i]) - 1;
      while (k && heap[(k - 1) >> 1][0] > heap[k][0]) { const p = (k - 1) >> 1; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ;) {
          let m = k; const l = 2 * k + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]]; k = m;
        }
      }
      return top[1];
    };
    cost[s] = 0; push(0, s);
    while (heap.length) {
      const i = pop();
      if (i === g) break;
      if (shut[i]) continue;
      shut[i] = 1;
      const cx = i % nx, cz = Math.floor(i / nx);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const X = cx + dx, Z = cz + dz;
        if ((!dx && !dz) || X < 0 || Z < 0 || X >= nx || Z >= nz) continue;
        const j = Z * nx + X;
        if (this.blocked[j] || (dx && dz && (this.blocked[cz * nx + X] || this.blocked[Z * nx + cx]))) continue;
        const c = cost[i] + (dx && dz ? 1.414 : 1);
        if (c < cost[j]) {
          cost[j] = c; from[j] = i;
          const [px, pz] = this.pos(j);
          push(c + Math.hypot(px - gx, pz - gz) / this.cell, j);
        }
      }
    }
    if (from[g] < 0) return null;
    const pts = [[bx, bz]];
    for (let i = from[g]; i !== s && i >= 0; i = from[i]) pts.unshift(this.pos(i));
    const out = [];
    let [x, z] = [ax, az];
    for (let k = 0; k < pts.length;) {
      let far = k;
      for (let m = pts.length - 1; m > k; m--) if (this.clearLine(x, z, ...pts[m])) { far = m; break; }
      out.push(pts[far]); [x, z] = pts[far]; k = far + 1;
    }
    return out;
  }
}

export class Sim {
  constructor({ map = 'musee', bots = NB_BOTS, spyAI = false, sniperAI = false, level = 'normal', seed = Math.random() * 2 ** 32, endless = false, kinds = null, espions = 1 } = {}) {
    this.map = MAPS.find(m => m.id === map) || MAPS[0];
    this.layout = layoutMap(this.map);
    this.nav = new Nav(this.layout);
    this.rng = rngFrom(seed);
    this.level = LEVELS[level] || LEVELS.normal;
    Object.assign(this, { spyAI, sniperAI, endless, t: 0, left: ROUND_TIME, over: null, overT: 0, events: [], reports: [], reload: 0, extract: 0, montreA: 0, aim: { a: 0, h: RAIL.h0, yaw: Math.PI, pitch: -.3 } });
    const n = bots + 1;
    // Un ou deux espions, chacun avec ses missions. Le nombre d'invités ne change pas.
    this.equipe = this.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, espions).map((id, k) => ({ n: k, id, mort: false, missions: [], bavardageA: 0, input: { mx: 0, mz: 0 } }));
    this.chars = [];
    for (let id = 0; id < n; id++) {
      const [x, z] = this.freeSpot();
      this.chars.push({
        id, x, z, yaw: this.rand(-Math.PI, Math.PI), mode: 'idle', timer: this.rand(.1, 2.5), slot: null, path: null, script: [], step: null, actT: 0,
        watchT: 0, moving: false, push: 0, stuck: 0, recents: [], glitchT: 0, glitchYaw: 0, sus: 0, obs: { yaw: 0, turn: 0, flips: 0, was: false, still: 0 },
      });
    }
    const pool = kinds ? [...kinds] : this.shuffle(Object.keys(KINDS)), nb = espions > 1 ? MISSIONS_EQUIPE : NB_MISSIONS;
    if (!endless) for (const S of this.equipe) S.missions = pool.splice(0, nb).map(k => this.makeMission(k));
    if (sniperAI) this.hunter = { target: 0, hold: 0, lock: 0, viewT: 9, but: 0, x: 0, y: 1.2, z: 0 };
  }

  get spy() { return this.equipe[0].id; }
  get missions() { return this.equipe[0].missions; }
  estEspion(id) { return this.equipe.some(S => S.id === id); }

  rand(a, b) { return a + (b - a) * this.rng(); }
  pick(l) { return l[Math.floor(this.rng() * l.length)]; }
  shuffle(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
  emit(type, to = 'all', data = {}) { this.events.push({ type, to, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  freeSpot(marge = 0) {
    for (let k = 0; k < 300; k++) {
      const x = this.rand(-this.map.w / 2 + .7, this.map.w / 2 - .7), z = this.rand(-this.map.d / 2 + .7, this.map.d / 2 - .7);
      if (this.nav.blocked[this.nav.at(x, z)] || this.chars?.some(c => Math.hypot(c.x - x, c.z - z) < .9)) continue;
      if (marge && (this.layout.slots.some(s => Math.hypot(s.x - x, s.z - z) < marge) || !this.nav.path(x, z, this.layout.slots[0].x, this.layout.slots[0].z))) continue;
      return [x, z];
    }
    return [this.layout.rooms[0].x, this.layout.rooms[0].z];
  }

  // ---------- Missions : chacune demande un comportement que les bots n'ont jamais ----------
  makeMission(kind) {
    const m = { kind, p: 0, done: false }, P = this.layout.props, agir = P.filter(p => p.def.label), pris = this.missionsProps ||= new Set();
    const objet = l => { const q = l.filter(p => !pris.has(p.index)), p = this.pick(q.length ? q : l); pris.add(p.index); return p; };
    const invite = () => this.pick(this.chars.filter(c => !this.estEspion(c.id) && c.id !== this.cibleId)).id;
    if (kind === 'longue') { const p = objet(agir); m.prop = p.index; m.txt = `Fixe ${p.def.nom} pendant ${OBSERVATION} s`; }
    if (kind === 'orbite') { const p = objet(P.filter(q => q.def.tour)); m.prop = p.index; m.vus = 0; m.txt = `Fais le tour complet : ${p.def.nom}`; }
    if (kind === 'tour') { m.vus = 0; m.txt = 'Passe dans toutes les pièces'; }
    if (kind === 'filature') { m.cible = this.cibleId = invite(); m.txt = 'Suis de près'; }
    if (kind === 'statique') { [m.x, m.z] = this.freeSpot(1.3); m.txt = 'Reste immobile 6 s au point marqué'; }
    if (kind === 'allerretour') { const a = objet(agir), pres = agir.filter(p => { const d = Math.hypot(p.x - a.x, p.z - a.z); return p.def.nom !== a.def.nom && d > 3 && d < 13; }), b = objet(pres.length ? pres : agir.filter(p => p.def.nom !== a.def.nom)); m.etapes = [a.index, b.index, a.index]; m.i = 0; m.txt = `Va voir ${a.def.nom}, puis ${b.def.nom}, puis reviens`; }
    if (kind === 'micro') { const p = objet(agir.filter(q => q.def.solid)); m.prop = p.index; m.txt = `Pose un micro : ${p.def.nom}`; }
    if (kind === 'photo') { const p = objet(agir); m.prop = p.index; m.txt = `Photographie ${p.def.nom}`; }
    if (kind === 'contact') { m.cible = this.cibleId = invite(); m.txt = "Murmure à l'oreille de"; }
    return m;
  }

  trackMissions(dt) {
    const vifs = this.equipe.filter(S => !S.mort);
    for (const S of vifs) this.suivreMissions(S, dt);
    if (!this.extract && vifs.every(S => S.missions.every(m => m.done))) { this.extract = this.t + EXTRACT_TIME; this.emit('extract'); }
    while (this.reports.length && this.t >= this.reports[0].t) { const { m } = this.reports.shift(); m.connu = true; this.emit('report', 'sniper', { hint: KINDS[m.kind].hint }); }
    if (this.extract && this.t >= this.extract) this.finish('spy', 'extracted');
  }
  suivreMissions(S, dt) {
    const c = this.chars[S.id];
    for (const m of S.missions) {
      if (m.done) continue;
      const surPlace = c.mode === 'act' && c.watchT <= 0, prop = c.slot && surPlace ? c.slot.prop : -1;
      if (m.kind === 'longue') m.p = prop === m.prop ? m.p + dt / OBSERVATION : 0;
      if (m.kind === 'statique') m.p = c.mode === 'idle' && !c.moving && c.watchT <= 0 && Math.hypot(c.x - m.x, c.z - m.z) < .9 ? m.p + dt / 6 : 0;
      if (m.kind === 'filature') { const o = this.chars[m.cible]; if (o.moving && Math.hypot(c.x - o.x, c.z - o.z) < 2.6 && this.nav.clearLine(c.x, c.z, o.x, o.z)) m.p += dt / 9; }
      if (m.kind === 'tour') { this.layout.rooms.forEach((r, i) => { if (Math.hypot(c.x - r.x, c.z - r.z) < 1.5) m.vus |= 1 << i; }); m.p = this.bits(m.vus) / this.layout.rooms.length; }
      if (m.kind === 'orbite') {
        const p = this.layout.props[m.prop], dx = c.x - p.x, dz = c.z - p.z;
        if (Math.max(Math.abs(dx) - p.hw, Math.abs(dz) - p.hd) < 1.6) m.vus |= 1 << (Math.floor((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI) * 8) & 7);
        m.p = this.bits(m.vus) / 8;
      }
      if (m.kind === 'allerretour') { if (prop === m.etapes[m.i] && c.actT > 1.5) { m.i++; this.emit('etape', 'spy', { n: S.n }); } m.p = m.i / 3; }
      if (KINDS[m.kind].dur) m.p = c.mode === 'geste' && c.geste === m ? c.gesteT / KINDS[m.kind].dur : 0;
      if (m.p < .9999) continue;
      m.done = true; m.p = 1;
      this.emit('mission', 'spy', { n: S.n });
      this.reports.push({ t: this.t + this.rand(2, 4), m }); this.reports.sort((a, b) => a.t - b.t);
    }
  }
  bits(v) { let n = 0; while (v) { n += v & 1; v >>= 1; } return n; }

  // ---------- Déplacement : strictement le même pour les bots et le joueur ----------
  tourner(c, yaw, dt) { const dy = wrap(yaw - c.yaw); c.yaw = wrap(c.yaw + clamp(dy, -TURN * .55 * dt, TURN * .55 * dt)); return Math.abs(dy) < .04; }
  locomote(c, wx, wz, dt) {
    c.moving = true;
    const dy = wrap(Math.atan2(wx, wz) - c.yaw);
    c.yaw = wrap(c.yaw + clamp(dy, -TURN * dt, TURN * dt));
    if (Math.abs(dy) > .7) return;
    const ox = c.x, oz = c.z;
    c.x += Math.sin(c.yaw) * SPEED * dt; c.z += Math.cos(c.yaw) * SPEED * dt;
    this.collide(c);
    c.push = Math.hypot(c.x - ox, c.z - oz) / (SPEED * dt) < .45 ? c.push + dt : 0;
  }
  collide(c) {
    for (const b of this.layout.solids) {
      if (c.x < b[0] - RADIUS || c.x > b[2] + RADIUS || c.z < b[1] - RADIUS || c.z > b[3] + RADIUS) continue;
      const nx = clamp(c.x, b[0], b[2]), nz = clamp(c.z, b[1], b[3]), dx = c.x - nx, dz = c.z - nz, d = Math.hypot(dx, dz);
      if (d === 0) {
        const outs = [c.x - b[0], b[2] - c.x, c.z - b[1], b[3] - c.z], k = outs.indexOf(Math.min(...outs));
        if (k === 0) c.x = b[0] - RADIUS; else if (k === 1) c.x = b[2] + RADIUS; else if (k === 2) c.z = b[1] - RADIUS; else c.z = b[3] + RADIUS;
      } else if (d < RADIUS) { c.x = nx + dx / d * RADIUS; c.z = nz + dz / d * RADIUS; }
    }
    const W = this.map.w / 2 - RADIUS - .1, D = this.map.d / 2 - RADIUS - .1;
    c.x = clamp(c.x, -W, W); c.z = clamp(c.z, -D, D);
  }
  separate() {
    for (const a of this.chars) for (const b of this.chars) {
      if (b.id <= a.id) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01;
      if (d >= .5) continue;
      const push = (.5 - d) * .35;
      if (a.moving) { a.x -= dx / d * push; a.z -= dz / d * push; this.collide(a); }
      if (b.moving) { b.x += dx / d * push; b.z += dz / d * push; this.collide(b); }
    }
  }
  take(c, slot) { this.release(c); slot.by = c.id; c.slot = slot; }
  release(c) { if (c.slot && c.slot.by === c.id) c.slot.by = -1; c.slot = null; }
  /** Arrivée devant un objet : on s'arrête où l'on est et on pivote par le chemin le plus court. */
  settle(c, dt) { if (this.tourner(c, Math.atan2(c.slot.ax - c.x, c.slot.az - c.z), dt)) { c.mode = 'act'; c.actT = 0; } }

  // ---------- Bots : objet, pause de 4 à 8 s, objet suivant. Rien d'autre, jamais. ----------
  goTo(c, x, z, then) {
    const path = this.nav.path(c.x, c.z, x, z);
    c.stuck = 0; c.push = 0;
    if (!path) return false;
    Object.assign(c, { path, then, mode: 'walk' });
    return true;
  }
  goSlot(c, slot, duree) {
    this.take(c, slot);
    // Personne ne s'arrête au centimètre près : l'arrivée varie un peu, comme celle d'un joueur.
    let x = slot.x, z = slot.z;
    for (let k = 0; k < 6; k++) { const a = this.rand(0, 6.28), r = this.rand(0, .4), X = slot.x + Math.sin(a) * r, Z = slot.z + Math.cos(a) * r; if (!this.nav.blocked[this.nav.at(X, Z)]) { x = X; z = Z; break; } }
    c.duree = duree;
    if (this.goTo(c, x, z, 'settle')) return true;
    this.release(c); return false;
  }
  choose(c) {
    this.release(c); c.step = null;
    if (c.id === this.spy && !this.endless) {
      if (!c.script.length && this.rng() < .7 + this.t / ROUND_TIME) { const m = this.pick(this.missions.filter(q => !q.done)); if (m) c.script = this.plan(m); }
      if (c.script.length && this.runStep(c, c.script.shift())) return;
    }
    const libres = this.layout.slots.filter(s => s.by < 0 && !c.recents.includes(s.prop));
    const choix = [0, 1, 2].map(() => this.pick(libres)).filter(Boolean).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
    const slot = this.rng() < .6 ? choix[0] : choix[choix.length - 1];
    if (slot && this.goSlot(c, slot, this.rand(4, 8))) { c.recents.push(slot.prop); if (c.recents.length > 4) c.recents.shift(); } else { c.mode = 'idle'; c.timer = .5; }
  }

  // Plans de l'IA espionne, pour l'entraînement et les tests
  plan(m) {
    const P = this.layout.props;
    if (m.kind === 'longue') return [{ act: m.prop, t: OBSERVATION + .4 }];
    if (m.kind === 'allerretour') return m.etapes.slice(m.i).map(p => ({ act: p, t: 2.2 }));
    if (m.kind === 'statique') return [{ x: m.x, z: m.z, attend: 6.4 }];
    if (m.kind === 'tour') { const c = this.chars[this.spy], l = this.layout.rooms.filter((r, i) => !(m.vus >> i & 1)), out = []; let p = c; while (l.length) { l.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); p = l.shift(); out.push({ x: p.x, z: p.z, attend: 0 }); } return out; }
    if (m.kind === 'orbite') { const p = P[m.prop], c = this.chars[this.spy], a0 = Math.atan2(c.x - p.x, c.z - p.z); return Array.from({ length: 9 }, (_, i) => { const a = a0 + i * Math.PI / 4, s = Math.sin(a), k = Math.cos(a), l = Math.min((p.hw + .8) / Math.abs(s || 1e-6), (p.hd + .8) / Math.abs(k || 1e-6)); return { x: p.x + s * l, z: p.z + k * l, attend: 0 }; }); }
    if (m.kind === 'filature') return [{ suivre: m }];
    if (m.kind === 'contact') return [{ suivre: m, parle: true }];
    return [{ act: m.prop, geste: m, t: 0 }];
  }
  runStep(c, s) {
    c.step = s;
    if (s.act !== undefined) { const l = this.layout.props[s.act].slots.map(i => this.layout.slots[i]).filter(q => !this.occupe(q, c)); return l.length > 0 && this.goSlot(c, this.pick(l), s.t); }
    if (s.suivre) { c.mode = 'suivre'; c.timer = 0; c.stuck = 0; c.path = null; return true; }
    c.timer = s.attend; return this.goTo(c, s.x, s.z, 'idle');
  }
  suivre(c, dt) {
    const { suivre: m, parle } = c.step, o = this.chars[m.cible], d = Math.hypot(o.x - c.x, o.z - c.z);
    if (m.done || (c.stuck += dt) > 26) return this.choose(c);
    if (parle && d < 1.3) return this.lancerGeste(c, m);
    if (d < (parle ? 1 : 1.7)) return;
    if ((c.timer -= dt) <= 0 || !c.path?.length) { c.path = this.nav.path(c.x, c.z, o.x, o.z); c.timer = .5; }
    this.avancer(c, dt);
  }
  avancer(c, dt) {
    if (!c.path?.length) return true;
    const [px, pz] = c.path[0], dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz);
    if (d < (c.path.length === 1 ? .12 : .22)) { c.path.shift(); return !c.path.length; }
    this.locomote(c, dx / d, dz / d, dt); return false;
  }

  driveBot(c, dt) {
    const espion = c.id === this.spy && !this.endless;
    if (c.watchT > 0) { c.watchT -= dt; return; }
    if (c.slot && c.slot.by !== c.id) return this.choose(c);
    if (espion && this.left < 28 && this.t > this.montreA && !this.extract && c.mode !== 'geste') return this.regarderMontre(c);
    if (c.mode === 'idle') {
      if ((c.timer -= dt) <= 0) {
        const invite = !espion && this.rng() < .18 ? this.inviteProche(c) : null;
        if (invite) this.lancerGeste(c, { kind: 'contact', cible: invite.id });
        else this.choose(c);
      }
    }
    else if (c.mode === 'suivre') this.suivre(c, dt);
    else if (c.mode === 'walk') {
      if (espion && c.glitchT <= 0 && this.rng() < this.level.tells * dt) { c.glitchT = this.rand(.3, .7); c.glitchYaw = this.rng() < .5 ? null : this.rand(-1.4, 1.4); }
      if (c.glitchT > 0) { c.glitchT -= dt; if (c.glitchYaw !== null) this.locomote(c, Math.sin(c.yaw + c.glitchYaw * dt * 4), Math.cos(c.yaw + c.glitchYaw * dt * 4), dt); return; }
      if (this.avancer(c, dt)) { c.mode = c.then; return; }
      if ((c.stuck += dt) > 30 || c.push > 1) this.choose(c);
    } else if (c.mode === 'settle') { this.settle(c, dt); if (c.mode === 'act') { c.timer = c.duree; if (c.step?.geste) this.lancerGeste(c, c.step.geste); } }
    else if (c.mode === 'geste') { if (this.gesticuler(c, dt)) this.choose(c); }
    else { c.actT += dt; if ((c.timer -= dt) <= 0) this.choose(c); }
  }

  // ---------- Espion ----------
  occupe(s, c) { const o = this.chars[s.by]; return !!o && o !== c && (o.mode === 'act' || o.mode === 'settle' || o.mode === 'geste'); }
  nearSlot(prop = -1, c = this.chars[this.spy]) {
    let best = null, bd = PORTEE;
    for (const s of this.layout.slots) {
      if (prop >= 0 && s.prop !== prop) continue;
      const d = Math.hypot(s.x - c.x, s.z - c.z);
      if (d < bd && !this.occupe(s, c) && this.nav.clearLine(c.x, c.z, s.x, s.z)) { bd = d; best = s; }
    }
    return best;
  }
  inviteProche(c) {
    let invite = null, distance = 1.5;
    for (const o of this.chars) {
      if (o === c || o.mode === 'dead') continue;
      const d = Math.hypot(o.x - c.x, o.z - c.z);
      if (d >= distance || !this.nav.clearLine(c.x, c.z, o.x, o.z)) continue;
      invite = o;
      distance = d;
    }
    return invite;
  }
  /** Mission à geste réalisable ici, s'il y en a une. */
  special(S = this.equipe[0]) {
    const c = this.chars[S.id];
    for (const m of S.missions) {
      if (m.done || !KINDS[m.kind].dur) continue;
      if (m.kind === 'contact') { const o = this.chars[m.cible]; if (Math.hypot(o.x - c.x, o.z - c.z) < 1.5 && this.nav.clearLine(c.x, c.z, o.x, o.z)) return m; }
      else if (c.slot?.prop === m.prop || this.nearSlot(m.prop, c)) return m;
    }
    return null;
  }
  lancerGeste(c, m) { c.mode = 'geste'; c.geste = m; c.gesteT = 0; }
  gesticuler(c, dt) {
    const m = c.geste, o = m.kind === 'contact' ? this.chars[m.cible] : null, p = this.layout.props[m.prop];
    this.tourner(c, o ? Math.atan2(o.x - c.x, o.z - c.z) : c.slot ? Math.atan2(c.slot.ax - c.x, c.slot.az - c.z) : Math.atan2(p.x - c.x, p.z - c.z), dt);
    return m.done || (o && Math.hypot(o.x - c.x, o.z - c.z) > 2.4) || (c.gesteT += dt) > KINDS[m.kind].dur + .3;
  }
  regarderMontre(c) {
    if (this.t < this.montreA || this.extract) return;
    c.watchT = MONTRE.duree;
    this.montreFin = this.t + MONTRE.duree;
    this.montreA = this.montreFin + MONTRE.attente;
  }
  setInput(i, n = 0) {
    const mx = +i.mx || 0, mz = +i.mz || 0, l = Math.hypot(mx, mz);
    this.equipe[n].input = l > .1 && Number.isFinite(l) ? { mx: mx / l, mz: mz / l } : { mx: 0, mz: 0 };
  }
  spyAction(kind, n = 0) {
    const S = this.equipe[n], c = this.chars[S.id];
    if (this.over || S.mort || this.spyAI || c.watchT > 0) return;
    if (kind === 'watch') this.regarderMontre(c);
    if (kind === 'bluff' && c.mode === 'idle' && this.t >= S.bavardageA && !this.extract) {
      const invite = this.inviteProche(c);
      if (invite) {
        this.lancerGeste(c, { kind: 'contact', cible: invite.id });
        S.bavardageA = this.t + RECHARGE_BAVARDAGE;
      }
    }
    if (kind === 'act' && c.mode === 'idle') { const s = this.nearSlot(-1, c); if (s) { this.take(c, s); c.mode = 'settle'; } }
    if (kind === 'special' && c.mode !== 'geste') { const m = this.special(S); if (m) { if (m.kind !== 'contact' && c.slot?.prop !== m.prop) this.take(c, this.nearSlot(m.prop, c)); this.lancerGeste(c, m); } }
  }
  driveHuman(c, input, dt) {
    if (c.watchT > 0) { c.watchT -= dt; return; }
    const { mx, mz } = input;
    if (mx || mz) { if (c.mode !== 'idle') { this.release(c); c.mode = 'idle'; } this.locomote(c, mx, mz, dt); }
    else if (c.mode === 'settle') this.settle(c, dt);
    else if (c.mode === 'act') c.actT += dt;
    else if (c.mode === 'geste' && this.gesticuler(c, dt)) { c.mode = c.slot ? 'act' : 'idle'; c.actT = 0; }
  }

  // ---------- Sniper ----------
  oeil() { return railPos(this.map, this.aim.a, this.aim.h); }
  visible(c, o = this.oeil()) { return voit(o, c.x, 1.5, c.z, this.layout.opaques) || voit(o, c.x, .8, c.z, this.layout.opaques); }
  setAim(i) {
    const v = [+i.a, +i.h, +i.yaw, +i.pitch];
    if (v.every(Number.isFinite)) this.aim = { a: wrap(v[0]), h: clamp(v[1], RAIL.hMin, RAIL.hMax), yaw: wrap(v[2]), pitch: clamp(v[3], -1.5, 1.5) };
  }
  /** claim : personnage touché d'après le tireur, vérifié ici avec une tolérance pour la latence. */
  shoot(claim, retard = 0) {
    if (this.over || this.reload > 0) return;
    this.reload = RELOAD;
    const c = this.chars[claim], o = this.oeil(), d = dirOf(this.aim.yaw, this.aim.pitch);
    const hit = c && c.mode !== 'dead' && rayMiss(o, d, c.x, c.z) < .75 + retard * 1.4 && this.visible(c, o) ? c : null;
    this.emit('shot', 'all', { hit: hit ? hit.id : -1 });
    if (!hit) return;
    hit.mode = 'dead'; hit.moving = false; hit.watchT = 0;
    const S = this.equipe.find(q => q.id === hit.id);
    if (!S) return this.finish('spy', 'bot_shot', hit.id);
    S.mort = true; this.release(hit); this.reports = this.reports.filter(q => !S.missions.includes(q.m));
    if (this.equipe.every(q => q.mort)) this.finish('sniper', 'spy_shot', hit.id); else this.emit('abattu', 'all', { id: hit.id });
  }
  finish(winner, reason, shot = -1) {
    if (this.over) return;
    const bilan = this.equipe.map(S => ({ id: S.id, faites: S.missions.filter(m => m.done).length, total: S.missions.length }));
    this.over = { winner, reason, shot, spy: this.spy, spies: this.equipe.map(S => S.id), bilan };
    this.emit('over');
  }

  /** L'IA sniper ne juge que ce qu'elle voit : ni à travers les murs, ni loin de son viseur. */
  hunt(dt) {
    const h = this.hunter, eye = this.level.eye * (this.map.acuite || 1), o = this.oeil(), d = dirOf(this.aim.yaw, this.aim.pitch), vus = [];
    for (const c of this.chars) {
      const b = c.obs;
      if (c.moving && b.was) b.turn += Math.abs(wrap(c.yaw - b.yaw));
      if (c.moving !== b.was) b.flips++;
      b.turn *= Math.exp(-dt / 3); b.flips *= Math.exp(-dt / 4); b.yaw = c.yaw; b.was = c.moving;
      const st = this.stateOf(c); b.still = st === ST.idle ? b.still + dt : 0;
      const l = Math.hypot(c.x - o.x, 1.2 - o.y, c.z - o.z), cos = ((c.x - o.x) * d[0] + (1.2 - o.y) * d[1] + (c.z - o.z) * d[2]) / l;
      if (cos < .95 || !this.visible(c, o)) continue;
      vus.push(c);
      let s = 0;
      if (st === ST.geste && c.geste.kind !== 'contact') s += .55;
      if (st === ST.watch) s += .5;
      if (b.still > 2.9) s += .2; if (c.actT > 9 && c.mode === 'act') s += .16;
      if (b.flips > 4.6) s += .16 * (b.flips - 4.6); if (b.turn > 7) s += .1 * (b.turn - 7); if (c.push > .35) s += .2;
      c.sus += s * eye * (c.id === h.target ? 1 : cos > .985 ? .6 : .25) * dt;
    }
    const top = vus.reduce((a, c) => (!a || c.sus > a.sus ? c : a), null);
    if ((h.hold -= dt) <= 0) { const l = vus.length ? vus : this.chars; h.target = (top && top.sus > .3 && this.rng() < .7 ? top : this.pick(l)).id; h.hold = this.rand(2, 4.5); h.lock = 0; }
    if (top && top.sus > 1 && top.id !== h.target) { h.target = top.id; h.hold = 5; h.lock = 0; }
    if ((h.viewT -= dt) <= 0) { h.viewT = this.rand(7, 14); h.but = this.rand(-Math.PI, Math.PI); }
    const da = wrap(h.but - this.aim.a); this.aim.a = wrap(this.aim.a + clamp(da, -.45 * dt, .45 * dt));
    const c = this.chars[h.target], k = 1 - Math.exp(-dt * 3.2);
    h.x += (c.x - h.x) * k; h.z += (c.z - h.z) * k;
    Object.assign(this.aim, viser(this.oeil(), h.x, h.y, h.z));
    h.lock = Math.hypot(h.x - c.x, h.z - c.z) < .35 && vus.includes(c) ? h.lock + dt : 0;
    if (c.sus > 1 && h.lock > .8 && this.t > 8) this.shoot(c.id);
  }

  // ---------- Boucle ----------
  step(dt = STEP) {
    this.t += dt;
    if (this.over) { this.overT += dt; for (const c of this.chars) c.moving = false; return; }
    if (!this.endless && !this.extract) this.left -= dt;
    this.reload = Math.max(0, this.reload - dt);
    for (const c of this.chars) {
      c.moving = false;
      if (c.mode === 'dead') continue;
      const S = this.spyAI ? null : this.equipe.find(q => q.id === c.id);
      if (S) this.driveHuman(c, S.input, dt); else this.driveBot(c, dt);
      if (!c.moving) c.push = 0;
    }
    this.separate();
    if (this.endless) return;
    if (this.montreFin && this.t >= this.montreFin) { this.montreFin = 0; this.left += MONTRE.gain; this.emit('montre', 'all', { gain: MONTRE.gain }); }
    this.trackMissions(dt);
    if (this.sniperAI && !this.over) this.hunt(dt);
    if (this.left <= 0) this.finish('sniper', 'timeout');
  }

  stateOf(c) {
    if (c.mode === 'dead') return ST.dead;
    if (c.watchT > 0) return ST.watch;
    if (c.moving) return ST.walk;
    return c.mode === 'act' ? ST.act : c.mode === 'geste' ? ST.geste : ST.idle;
  }

  /** Repères d'une mission : points au sol ou, pour un invité, { c: numéro }. */
  reperes(m) {
    if (m.done) return [];
    if (m.cible !== undefined) return [{ c: m.cible }];
    if (m.kind === 'statique') return [[m.x, m.z, 1]];
    if (m.kind === 'tour') return this.layout.rooms.filter((r, i) => !(m.vus >> i & 1)).map(r => [r.x, r.z, 1]);
    const p = this.layout.props[m.kind === 'allerretour' ? m.etapes[m.i] : m.prop];
    return [[p.x, p.z, 0]];
  }

  /** Ce que voit un rôle. Le sniper ne reçoit jamais l'identité ni les cibles de l'espion avant la fin. */
  snapshot(role, n = 0) {
    const r = v => Math.round(v * 1000) / 1000;
    const s = {
      t: r(this.t), left: r(this.left), extract: this.extract ? r(Math.max(0, this.extract - this.t)) : 0, over: this.over,
      chars: this.chars.map(c => { const st = this.stateOf(c); return [r(c.x), r(c.z), r(c.yaw), st, st === ST.act ? c.slot.prop : st === ST.geste ? KINDS[c.geste.kind].geste : -1]; }),
    };
    if (role === 'spy') {
      const S = this.equipe[n], A = this.equipe.find(q => q !== S), c = this.chars[S.id], fini = this.over || S.mort, near = c.mode === 'idle' && !fini ? this.nearSlot(-1, c) : null, sp = fini || c.mode === 'geste' ? null : this.special(S);
      const invite = !fini && !this.extract && c.mode === 'idle' && c.watchT <= 0 && this.t >= S.bavardageA ? this.inviteProche(c) : null;
      s.spy = {
        you: S.id, mort: S.mort, ally: A ? { id: A.id, mort: A.mort, fait: A.missions.filter(m => m.done).length, total: A.missions.length } : null, mode: c.mode, near: near ? near.prop : -1, special: sp ? sp.kind : null, montre: r(Math.max(0, this.montreA - this.t)),
        montreActive: !!this.montreFin,
        bavardage: invite?.id ?? -1,
        missions: S.missions.map(m => ({ kind: m.kind, txt: m.txt, cible: m.cible, p: r(Math.min(1, m.p)), done: m.done, rep: this.reperes(m) })),
      };
      s.aim = { a: r(this.aim.a), h: r(this.aim.h), yaw: r(this.aim.yaw), pitch: r(this.aim.pitch) };
    } else if (role === 'sniper') {
      // Missions des espions encore debout, mélangées : rien ne dit à qui elles sont
      const l = this.equipe.filter(S => !S.mort).flatMap(S => S.missions), ordre = Object.keys(KINDS);
      s.sniper = { missions: l.sort((a, b) => ordre.indexOf(a.kind) - ordre.indexOf(b.kind)).map(m => [KINDS[m.kind].hint, !!m.connu]), reload: r(this.reload), espions: this.equipe.length, vifs: this.equipe.filter(S => !S.mort).length };
    }
    return s;
  }
}
