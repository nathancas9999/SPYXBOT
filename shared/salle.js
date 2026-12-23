// Arbitre une partie à deux. Tourne dans server.js (même réseau) ou chez le créateur de la partie (en ligne).
import { MAPS } from './maps.js';
import { Sim, STEP } from './sim.js';

const autre = r => (r === 'spy' ? 'sniper' : 'spy');
const minuteurSimple = f => { const t = setInterval(f, 1000 / 30); return () => clearInterval(t); };
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const nouveauCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * ABC.length)]).join('');

/** Un joueur est un objet { dire(message) } ; son rôle est attribué ici. */
export class Salle {
  constructor(map, minuteur = minuteurSimple) { this.map = MAPS.some(m => m.id === map) ? map : MAPS[0].id; this.minuteur = minuteur; this.joueurs = []; }
  get pleine() { return this.joueurs.length > 1; }
  entrer(j, role) {
    j.role = this.joueurs.length ? autre(this.joueurs[0].role) : role === 'sniper' ? 'sniper' : 'spy';
    this.joueurs.push(j);
    if (this.pleine) this.lancer();
  }
  lancer() {
    this.stop?.();
    const sim = this.sim = new Sim({ map: this.map });
    for (const j of this.joueurs) j.dire({ k: 'start', role: j.role, map: this.map });
    let avant = performance.now(), acc = 0;
    this.stop = this.minuteur(() => {
      const t = performance.now(); acc = Math.min(acc + (t - avant) / 1000, .25); avant = t;
      if (acc < STEP) return;
      while (acc >= STEP) { sim.step(); acc -= STEP; }
      const ev = sim.drain();
      for (const j of this.joueurs) {
        for (const e of ev) if (e.to === 'all' || e.to === j.role) j.dire({ k: 'ev', e });
        j.dire({ k: 'snap', s: sim.snapshot(j.role) });
      }
      if (sim.overT > 4) this.stop();
    });
  }
  recevoir(j, m) {
    const sim = this.sim;
    if (!sim || !m || typeof m !== 'object') return;
    if (m.k === 'again') { if (sim.over) { for (const p of this.joueurs) p.role = autre(p.role); this.lancer(); } }
    else if (j.role === 'spy') { if (m.k === 'in') sim.setInput(m); if (m.k === 'act') sim.spyAction(m.kind); }
    else { if (m.k === 'aim') sim.setAim(m); if (m.k === 'shoot') sim.shoot(m.claim); }
  }
  quitter(j) { this.stop?.(); for (const p of this.joueurs) if (p !== j) p.dire({ k: 'left' }); this.joueurs = []; }
}
