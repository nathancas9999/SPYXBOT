// Partie en ligne sans serveur de jeu : les navigateurs se parlent directement (WebRTC) quand les box l'acceptent,
// sinon par des relais publics (relais.js). PeerJS sert seulement à les mettre en relation grâce au code.
import { Canal, Relais, RELAIS, hasard } from './relais.js';
import { nouveauCode, Salle } from 'shared/salle.js';

const PREFIXE = 'spyxbot-v3-', SUJET = 'spyxbot-v3/', SILENCE = 9000, DIRECT = 5000;
const ANNUAIRE = SUJET + 'salons';
// ?relais dans l'adresse saute la connexion directe, pour essayer le secours.
const SANS_DIRECT = new URLSearchParams(location.search).has('relais');
// Un onglet en arrière-plan ralentit ses minuteurs, pas ceux d'un worker : la partie de l'autre continue.
function minuteur(f, ms = 1000 / 30) {
  const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`])), w = new Worker(url);
  w.onmessage = f; return () => { w.terminate(); URL.revokeObjectURL(url); };
}
let lib = null;
const charger = () => lib ||= new Promise((ok, non) => { const s = document.createElement('script'); s.src = './vendor/peerjs/dist/peerjs.min.js'; s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; s.remove(); non(); }; document.head.append(s); });
const PANNES = { 'peer-unavailable': 'Aucune partie avec ce code. Vérifie les 4 lettres.', 'browser-incompatible': 'Ce navigateur ne permet pas le jeu en ligne.' };

// Chaque recherche a sa propre boîte de réponse. Les relais ne gardent aucune annonce.
export function chercherSalons(signal) {
  return new Promise((ok, non) => {
    const id = hasard(18), salons = new Map(), relais = [];
    let connecte = false;
    const fermer = () => {
      clearTimeout(fin); clearTimeout(relance);
      signal.removeEventListener('abort', annuler);
      for (const r of relais) r.fermer();
    };
    const annuler = () => { fermer(); non(signal.reason); };
    const relance = setTimeout(() => { for (const r of relais) r.dire(ANNUAIRE, { id }); }, 1450);
    const fin = setTimeout(() => {
      fermer();
      if (connecte) ok([...salons.values()]);
      else non(new Error('Annuaire indisponible.'));
    }, 3500);
    signal.addEventListener('abort', annuler, { once: true });
    if (signal.aborted) { annuler(); return; }
    for (const url of RELAIS) {
      relais.push(new Relais(url, `${ANNUAIRE}/${id}`, m => {
        if (typeof m.code === 'string' && /^[A-Z]{4}$/.test(m.code) && salons.size < 60) salons.set(m.code, m);
      }, r => { connecte = true; r.dire(ANNUAIRE, { id }); }));
    }
  });
}

/** Même contrat qu'un WebSocket simplifié : dire(message), fermer(), et recu(message) à l'arrivée. */
export class Ligne {
  constructor(premier, recu) {
    this.recu = m => { if (!this.ferme) recu(m); };
    this.fins = [];
    this.quitter = () => this.fermer(); addEventListener('pagehide', this.quitter);
    if (premier.k === 'create') this.heberger(premier); else this.joindre(premier);
  }
  panne(type) { this.recu({ k: 'err', m: PANNES[type] || 'Connexion en ligne impossible. Vérifie ta connexion internet, puis réessaie.' }); }
  apres(f, ms) { const t = setTimeout(() => { if (!this.ferme) f(); }, ms); this.fins.push(() => clearTimeout(t)); return t; }
  /** Appelle perdu() quand l'autre ne donne plus signe de vie. */
  veiller(conn, perdu) {
    let vu = performance.now(); conn.on('data', () => { vu = performance.now(); });
    const stop = minuteur(() => { if (conn.open) conn.send({ k: 'ping' }); if (performance.now() - vu > SILENCE) fin(); }, 1000);
    const fin = () => { stop(); perdu(); }; this.fins.push(stop); conn.on('close', fin);
  }
  veillerCanal(canal, perdu) {
    const stop = minuteur(() => { if (performance.now() - canal.vu > SILENCE + 3000) { stop(); perdu(); } }, 1000); this.fins.push(stop);
  }

  // ---------- Créateur : arbitre la partie ----------
  heberger(premier) {
    this.public = premier.public === true;
    const salle = this.salle = new Salle(premier.map, premier.total, minuteur), moi = this.moi = { dire: m => {
      if (m.k === 'start') this.fermerAnnuaire?.();
      queueMicrotask(() => this.recu(m));
    } };
    this.gens = new Map(); this.envoyer = m => salle.recevoir(moi, m);
    salle.entrer(moi, premier.role); this.ouvrirCode();
  }
  ouvrirCode(essais = 0) {
    const code = nouveauCode(); let dit = false, direct = false, secours = false;
    const annoncer = () => {
      if (dit) return;
      dit = true;
      if (this.public && !this.salle.pleine) this.ouvrirAnnuaire(code);
      this.recu({ k: 'room', code });
    };
    this.accueil = RELAIS.map(u => new Relais(u, `${SUJET}${code}/accueil`, m => { if (typeof m.id === 'string' && /^\w{8,16}$/.test(m.id)) this.parRelais(code, m.id); }, () => { secours = true; if (SANS_DIRECT || direct === null) annoncer(); }));
    const pouls = minuteur(() => { for (const r of this.accueil) r.battre(); }, 25000); this.fins.push(pouls);
    this.apres(() => { if (secours) annoncer(); }, 4000); this.apres(() => { if (dit) return; if (secours) annoncer(); else this.panne(); }, 12000);
    if (SANS_DIRECT) return;
    charger().then(P => {
      if (this.ferme) return;
      const peer = this.peer = new P(PREFIXE + code);
      peer.on('open', () => { direct = true; annoncer(); });
      // Le service coupe parfois pendant l'attente : sans ça, le code cesserait de marcher.
      peer.on('disconnected', () => { if (!peer.destroyed) this.apres(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 1500); });
      peer.on('error', e => {
        if (e.type === 'unavailable-id' && !dit && essais < 5) { peer.destroy(); pouls(); for (const r of this.accueil) r.fermer(); dit = true; this.ouvrirCode(essais + 1); }
        else if (!direct) { direct = null; if (secours) annoncer(); }
      });
      peer.on('connection', conn => conn.on('open', () => this.parDirect(conn)));
    }, () => { direct = null; if (secours) annoncer(); });
  }
  ouvrirAnnuaire(code) {
    const { salle } = this;
    const relais = RELAIS.map(url => new Relais(url, ANNUAIRE, (m, r) => {
      if (salle.pleine || typeof m.id !== 'string' || !/^[a-z0-9]{18}$/.test(m.id)) return;
      r.dire(`${ANNUAIRE}/${m.id}`, { code, map: salle.map, n: salle.joueurs.length, total: salle.total });
    }));
    const stop = minuteur(() => { for (const r of relais) r.battre(); }, 25000);
    this.fermerAnnuaire = () => { stop(); for (const r of relais) r.fermer(); this.fermerAnnuaire = null; };
  }
  parDirect(conn) {
    const id = conn.metadata?.id || conn.connectionId;
    if (this.gens.has(id)) return conn.close(); // déjà là par le relais
    this.accueillir(id, conn, m => { if (conn.open) conn.send(m); }, () => setTimeout(() => conn.close(), 500), recevoir => { conn.on('data', recevoir); return perdu => this.veiller(conn, perdu); });
  }
  parRelais(code, id) {
    if (this.ferme || this.gens.get(id)?.via instanceof Canal) return;
    let recevoir = () => {};
    const canal = new Canal(SUJET + code + '/' + id, 'hote', 'invite', m => recevoir(m), minuteur); this.fins.push(() => canal.fermer());
    this.accueillir(id, canal, m => canal.dire(m), () => setTimeout(() => canal.fermer(), 4000), f => { recevoir = f; return perdu => this.veillerCanal(canal, () => { canal.fermer(); perdu(); }); });
  }
  accueillir(id, via, dire, renvoyer, brancher) {
    const { salle } = this, connu = this.gens.get(id), lui = connu || {};
    if (!connu && salle.pleine) { this.gens.set(id, { via }); dire({ k: 'err', m: 'Cette partie est déjà complète.' }); renvoyer(); return; }
    this.gens.set(id, lui); lui.via = via; lui.dire = dire; lui.retard = via instanceof Canal ? .35 : 0;
    const perdu = () => { if (lui.via === via) salle.quitter(lui); };
    brancher(m => { if (lui.via !== via) return; if (m?.k === 'bye') perdu(); else salle.recevoir(lui, m); })(perdu);
    if (connu) salle.rappeler(lui); else salle.entrer(lui);
  }

  // ---------- Invité ----------
  joindre({ code }) {
    code = code.toUpperCase(); const id = hasard(12); let voie = null;
    const secours = () => {
      if (voie || this.ferme) return; voie = 'relais'; this.peer?.destroy();
      let pret = 0, ouvert = false;
      const canal = this.canal = new Canal(SUJET + code + '/' + id, 'invite', 'hote', m => {
        if (!ouvert) { ouvert = true; for (const r of portes) r.fermer(); this.recu({ k: 'relais' }); this.veillerCanal(canal, () => this.recu({ k: 'left' })); }
        this.recu(m.k === 'bye' ? { k: 'left' } : m);
      }, minuteur);
      this.fins.push(() => canal.fermer()); this.envoyer = m => canal.dire(m);
      const portes = RELAIS.map(u => new Relais(u, `${SUJET}${code}/${id}/porte`, () => {}, () => { pret ||= performance.now(); }));
      this.fins.push(() => { for (const r of portes) r.fermer(); });
      const frapper = minuteur(() => {
        if (ouvert) return frapper();
        for (const r of portes) r.dire(`${SUJET}${code}/accueil`, { id });
        if (pret && performance.now() - pret > 7000) { frapper(); this.panne('peer-unavailable'); }
      }, 700); this.fins.push(frapper);
      this.apres(() => { if (!pret) this.panne(); }, 12000);
    };
    if (SANS_DIRECT) return secours();
    this.apres(secours, DIRECT);
    charger().then(P => {
      if (this.ferme || voie) return;
      const peer = this.peer = new P(); peer.on('error', secours);
      peer.on('open', () => {
        const conn = peer.connect(PREFIXE + code, { serialization: 'json', reliable: true, metadata: { id } });
        conn.on('open', () => { if (voie || this.ferme) return conn.close(); voie = 'direct'; this.envoyer = m => { if (conn.open) conn.send(m); }; this.veiller(conn, () => this.recu({ k: 'left' })); });
        conn.on('data', m => { if (voie === 'direct' && m && typeof m === 'object') this.recu(m); });
      });
    }, secours);
  }
  dire(m) { this.envoyer?.(m); }
  fermer() {
    if (this.ferme) return; this.ferme = true; removeEventListener('pagehide', this.quitter);
    this.fermerAnnuaire?.();
    this.salle?.quitter(this.moi); for (const f of this.fins) f(); for (const r of this.accueil || []) r.fermer();
    const p = this.peer; setTimeout(() => p?.destroy(), 150);
  }
}
