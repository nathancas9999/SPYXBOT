// Partie en ligne sans serveur de jeu : les deux navigateurs se parlent directement (WebRTC).
// Le service public de PeerJS sert seulement à les mettre en relation grâce au code.
import { nouveauCode, Salle } from 'shared/salle.js';

const PREFIXE = 'spyxbot-v3-', SILENCE = 9000;
// Un onglet en arrière-plan ralentit ses minuteurs, pas ceux d'un worker : la partie de l'autre continue.
function minuteur(f, ms = 1000 / 30) {
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`])), w = new Worker(url);
  w.onmessage = f; return () => { w.terminate(); URL.revokeObjectURL(url); };
}
let lib = null;
const charger = () => lib ||= new Promise((ok, non) => { const s = document.createElement('script'); s.src = './vendor/peerjs/dist/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; non(); }; document.head.append(s); });
const PANNES = { 'peer-unavailable': 'Aucune partie avec ce code. Vérifie les 4 lettres.', 'browser-incompatible': 'Ce navigateur ne permet pas le jeu en ligne.' };

/** Même contrat qu'un WebSocket simplifié : dire(message), fermer(), et recu(message) à l'arrivée. */
export class Ligne {
  constructor(premier, recu) {
    this.recu = m => { if (!this.ferme) recu(m); };
    this.veilles = [];
    this.quitter = () => this.fermer(); addEventListener('pagehide', this.quitter);
    charger().then(P => { if (!this.ferme) premier.k === 'create' ? this.heberger(P, premier) : this.joindre(P, premier); }, () => this.panne());
  }
  panne(e) { this.recu({ k: 'err', m: PANNES[e?.type] || 'Connexion en ligne impossible. Vérifie ta connexion internet, puis réessaie.' }); }
  veiller(conn, perdu) {
    let vu = performance.now(); conn.on('data', () => { vu = performance.now(); }); conn.on('close', perdu);
    const stop = minuteur(() => { if (conn.open) conn.send({ k: 'ping' }); if (performance.now() - vu > SILENCE) { stop(); perdu(); } }, 1000);
    this.veilles.push(stop); conn.on('close', stop);
  }
  heberger(P, premier, essais = 0) {
    const code = nouveauCode(), peer = this.peer = new P(PREFIXE + code);
    const salle = this.salle = new Salle(premier.map, premier.total, minuteur), moi = this.moi = { dire: m => queueMicrotask(() => this.recu(m)) };
    salle.entrer(moi, premier.role);
    peer.on('open', () => this.recu({ k: 'room', code }));
    peer.on('error', e => { if (e.type === 'unavailable-id' && essais < 5) { peer.destroy(); this.heberger(P, premier, essais + 1); } else if (!salle.sim) this.panne(e); });
    peer.on('connection', conn => conn.on('open', () => {
      if (salle.pleine) { conn.send({ k: 'err', m: 'Cette partie est déjà complète.' }); setTimeout(() => conn.close(), 500); return; }
      const lui = { dire: m => { if (conn.open) conn.send(m); } }, perdu = () => salle.quitter(lui);
      conn.on('data', m => salle.recevoir(lui, m)); this.veiller(conn, perdu); salle.entrer(lui);
    }));
    this.envoyer = m => salle.recevoir(moi, m);
  }
  joindre(P, { code }) {
    const peer = this.peer = new P(); let ouvert = false;
    const delai = setTimeout(() => { if (!ouvert) this.recu({ k: 'err', m: "Impossible de joindre l'autre joueur. Un réseau d'école ou d'entreprise peut bloquer la connexion directe." }); }, 20000);
    peer.on('error', e => { if (!ouvert) { clearTimeout(delai); this.panne(e); } });
    peer.on('open', () => {
      const conn = peer.connect(PREFIXE + code.toUpperCase(), { serialization: 'json', reliable: true });
      conn.on('open', () => { ouvert = true; clearTimeout(delai); this.envoyer = m => { if (conn.open) conn.send(m); }; this.veiller(conn, () => this.recu({ k: 'left' })); });
      conn.on('data', m => { if (m && typeof m === 'object') this.recu(m); });
    });
  }
  dire(m) { this.envoyer?.(m); }
  fermer() {
    if (this.ferme) return; this.ferme = true; removeEventListener('pagehide', this.quitter);
    for (const stop of this.veilles) stop(); this.salle?.quitter(this.moi); const p = this.peer; setTimeout(() => p?.destroy(), 150);
  }
}
