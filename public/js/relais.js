// Relais de secours : quand deux box refusent la connexion directe, les messages passent
// par des serveurs MQTT publics, en WebSocket chiffré. Client MQTT 3.1.1 minimal (QoS 0).
export const RELAIS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
export const hasard = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), o => (o % 36).toString(36)).join('');
const enc = new TextEncoder(), dec = new TextDecoder();
const texte = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function paquet(type, ...parts) {
  const n = parts.reduce((t, p) => t + p.length, 0), tete = [type]; let l = n;
  do { let o = l % 128; l = Math.floor(l / 128); if (l) o |= 128; tete.push(o); } while (l);
  const b = new Uint8Array(tete.length + n); b.set(tete); let i = tete.length; for (const p of parts) { b.set(p, i); i += p.length; } return b;
}

export class Relais {
  constructor(url, sujet, recu, pret) { Object.assign(this, { url, sujet, recu, pret, ouvert: false, ferme: false }); this.connecter(); }
  connecter() {
    if (this.ferme) return;
    let tampon = new Uint8Array(0), ws;
    try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(paquet(0x10, texte('MQTT'), [4, 2, 0, 60], texte('sx' + hasard(18))));
    ws.onmessage = ({ data }) => {
      const a = new Uint8Array(data), t = new Uint8Array(tampon.length + a.length); t.set(tampon); t.set(a, tampon.length); tampon = t;
      for (;;) {
        let i = 1, l = 0, f = 1, o; do { if (i >= tampon.length) return; o = tampon[i++]; l += (o & 127) * f; f *= 128; } while (o & 128);
        if (l > 2e5) return ws.close(); if (tampon.length < i + l) return;
        const type = tampon[0] >> 4, corps = tampon.slice(i, i + l); tampon = tampon.slice(i + l);
        if (type === 2) { if (corps[1]) return ws.close(); ws.send(paquet(0x82, [0, 1], texte(this.sujet), [0])); }
        if (type === 9) { this.ouvert = true; this.pret?.(this); }
        if (type === 3) { let m; try { m = JSON.parse(dec.decode(corps.slice(2 + corps[0] * 256 + corps[1]))); } catch { continue; } if (m && typeof m === 'object') this.recu(m, this); }
      }
    };
    ws.onclose = () => { this.ouvert = false; if (!this.ferme) setTimeout(() => this.connecter(), 1500); };
    ws.onerror = () => {};
  }
  get charge() { return this.ws?.bufferedAmount || 0; }
  dire(sujet, m) { if (this.ouvert && this.ws.readyState === 1) this.ws.send(paquet(0x30, texte(sujet), enc.encode(JSON.stringify(m)))); }
  battre() { if (this.ouvert && this.ws.readyState === 1) this.ws.send(new Uint8Array([0xc0, 0])); }
  fermer() { this.ferme = true; this.ouvert = false; this.ws?.close(); }
}

/**
 * Liaison entre deux joueurs par les relais. Chaque trame part sur tous les relais ; la première arrivée compte.
 * Les messages importants (f) sont répétés jusqu'à l'accusé de réception ; les états (s) sont remplacés par le plus récent.
 */
export class Canal {
  constructor(base, moi, lui, recu, minuteur, relais = RELAIS) {
    Object.assign(this, { vers: `${base}/${lui}`, recu, n: 0, vuN: 0, num: 0, file: [], recuF: 0, etat: null, etatN: 0, recuS: 0, copies: 0, envoi: 0, vu: performance.now(), session: hasard(6), autre: null, fini: false });
    this.relais = relais.map(u => new Relais(u, `${base}/${moi}`, m => this.trame(m), () => { this.presse = true; }));
    this.stop = minuteur(() => this.tic(), 100); let t = 0; this.pouls = minuteur(() => { if (++t % 25 === 0) for (const r of this.relais) r.battre(); }, 1000);
  }
  dire(m) {
    if (this.fini) return;
    if (m.k === 'snap' || m.k === 'aim' || m.k === 'in') { this.etat = [++this.etatN, this.num, m]; this.copies = 3; } else { this.file.push([++this.num, m]); this.presse = true; }
  }
  tic() {
    const t = performance.now();
    if (!this.presse && !this.copies && t - this.envoi < (this.file.length ? 300 : 1000)) return;
    this.presse = false; if (this.copies) this.copies--; this.envoi = t;
    const m = { v: this.session, n: ++this.n, a: this.recuF, f: this.file.slice(0, 12), s: this.etat };
    for (const r of this.relais) if (r.charge < 20000) r.dire(this.vers, m);
  }
  trame(m) {
    if (this.fini || !Array.isArray(m.f) || (this.autre && m.v !== this.autre)) return;
    this.autre = m.v; this.vu = performance.now();
    this.file = this.file.filter(q => q[0] > m.a);
    const s = Array.isArray(m.s) && m.s[0] > this.recuS ? m.s : null, livrer = max => { for (const [k, q] of m.f) if (k === this.recuF + 1 && k <= max) { this.recuF = k; this.presse = true; this.passer(q); } };
    if (s) { livrer(s[1]); if (this.recuF >= s[1]) { this.recuS = s[0]; this.passer(s[2]); } }
    livrer(Infinity);
  }
  passer(q) { if (q && typeof q === 'object' && !this.fini) this.recu(q); }
  fermer() {
    if (this.fini) return; this.dire({ k: 'bye' }); this.presse = true; this.tic(); this.fini = true; this.stop(); this.pouls();
    setTimeout(() => { for (const r of this.relais) r.fermer(); }, 400);
  }
}
