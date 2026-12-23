// Arbitre une partie à deux ou à trois (deux espions contre un sniper). Tourne dans server.js (même réseau) ou chez le créateur de la partie (en ligne).
import { MAPS } from './maps.js';
import { Sim, STEP } from './sim.js';

const minuteurSimple = f => { const t = setInterval(f, 1000 / 30); return () => clearInterval(t); };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const nouveauCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');

/** Un joueur est un objet { dire(message) } ; son rôle est attribué ici. */
export class Salle {
  constructor(map, total = 2, minuteur = minuteurSimple) { this.total = total === 3 ? 3 : 2; this.map = MAPS.some(m => m.id === map) ? map : MAPS[0].id; this.minuteur = minuteur; this.joueurs = []; }
  get pleine() { return !!this.sim || this.joueurs.length >= this.total; }
  entrer(j, role) {
    j.role = this.joueurs.length ? (this.joueurs.some(p => p.role === 'sniper') ? 'spy' : 'sniper') : role === 'sniper' ? 'sniper' : 'spy';
    this.joueurs.push(j);
    if (this.pleine) this.lancer(); else this.annoncer();
  }
  /** Redit sa situation à un joueur qui a changé de liaison. */
  rappeler(j) { if (this.sim) j.dire({ k: 'start', role: j.role, map: this.map, total: this.total }); else this.annoncer(); }
  annoncer() { for (const j of this.joueurs) j.dire({ k: 'salon', n: this.joueurs.length, total: this.total, role: j.role }); }
  lancer() {
    this.stop?.();
    const sim = this.sim = new Sim({ map: this.map, espions: this.total - 1 });
    this.joueurs.filter(j => j.role === 'spy').forEach((j, n) => { j.n = n; });
    for (const j of this.joueurs) j.dire({ k: 'start', role: j.role, map: this.map, total: this.total });
    let avant = performance.now(), acc = 0;
    this.stop = this.minuteur(() => {
      const t = performance.now(); acc = Math.min(acc + (t - avant) / 1000, .25); avant = t;
      if (acc < STEP) return;
      while (acc >= STEP) { sim.step(); acc -= STEP; }
      const ev = sim.drain();
      for (const j of this.joueurs) {
        for (const e of ev) if (e.to === 'all' || (e.to === j.role && (e.n === undefined || e.n === j.n))) j.dire({ k: 'ev', e });
        j.dire({ k: 'snap', s: sim.snapshot(j.role, j.role === 'spy' ? j.n : 0) });
      }
      if (sim.overT > 4) this.stop();
    });
  }
  recevoir(j, m) {
    const sim = this.sim;
    if (!sim || !m || typeof m !== 'object') return;
    if (m.k === 'again') { if (sim.over) { this.tourner(); this.lancer(); } }
    else if (j.role === 'spy') { if (m.k === 'in') sim.setInput(m, j.n); if (m.k === 'act') sim.spyAction(m.kind, j.n); }
    else { if (m.k === 'aim') sim.setAim(m); if (m.k === 'shoot') { sim.setAim(m); sim.shoot(m.claim, j.retard); } }
  }
  /** Le rôle de sniper passe au joueur suivant. */
  tourner() { const i = this.joueurs.findIndex(j => j.role === 'sniper'); this.joueurs.forEach((j, k) => { j.role = k === (i + 1) % this.joueurs.length ? 'sniper' : 'spy'; }); }
  /** Renvoie vrai si la salle est finie ; un invité peut quitter le salon sans la fermer. */
  quitter(j) {
    if (!this.joueurs.includes(j)) return false;
    if (!this.sim && j !== this.joueurs[0]) { this.joueurs = this.joueurs.filter(p => p !== j); this.annoncer(); return false; }
    this.stop?.(); for (const p of this.joueurs) if (p !== j) p.dire({ k: 'left' });
    this.joueurs = []; return true;
  }
}
