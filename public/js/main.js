import * as THREE from 'three';
import { MAPS, RAIL, railPos } from 'shared/maps.js';
import { MONTRE, NB_BOTS, OBSERVATION, Sim, STEP, ST, dirOf, rayBox, rayMiss, viser, voit, wrap } from 'shared/sim.js';
import { fabriquerTextures } from './modeles/matieres.js';
import { CAST, chargerPersos, Perso } from './persos.js';
import { Decor } from './decor.js';
import { QUALITES, Rendu } from './rendu.js';
import { son, reveiller } from './sons.js';
import { Ligne, chercherSalons } from './enligne.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NIVEAUX = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' };
const N = NB_BOTS + 1, EN_LIGNE = !new URLSearchParams(location.search).has('local'); // ?local : sans internet, par server.js
const SITE = location.hostname.endsWith('github.io') ? location.origin + location.pathname : 'https://nathancas9999.github.io/SPYXBOT/';
const texte = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); // l'autre joueur n'écrit jamais de HTML ici
const prefs = {
  map: MAPS[0].id, niveau: 'normal', role: 'spy', duo: 'spy', total: 2, visibilite: 'public',
  image: Object.hasOwn(QUALITES, localStorage.spyxImage) ? localStorage.spyxImage : 'eleve',
  sensibilite: clamp(Number(localStorage.spyxSensibilite) || 100, 40, 200),
};

const R = new Rendu($('vue')), { scene, cam: camera } = R;
R.regler(prefs.image);
camera.layers.enable(1); // couche 1 : repères, jamais dans les reflets
const ray = new THREE.Raycaster(); ray.layers.enable(1);

// ---------- Sources de jeu : même interface en solo et en réseau ----------
class Solo {
  constructor(role, opts) {
    this.role = role; this.sim = new Sim(opts); this.acc = 0; this.delai = .06; this.recu = null;
  }
  tick(dt) {
    this.acc = Math.min(this.acc + dt, .25);
    while (this.acc >= STEP) {
      this.acc -= STEP; this.sim.step();
      for (const e of this.sim.drain()) if (e.to === 'all' || e.to === this.role) this.evenement?.(e);
      this.recu?.(this.sim.snapshot(this.role));
    }
  }
  bouger(i) { this.sim.setInput(i); }
  agir(kind) { this.sim.spyAction(kind); }
  viser(a) { this.sim.setAim(a); }
  tirer(claim, a) { this.sim.setAim(a); this.sim.shoot(claim); }
  fermer() {}
}

class Reseau {
  constructor(premier) {
    this.reseau = true; this.delai = .11; this.envoi = 0;
    const recu = m => {
      if (this.ferme) return;
      if (m.k === 'relais') this.delai = .26;
      if (m.k === 'room') attendre({ code: m.code });
      if (m.k === 'salon') attendre(m);
      if (m.k === 'start') { this.role = m.role; this.total = m.total; lancer(this, m.map); }
      if (m.k === 'snap') this.recu?.(m.s);
      if (m.k === 'ev') this.evenement?.(m.e);
      if (m.k === 'err') { this.fermer(); menu(m.m, jeu?.source === this ? 'multi' : salon.origine); }
      if (m.k === 'left') { this.fermer(); menu(this.total === 3 ? 'Un joueur a quitté la partie.' : "L'autre joueur a quitté la partie."); }
    };
    if (EN_LIGNE) { this.ligne = new Ligne(premier, recu); return; }
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
    ws.onopen = () => this.dire(premier);
    ws.onmessage = ({ data }) => recu(JSON.parse(data));
    ws.onclose = () => { if (!this.ferme) { this.ferme = true; menu('Connexion au serveur perdue.'); } };
  }
  dire(m) { if (this.ligne) this.ligne.dire(m); else if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  tick() {}
  bouger(i) { const s = `${i.mx.toFixed(2)},${i.mz.toFixed(2)}`; if (s !== this.dernier) { this.dernier = s; this.dire({ k: 'in', ...i }); } }
  agir(kind) { this.dire({ k: 'act', kind }); }
  viser(a) { const t = performance.now(); if (t - this.envoi > 45) { this.envoi = t; this.dire({ k: 'aim', ...a }); } }
  tirer(claim, a) { this.dire({ k: 'aim', ...a }); this.dire({ k: 'shoot', claim, ...a }); }
  fermer() {
    if (this.ferme) return;
    this.ferme = true;
    if (this.ligne) this.ligne.fermer(); else this.ws.close();
  }
}

// ---------- Partie en cours ----------
let jeu = null, attente = null, mode = 'charge', enPause = false;
const decors = {};
let decor = null, persos = [];
const touches = new Set();

function poserDecor(id) {
  if (decor?.map.id === id) return;
  if (decor) scene.remove(decor.group);
  decor = decors[id] ||= new Decor(MAPS.find(m => m.id === id), R);
  decor.exterieur.poser(R);
}

// Étiquettes au-dessus des têtes
function etiquette(txt, fond, encre) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = fond; g.beginPath(); g.roundRect(4, 4, 248, 64, 10); g.fill();
  g.fillStyle = encre; g.font = '600 40px Bahnschrift, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 39);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false, color: new THREE.Color(1.5, 1.5, 1.5) });
}
const MARQUES = [null, etiquette('SUSPECT', '#f0b952', '#11191b'), etiquette('ÉCARTÉ', '#4a5a5c', '#dfe6e2'), etiquette('ESPION', '#ff4b3a', '#fff'), etiquette('ALLIÉ', '#8fe0a0', '#11191b')];
const marques = Array.from({ length: N }, () => { const s = new THREE.Sprite(MARQUES[1]); s.layers.set(1); s.visible = false; s.renderOrder = 9; scene.add(s); return s; });

// Repères numérotés de l'espion et laser du sniper
const vif = (r, g, b, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false, ...o });
const anneau = new THREE.Mesh(new THREE.RingGeometry(.34, .39, 48).rotateX(-Math.PI / 2), vif(1.8, 1.1, .3, { transparent: true, opacity: .8 }));
const NUMEROS = Array.from({ length: 5 }, (_, i) => {
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  g.translate(48, 48); g.rotate(Math.PI / 4); g.fillStyle = '#f0b952'; g.beginPath(); g.roundRect(-30, -30, 60, 60, 9); g.fill(); g.rotate(-Math.PI / 4);
  g.fillStyle = '#11191b'; g.font = '700 46px Bahnschrift, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, 0, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false, color: new THREE.Color(1.6, 1.6, 1.6) });
});
const balises = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(NUMEROS[0]), r = new THREE.Mesh(new THREE.RingGeometry(.72, .8, 48).rotateX(-Math.PI / 2), anneau.material); s.renderOrder = 8; r.position.y = .03; scene.add(s, r); return { s, r }; });
const laser = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 6).translate(0, .5, 0), vif(6, .35, .2, { transparent: true, opacity: .55, depthWrite: false }));
const impact = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 8), vif(14, 1, .6));
for (const o of [anneau, laser, impact, ...balises.flatMap(q => [q.s, q.r])]) o.layers.set(1);
scene.add(anneau, laser, impact);

function lancer(source, map, demo = false) {
  poserDecor(map);
  jeu = {
    source, role: source.role, demo, buf: [], t: null, chars: null, vu: null, cam: { yaw: null, pitch: .22 }, pos: new THREE.Vector3(),
    aim: { a: 0, h: RAIL.h0, yaw: Math.PI, pitch: -.35 }, va: 0, vh: 0, lunette: false, zoom: 13, marque: Array(N).fill(0), fini: 0, coeur: 0,
  };
  source.recu = s => { jeu.buf.push(s); if (jeu.buf.length > 40) jeu.buf.shift(); };
  source.evenement = evenement;
  for (const id of ['attente', 'fin', 'pause']) $(id).hidden = true;
  if (!demo) $('menu').hidden = true;
  enPause = false; mode = demo ? 'menu' : 'jeu';
  $('hud').hidden = demo;
  if (demo) return;
  placerSniper(); Object.assign(jeu.aim, viser(jeu.pos, 0, 1, 0));
  $('hud').className = jeu.role;
  $('roleHud').textContent = jeu.role === 'spy' ? 'Espion' : 'Sniper';
  $('temps').textContent = '–:––'; $('phase').textContent = 'Manche'; $('temps').className = '';
  $('montre').hidden = true;
  $('dossier').hidden = true;
  $('lunette').hidden = true; $('danger').style.opacity = 0; $('gauche').innerHTML = ''; $('invite').textContent = '';
  $('point').hidden = jeu.role === 'spy';
  $('touches').innerHTML = (jeu.role === 'spy'
    ? [['ZQSD', 'marcher'], ['E', 'observer'], ['R', 'geste de mission'], ['G', 'bavarder'], ['F', `montre (+${MONTRE.gain} s)`]]
    : [['Q D', 'tourner autour'], ['Z S', 'monter, descendre'], ['Clic droit', 'lunette'], ['Clic gauche', 'tirer'], ['E', 'marquer'], ['Molette', 'zoom']])
    .map(([k, t]) => `<span><kbd>${k}</kbd> ${t}</span>`).join('');
  annoncer(source.total === 3 ? (jeu.role === 'spy' ? 'Vous êtes deux espions. Agissez comme des bots.' : 'Deux humains à trouver. Si tu abats un bot, tu perds.') : jeu.role === 'spy' ? 'Tu es l\'humain. Agis comme un bot.' : 'Un seul est humain. Si tu abats un bot, tu perds.', 4);
  if (!verrou()) pauser(true);
}

const placerSniper = () => { const { x, y, z } = railPos(decor.map, jeu.aim.a, jeu.aim.h); jeu.pos.set(x, y, z); };

let finAnnonce = 0;
function annoncer(txt, duree = 3, alerte = false) {
  const a = $('annonce'); a.textContent = txt; a.className = alerte ? 'vu alerte' : 'vu'; finAnnonce = performance.now() + duree * 1000;
}

function evenement(e) {
  if (jeu.demo) return;
  if (e.type === 'montre' && jeu.role === 'spy') { son('mission'); annoncer(`+${e.gain} secondes`, 1.5); }
  if (e.type === 'montre' && jeu.role === 'sniper') { son('report'); annoncer(`Quelqu'un vient de regarder sa montre : +${e.gain} s`, 3, true); }
  if (e.type === 'abattu') { son('extract'); annoncer(jeu.role === 'sniper' ? 'Un espion de moins. Il en reste un.' : e.id === jeu.vu?.spy.you ? 'Tu es abattu. Ton allié continue.' : 'Ton allié est abattu. Finis tes missions !', 4, true); if (jeu.role === 'sniper') jeu.marque[e.id] = 3; }
  if (e.type === 'etape') { son('clic'); annoncer('Étape validée', 1.5); }
  if (e.type === 'shot') { son('shot'); if (e.hit < 0) annoncer(jeu.role === 'spy' ? 'Le sniper a manqué son tir' : 'Raté. Rechargement…', 2.5); }
  if (e.type === 'mission') { son('mission'); annoncer('Mission accomplie. Ne pars pas trop vite.', 2.5); }
  if (e.type === 'report') { son('report'); annoncer(`Mission accomplie : ${e.hint}`, 4, true); }
  if (e.type === 'extract') { son('extract'); annoncer(jeu.role === 'spy' ? 'Survis 10 secondes !' : 'Il a tout fini : 10 secondes pour tirer !', 4, true); }
}

// ---------- Interface ----------
let salon = {}, recherche = null, retourReglages = 'accueil';
const nomLieu = id => MAPS.find(m => m.id === id)?.name;
function apercu() {
  if (jeu?.demo && decor?.map.id === prefs.map) return;
  lancer(new Solo('demo', { map: prefs.map, spyAI: true, endless: true }), prefs.map, true);
}
function menu(info = '', page = info ? 'multi' : 'accueil') {
  if (jeu && !jeu.demo) jeu.source.fermer();
  attente?.fermer();
  attente = null;
  document.exitPointerLock?.();
  apercu();
  $('attente').hidden = true; $('menu').hidden = false;
  ouvrirEcran(page, info);
}
function ouvrirEcran(page, info = '') {
  if (page === 'reglages' && $('menu').dataset.ecran !== page) retourReglages = $('menu').dataset.ecran;
  recherche?.abort();
  $('menu').dataset.ecran = page;
  for (const article of $('menu').querySelectorAll('article')) article.hidden = article.id !== `ecran-${page}`;
  $('lieuApercu').textContent = nomLieu(prefs.map);
  $('info').textContent = info;
  $(`ecran-${page}`).querySelector('h1, h2').focus({ preventScroll: true });
  if (page === 'salons') actualiserSalons();
}

async function actualiserSalons() {
  recherche?.abort();
  const controle = recherche = new AbortController();
  $('listeEtat').textContent = 'Recherche des salons…';
  $('listeSalons').replaceChildren();
  $('actualiser').disabled = true;
  try {
    let salons;
    if (EN_LIGNE) salons = await chercherSalons(controle.signal);
    else {
      const recu = await fetch('/api/salons', { signal: controle.signal });
      if (!recu.ok) throw new Error();
      salons = await recu.json();
    }
    if (controle.signal.aborted) return;
    for (const { code, map, n, total } of salons) {
      const lieu = nomLieu(map);
      if (!lieu || ![2, 3].includes(total) || !Number.isInteger(n) || n < 1 || n >= total || !/^[A-Z]{4}$/.test(code)) continue;
      const ligne = document.createElement('li'), titre = document.createElement('strong'), bouton = document.createElement('button');
      titre.textContent = lieu;
      const places = document.createElement('span');
      places.textContent = `${n} / ${total} joueurs`;
      bouton.textContent = 'Rejoindre';
      bouton.setAttribute('aria-label', `Rejoindre le salon ${lieu}, ${n} joueurs sur ${total}`);
      bouton.onclick = () => connecter({ k: 'join', code });
      ligne.append(titre, places, bouton);
      $('listeSalons').append(ligne);
    }
    $('listeEtat').textContent = $('listeSalons').children.length ? '' : 'Aucun salon ouvert. Tu peux en créer un ou rejoindre par code.';
  } catch {
    if (!controle.signal.aborted) $('listeEtat').textContent = 'Impossible de charger les salons. Le code d’invitation reste disponible.';
  } finally {
    if (recherche === controle) { recherche = null; $('actualiser').disabled = false; }
  }
}

function connecter(demande) {
  reveiller();
  recherche?.abort();
  attente?.fermer();
  const hote = demande.k === 'create';
  salon = { hote, public: demande.public, map: demande.map, n: 1, total: demande.total, role: demande.role, origine: $('menu').dataset.ecran };
  $('menu').hidden = true; $('attente').hidden = false; $('copier').hidden = true;
  $('salonChiffres').hidden = true;
  $('salonType').textContent = hote ? (salon.public ? 'Salon public' : 'Salon privé') + ` · ${nomLieu(salon.map)}` : '';
  $('attenteNom').textContent = hote ? 'Création du salon' : 'Connexion au salon';
  $('attenteTxt').textContent = 'Connexion en cours…';
  $('attenteNom').focus();
  attente = new Reseau(demande);
}
function attendre(info) {
  salon = { ...salon, ...info };
  if (salon.hote && !salon.code) return;
  const { code, n, total, role, hote } = salon, manque = total - n;
  $('attenteNom').textContent = 'En attente de joueurs';
  $('salonChiffres').hidden = false; $('salonCode').hidden = !hote;
  $('codeGrand').textContent = code ?? ''; $('salonJoueurs').textContent = `${n} / ${total}`;
  $('attenteTxt').textContent = `Tu joues ${role === 'spy' ? 'espion' : 'sniper'}. La partie démarre quand ${manque === 1 ? 'le dernier joueur arrive' : 'le salon est complet'}.`;
  $('copier').hidden = !EN_LIGNE || !hote; $('copier').textContent = 'Copier le lien d’invitation';
  $('copier').onclick = async () => {
    const lien = new URL(SITE);
    lien.searchParams.set('code', code);
    try { await navigator.clipboard.writeText(lien.href); $('copier').textContent = 'Lien copié'; }
    catch { $('attenteTxt').textContent = lien.href; }
  };
}
function solo(role) {
  reveiller();
  prefs.role = role;
  lancer(new Solo(role, { map: prefs.map, level: prefs.niveau, spyAI: role === 'sniper', sniperAI: role === 'spy' }), prefs.map);
  verrouiller();
}
function choix(ids, liste, cle, change) {
  const groupes = ids.map($);
  const maj = () => { for (const g of groupes) for (const b of g.children) b.setAttribute('aria-pressed', b.value === String(prefs[cle])); };
  for (const g of groupes) for (const [v, t] of liste) {
    const b = document.createElement('button');
    b.type = 'button'; b.value = v; b.textContent = t;
    b.onclick = () => { prefs[cle] = v; maj(); change?.(); };
    g.append(b);
  }
  maj();
}
const roles = [['spy', 'Espion'], ['sniper', 'Sniper']];
choix(['roles'], roles, 'role');
choix(['maps', 'mapsMulti'], MAPS.map(m => [m.id, m.name]), 'map', () => {
  apercu();
  $('lieuApercu').textContent = nomLieu(prefs.map);
});
choix(['niveaux'], Object.entries(NIVEAUX), 'niveau');
choix(['total'], [[2, '2 joueurs'], [3, '3 joueurs · deux espions']], 'total');
choix(['duo'], roles, 'duo');
const expliquerVisibilite = () => { $('visibiliteInfo').textContent = prefs.visibilite === 'public' ? 'Le salon apparaît dans la liste publique.' : 'Les joueurs rejoignent avec ton code d’invitation.'; };
choix(['visibilite'], [['public', 'Public'], ['prive', 'Sur invitation']], 'visibilite', expliquerVisibilite);
expliquerVisibilite();
choix(['images'], Object.entries(QUALITES).map(([k, q]) => [k, q.nom]), 'image', () => { localStorage.spyxImage = prefs.image; R.regler(prefs.image); decor.exterieur.poser(R); });
$('sensibilite').value = prefs.sensibilite;
const montrerSensibilite = () => { $('sensibiliteValeur').value = `${prefs.sensibilite} %`; };
montrerSensibilite();
$('sensibilite').oninput = () => { prefs.sensibilite = $('sensibilite').valueAsNumber; localStorage.spyxSensibilite = prefs.sensibilite; montrerSensibilite(); };
for (const b of document.querySelectorAll('[data-ouvrir]')) b.onclick = () => ouvrirEcran(b.dataset.ouvrir);
document.querySelector('[data-retour-reglages]').onclick = () => ouvrirEcran(retourReglages);
for (const b of document.querySelectorAll('.menuBtn')) b.onclick = () => menu();
$('jouerSolo').onclick = () => solo(prefs.role);
$('creer').onclick = () => connecter({ k: 'create', map: prefs.map, role: prefs.duo, total: prefs.total, public: prefs.visibilite === 'public' });
$('actualiser').onclick = actualiserSalons;
$('rejoindre').onsubmit = e => {
  e.preventDefault();
  const code = $('code').value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { $('info').textContent = 'Le code contient quatre lettres.'; $('code').focus(); return; }
  connecter({ k: 'join', code });
};
$('annuler').onclick = () => menu('', 'multi');
$('reprendre').onclick = verrouiller;
$('rejouer').onclick = () => { if (jeu.source.reseau) jeu.source.dire({ k: 'again' }); else solo(prefs.role); };

// ---------- Commandes ----------
function verrouiller() {
  if (!partieEnCours() || verrou()) return;
  $('verrouInfo').textContent = '';
  try { $('vue').requestPointerLock()?.catch(echecVerrou); }
  catch { echecVerrou(); }
}
const verrou = () => document.pointerLockElement === $('vue');
const partieEnCours = () => mode === 'jeu' && !jeu.fini;
const actif = () => partieEnCours() && verrou() && !enPause;
function pauser(debut = false) {
  enPause = true;
  touches.clear();
  jeu.lunette = false; jeu.va = jeu.vh = 0;
  if (jeu.role === 'spy') jeu.source.bouger({ mx: 0, mz: 0 });
  $('pauseTitre').textContent = debut ? 'Souris à verrouiller' : jeu.source.reseau ? 'La partie continue' : 'Pause';
  $('reprendre').textContent = debut ? 'Verrouiller la souris' : 'Reprendre';
  $('verrouInfo').textContent = '';
  $('pause').hidden = false;
  $('reprendre').focus();
}
function echecVerrou() {
  if (partieEnCours() && !verrou()) $('verrouInfo').textContent = 'Le navigateur a refusé le verrouillage. Clique sur le bouton pour réessayer.';
}
let muet = 0, moyenne = 0;
document.addEventListener('pointerlockchange', () => {
  if (!partieEnCours()) return;
  if (!verrou()) { if (!enPause) pauser(); return; }
  muet = performance.now() + 90; moyenne = 0;
  enPause = false; $('pause').hidden = true;
});
document.addEventListener('pointerlockerror', echecVerrou);
addEventListener('blur', () => touches.clear());
addEventListener('mousemove', e => {
  if (!actif()) return;
  // Certains navigateurs envoient parfois un mouvement énorme et faux : on l'ignore.
  const l = Math.hypot(e.movementX, e.movementY), faux = l > 90 + moyenne * 7;
  moyenne += (Math.min(l, 200) - moyenne) * .25;
  if (faux || performance.now() < muet) return;
  const k = .0022 * prefs.sensibilite / 100 * (jeu.lunette ? camera.fov / 50 : 1);
  if (jeu.role === 'spy') {
    jeu.cam.yaw = wrap(jeu.cam.yaw - e.movementX * k); jeu.cam.pitch = clamp(jeu.cam.pitch + e.movementY * k, -.5, 1.1);
  } else { jeu.aim.yaw = wrap(jeu.aim.yaw - e.movementX * k); jeu.aim.pitch = clamp(jeu.aim.pitch - e.movementY * k, -1.4, .6); }
});
$('vue').addEventListener('contextmenu', e => { if (actif()) e.preventDefault(); });
$('vue').addEventListener('mousedown', e => {
  if (!actif()) return;
  if (jeu.role !== 'sniper') return;
  if (e.button === 2) jeu.lunette = true;
  if (e.button === 0) tirer();
});
addEventListener('mouseup', e => { if (e.button === 2 && jeu) jeu.lunette = false; });
addEventListener('wheel', e => { if (actif() && jeu.role === 'sniper') jeu.zoom = clamp(jeu.zoom + Math.sign(e.deltaY) * 2, 7, 24); }, { passive: true });
addEventListener('keydown', e => {
  if (e.code === 'Escape' && !e.repeat && mode === 'menu') {
    if (!$('attente').hidden) { menu('', 'multi'); return; }
    const page = $('menu').dataset.ecran;
    const parent = { jouer: 'accueil', solo: 'jouer', multi: 'jouer', salons: 'multi', creer: 'multi', reglages: retourReglages }[page];
    if (parent) ouvrirEcran(parent);
    return;
  }
  if (!actif() || e.repeat) return;
  touches.add(e.code);
  if (jeu.role === 'spy') {
    if (e.code === 'KeyE') jeu.source.agir('act');
    if (e.code === 'KeyR') jeu.source.agir('special');
    if (e.code === 'KeyG') jeu.source.agir('bluff');
    if (e.code === 'KeyF') jeu.source.agir('watch');
  } else {
    if (e.code === 'KeyE') { const c = cible(.6, true); if (c >= 0) { jeu.marque[c] = (jeu.marque[c] + 1) % 3; son('clic'); } }
  }
});
addEventListener('keyup', e => touches.delete(e.code));

const appui = (...k) => (k.some(c => touches.has(c)) ? 1 : 0);
/** Le sniper glisse autour du bâtiment ; son regard tourne d'autant, sans jamais être recadré. */
function deplacerSniper(dt) {
  const f = jeu.lunette ? .3 : 1, k = 1 - Math.exp(-dt * 7), A = jeu.aim;
  jeu.va += ((appui('KeyD', 'ArrowRight') - appui('KeyA', 'ArrowLeft')) * .55 * f - jeu.va) * k;
  jeu.vh += ((appui('KeyW', 'ArrowUp') - appui('KeyS', 'ArrowDown')) * 3 * f - jeu.vh) * k;
  const cap = () => Math.atan2(-jeu.pos.x, -jeu.pos.z), avant = cap();
  A.a = wrap(A.a + jeu.va * dt); A.h = clamp(A.h + jeu.vh * dt, RAIL.hMin, RAIL.hMax);
  placerSniper(); A.yaw = wrap(A.yaw + wrap(cap() - avant));
}

/** Personnage le plus proche de l'axe du viseur. */
const visibleDuSniper = c => [1.5, .8].some(y => voit(jeu.pos, c.x, y, c.z, decor.layout.opaques));
function cible(tol, visible = false) {
  const d = dirOf(jeu.aim.yaw, jeu.aim.pitch);
  let best = -1, bd = tol;
  jeu.chars?.forEach((c, i) => {
    const m = rayMiss(jeu.pos, d, c.x, c.z);
    if (m < bd && (!visible || (jeu.marque[i] < 3 && c.st !== ST.dead && visibleDuSniper(c)))) { bd = m; best = i; }
  });
  return best;
}
/** Distance du premier obstacle : boîtes pour l'affichage, vraies formes pour un tir. */
function rayon(o, d, rapide) {
  if (rapide) return decor.boites.reduce((l, q) => Math.min(l, rayBox(o, d, q)), d[1] < 0 ? -o.y / d[1] : 60);
  ray.set(new THREE.Vector3(o.x, o.y, o.z), new THREE.Vector3(...d)); ray.far = 70; return decor.obstacle(ray);
}
function tirer() {
  if (jeu.vu?.sniper?.reload > 0) return;
  const d = dirOf(jeu.aim.yaw, jeu.aim.pitch);
  let c = cible(.27);
  if (c >= 0) { const p = jeu.chars[c]; if (rayon(jeu.pos, d) < Math.hypot(p.x - jeu.pos.x, 1 - jeu.pos.y, p.z - jeu.pos.z) - .9) c = -1; }
  jeu.recul = 1;
  jeu.source.tirer(c, jeu.aim);
}

// ---------- Boucle ----------
function interpoler(dt) {
  const b = jeu.buf;
  if (!b.length) return;
  const but = b[b.length - 1].t - jeu.source.delai;
  jeu.t = jeu.t === null || Math.abs(but - jeu.t) > .5 ? but : jeu.t + dt + (but - jeu.t - dt) * .1;
  let i = b.length - 1;
  while (i > 0 && b[i - 1].t > jeu.t) i--;
  const z = b[i], a = b[Math.max(0, i - 1)], k = z === a ? 1 : clamp((jeu.t - a.t) / (z.t - a.t), 0, 1);
  jeu.vu = b[b.length - 1];
  jeu.chars = z.chars.map((c, n) => { const p = a.chars[n]; return { x: p[0] + (c[0] - p[0]) * k, z: p[1] + (c[1] - p[1]) * k, yaw: p[2] + wrap(c[2] - p[2]) * k, st: c[3], prop: c[4] }; });
}

const suiteAlliee = A => !A ? '' : A.mort ? '<p>Ton allié est abattu.</p>' : `<p>Ton allié : ${+A.fait} mission${A.fait > 1 ? 's' : ''} sur ${+A.total}</p>`;
function hud() {
  const s = jeu.vu, reste = s.extract || s.left, sec = Math.max(0, Math.ceil(reste));
  $('temps').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  $('temps').className = s.extract || s.left < 20 ? 'urgent' : '';
  $('phase').textContent = s.extract ? 'Extraction' : 'Manche';
  if (performance.now() > finAnnonce) $('annonce').classList.remove('vu');
  let g, h = '';
  if (s.spy) {
    const regardeMontre = s.chars[s.spy.you][3] === ST.watch;
    const ici = regardeMontre ? null : s.spy.special, near = regardeMontre ? -1 : s.spy.near;
    const A = s.spy.ally, missions = s.spy.missions, faites = missions.filter(q => q.done).length;
    g = (s.spy.mort ? '<h3>Tu es abattu</h3><p>Tu suis ton allié. Il peut encore gagner pour vous deux.</p>' : `<h3>Tes missions <span>${faites} / ${missions.length}</span></h3>`) + '<ol' + (s.spy.mort ? ' hidden' : '') + '>' + missions.map(q => `<li class="${q.done ? 'fait' : q.p > 0 ? 'encours' : ''}">${texte(q.txt)}${q.cible !== undefined ? ' ' + (CAST[q.cible]?.nom || '') : ''}${q.done ? '' : `<i style="width:${(q.p * 100).toFixed(0)}%"></i>`}</li>`).join('') + '</ol>';
    g += suiteAlliee(A);
    const suivi = missions.find(q => q.kind === 'longue' && q.p > 0 && !q.done);
    const l = [];
    if (suivi) l.push(`<span class="observation">Observation · ${((1 - suivi.p) * OBSERVATION).toFixed(1)} s <progress aria-label="Observation" max="1" value="${suivi.p}"></progress></span>`);
    if (ici) l.push(`<span><kbd>R</kbd> ${{ micro: 'Poser le micro', photo: 'Prendre la photo', contact: 'Murmurer' }[ici]}</span>`);
    if (near >= 0) l.push(`<span><kbd>E</kbd> ${decor.layout.props[near].def.label}</span>`);
    if (s.spy.bavardage >= 0) l.push(`<span><kbd>G</kbd> Bavarder avec ${CAST[s.spy.bavardage].nom}</span>`);
    h = l.join('');
    const pret = s.spy.montre <= 0;
    $('montre').hidden = !!s.extract || s.spy.mort;
    $('montre').classList.toggle('pret', pret);
    $('montreTexte').textContent = s.spy.montreActive ? 'Montre en cours…' : pret ? `Montre · +${MONTRE.gain} s` : `Recharge · ${Math.ceil(s.spy.montre)} s`;
    $('montre').style.setProperty('--recharge', `${100 * clamp(1 - s.spy.montre / MONTRE.attente, 0, 1)}%`);
  } else {
    const n = s.sniper;
    g = (n.espions > 1 ? `<h3>${n.vifs > 1 ? 'Les deux espions doivent' : 'Le dernier espion doit'}</h3><ol>` : '<h3>L\'espion doit</h3><ol>') + n.missions.map(([t, f]) => `<li class="${f ? 'fait' : ''}">${texte(t)}</li>`).join('') + `</ol><p>${n.reload > 0 ? `Rechargement… ${Math.ceil(n.reload)} s` : 'Balle prête'}</p>`;
    const vise = actif() ? cible(.6, true) : -1;
    if (vise >= 0) h = `<span><strong>${CAST[vise].nom}</strong></span><span><kbd>E</kbd> ${['Marquer suspect', 'Écarter', 'Effacer la marque'][jeu.marque[vise]]}</span>`;
    const dossier = jeu.marque.map((m, i) => m === 1 || m === 2 ? `<li data-marque="${m}"><strong>${CAST[i].nom}</strong><span>${m === 1 ? 'Suspect' : 'Écarté'}</span></li>` : '').join('');
    if (dossier !== jeu.dossier) {
      jeu.dossier = dossier;
      $('dossier').hidden = !dossier;
      $('dossierListe').innerHTML = dossier;
    }
  }
  if (h !== jeu.inv) { jeu.inv = h; $('invite').innerHTML = h; }
  if (g !== jeu.html) { jeu.html = g; $('gauche').innerHTML = g; }
}

const RAISONS = {
  spy: { spy_shot: ['Démasqué', 'Le sniper t\'a reconnu parmi les bots.'], bot_shot: ['Gagné', 'Le sniper a abattu un vrai bot.'], extracted: ['Gagné', 'Cinq missions accomplies sans te faire repérer.'], timeout: ['Perdu', 'Le temps est écoulé avant la fin de tes missions.'] },
  sniper: { spy_shot: ['Gagné', 'C\'était bien l\'humain.'], bot_shot: ['Perdu', 'Tu as abattu un vrai bot. L\'espion est marqué en rouge.'], extracted: ['Perdu', 'L\'espion a fini ses missions et s\'est échappé.'], timeout: ['Gagné', 'L\'espion n\'a pas fini à temps.'] },
};
const TRIO = {
  spy: { spy_shot: ['Démasqués', 'Le sniper vous a eus tous les deux.'], extracted: ['Gagné', 'Toutes les missions sont faites, et il reste un espion debout.'], timeout: ['Perdu', 'Le temps est écoulé avant la fin des missions.'] },
  sniper: { spy_shot: ['Gagné', 'Les deux espions sont tombés.'], bot_shot: ['Perdu', 'Tu as abattu un vrai bot. Les espions sont marqués en rouge.'], extracted: ['Perdu', 'Les espions ont fini leurs missions et se sont échappés.'], timeout: ['Gagné', 'Les espions n\'ont pas fini à temps.'] },
};
function finir() {
  const o = jeu.vu.over, trio = jeu.source.total === 3, gagne = o.winner === jeu.role, [t, p] = { ...RAISONS[jeu.role], ...(trio && TRIO[jeu.role]) }[o.reason];
  jeu.fini = performance.now(); jeu.lunette = false; touches.clear();
  for (const id of o.spies) jeu.marque[id] = 3;
  setTimeout(() => son(gagne ? 'gagne' : 'perdu'), 700);
  const partie = jeu;
  setTimeout(() => {
    if (jeu !== partie) return;
    document.exitPointerLock?.();
    $('fin').className = gagne ? 'gagne' : 'perdu'; $('finTitre').textContent = t; $('finTxt').textContent = p;
    $('finBilan').replaceChildren(...(o.bilan ?? []).map(({ id, faites, total }) => {
      const ligne = document.createElement('li');
      ligne.textContent = `${CAST[id].nom} · ${faites}/${total} missions`;
      return ligne;
    }));
    $('rejouer').textContent = trio ? 'Rejouer (le sniper change)' : jeu.source.reseau ? 'Revanche (rôles inversés)' : 'Rejouer';
    $('pause').hidden = true; $('fin').hidden = false; $('hud').hidden = true;
  }, 1600);
}

const V = new THREE.Vector3(), W = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0);
/** Personnage suivi par la caméra : soi, ou son allié une fois abattu. */
function suivi() { const s = jeu.vu.spy; return s.mort && s.ally && !s.ally.mort && !jeu.vu.over ? s.ally.id : s.you; }
function cadrer(dt, t) {
  let fov = 50;
  if (persos[0]) for (const q of persos) q.group.visible = true;
  if (jeu.demo) {
    const g = t * .05, q = decor.map; fov = 46;
    camera.position.set(Math.sin(g) * (q.w / 2 + 9), 8.5 + Math.sin(t * .11) * 1.5, Math.cos(g) * (q.d / 2 + 10)); camera.lookAt(0, .4, 0);
    camera.setViewOffset(innerWidth, innerHeight, innerWidth > 850 ? -innerWidth * .16 : 0, 0, innerWidth, innerHeight);
  } else {
    if (camera.view?.enabled) camera.clearViewOffset();
    if (jeu.role === 'spy') {
      const c = jeu.chars[suivi()]; if (jeu.cam.yaw === null) jeu.cam.yaw = c.yaw;
      const { yaw, pitch } = jeu.cam, d = dirOf(yaw, -pitch), q = decor.map, o = { x: c.x, y: 1.6, z: c.z }, ar = d.map(v => -v);
      // La caméra recule jusqu'au premier mur, façade ou plafond
      let l = 2.9; for (const w of decor.boites) if (w.y1 > 1.5) l = Math.min(l, rayBox(o, ar, { ...w, x0: w.x0 - .14, x1: w.x1 + .14, z0: w.z0 - .14, z1: w.z1 + .14 }));
      for (const [v, e, max] of [[ar[0], o.x, q.w / 2 - .2], [ar[2], o.z, q.d / 2 - .2]]) if (Math.abs(v) > 1e-4) l = Math.min(l, (Math.sign(v) * max - e) / v);
      if (ar[1] > 1e-3) l = Math.min(l, (3.2 - o.y) / ar[1]); else if (ar[1] < -1e-3) l = Math.min(l, (.25 - o.y) / ar[1]);
      l = Math.max(.05, l); jeu.recule = jeu.recule === undefined || l < jeu.recule ? l : jeu.recule + (l - jeu.recule) * (1 - Math.exp(-dt * 6)); l = jeu.recule;
      const cote = Math.min(.35, l * .13), sx = -Math.cos(yaw) * cote, sz = Math.sin(yaw) * cote;
      camera.position.set(o.x + ar[0] * l + sx, o.y + ar[1] * l, o.z + ar[2] * l + sz); camera.lookAt(camera.position.x + d[0], camera.position.y + d[1], camera.position.z + d[2]); fov = 60;
      persos[suivi()].group.visible = l > .75;
    } else {
      if (actif()) deplacerSniper(dt);
      jeu.recul = Math.max(0, (jeu.recul || 0) - dt * 2.5);
      const d = dirOf(jeu.aim.yaw, jeu.aim.pitch + jeu.recul ** 2 * .035);
      camera.position.copy(jeu.pos); camera.lookAt(jeu.pos.x + d[0], jeu.pos.y + d[1], jeu.pos.z + d[2]);
      if (jeu.lunette) fov = jeu.zoom;
      $('lunette').hidden = !jeu.lunette; $('point').hidden = jeu.lunette;
    }
  }
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 16)); camera.updateProjectionMatrix(); }
}

const echelle = (s, k) => s.position.distanceTo(camera.position) * Math.tan(camera.fov * Math.PI / 360) * k;
function reperes(dt, t) {
  const espion = !jeu.demo && jeu.role === 'spy' && !jeu.fini;
  anneau.visible = laser.visible = impact.visible = espion; for (const q of balises) q.s.visible = q.r.visible = false;
  if (espion) {
    const s = jeu.vu.spy, c = jeu.chars[suivi()];
    anneau.position.set(c.x, .03, c.z);
    let i = 0;
    if (!s.mort) s.missions.forEach((q, n) => q.rep.forEach(p => {
      const B = balises[i++]; if (!B) return; const o = p.c !== undefined ? jeu.chars[p.c] : { x: p[0], z: p[1] };
      B.s.material = NUMEROS[n]; B.s.visible = true; B.s.position.set(o.x, (p.c !== undefined ? 2.15 : p[2] ? 1.3 : 2.7) + Math.sin(t * 2.5 + i) * .05, o.z); B.s.scale.setScalar(echelle(B.s, .075));
      if (p[2]) { B.r.visible = true; B.r.position.set(o.x, .03, o.z); }
    }));
    // Le laser montre exactement ce que vise le sniper
    const a = jeu.vu.aim, o = railPos(decor.map, a.a, a.h), d = dirOf(a.yaw, a.pitch);
    jeu.las ||= { p: new THREE.Vector3(o.x, o.y, o.z), d: new THREE.Vector3(...d) };
    jeu.las.p.lerp(W.set(o.x, o.y, o.z), 1 - Math.exp(-dt * 14)); jeu.las.d.lerp(W.set(...d), 1 - Math.exp(-dt * 22)).normalize();
    const dd = jeu.las.d.toArray(); let l = Math.min(rayon(jeu.las.p, dd, true), 40);
    for (const q of jeu.chars) if (rayMiss(jeu.las.p, dd, q.x, q.z) < .24) l = Math.min(l, Math.hypot(q.x - jeu.las.p.x, 1.1 - jeu.las.p.y, q.z - jeu.las.p.z) - .2);
    laser.position.copy(jeu.las.p); laser.quaternion.setFromUnitVectors(HAUT, jeu.las.d); laser.scale.y = l;
    impact.position.copy(jeu.las.p).addScaledVector(jeu.las.d, l);
    const vise = rayMiss(jeu.las.p, dd, c.x, c.z) < .45;
    $('danger').style.opacity = vise ? .8 : 0;
    if (vise && (jeu.coeur -= dt) <= 0) { son('coeur'); jeu.coeur = .85; }
  } else $('danger').style.opacity = 0;
  if (espion && jeu.vu.spy.ally) jeu.marque[jeu.vu.spy.ally.id] = 4;
  marques.forEach((s, i) => {
    const m = jeu.demo ? 0 : jeu.marque[i], c = jeu.chars[i]; s.visible = !!m && !!c;
    if (!s.visible) return;
    if (jeu.role === 'sniper' && !jeu.fini && !visibleDuSniper(c)) { s.visible = false; return; }
    s.material = MARQUES[m]; s.position.set(c.x, c.st === ST.dead ? .9 : 2.05, c.z);
    const e = echelle(s, .07); s.scale.set(e * 3.55, e, 1);
  });
}

let avant = performance.now();
function image(now) {
  requestAnimationFrame(image);
  const dt = Math.min(.1, (now - avant) / 1000), t = now / 1000; avant = now;
  if (!jeu) return;
  const fige = enPause && !jeu.source.reseau;
  if (!fige) {
    if (jeu.role === 'spy' && !jeu.demo) {
      const f = appui('KeyW', 'ArrowUp') - appui('KeyS', 'ArrowDown'), r = appui('KeyD', 'ArrowRight') - appui('KeyA', 'ArrowLeft'), yaw = jeu.cam.yaw || 0;
      jeu.source.bouger({ mx: Math.sin(yaw) * f - Math.cos(yaw) * r, mz: Math.cos(yaw) * f + Math.sin(yaw) * r });
    } else if (jeu.role === 'sniper') jeu.source.viser(jeu.aim);
    jeu.source.tick(dt);
    interpoler(dt);
  }
  if (!jeu.chars) return;
  jeu.chars.forEach((c, i) => persos[i].update(fige ? 0 : dt, c.x, c.z, c.yaw, c.st, c.st === ST.act && c.prop >= 0 ? decor.layout.props[c.prop].def.anim : 'look', c.prop));
  if (!jeu.demo) { if (!jeu.fini) hud(); if (jeu.vu.over && !jeu.fini) finir(); }
  cadrer(dt, t);
  decor.update(t, camera);
  reperes(dt, t);
  R.fin.material.uniforms.noir.value = Math.max(0, (R.fin.material.uniforms.noir.value || 0) - dt * 1.6);
  R.image(t);
}

// ---------- Chargement ----------
const barre = document.querySelector('.barre i'), avance = (v, txt) => { barre.style.width = `${v * 100}%`; if (txt) $('etape').textContent = txt; };
try {
  await fabriquerTextures(p => avance(p * .4));
  avance(.4, 'Modelage des personnages…');
  await chargerPersos(p => avance(.4 + p * .55));
  persos = Array.from({ length: N }, (_, i) => new Perso(i, scene));
  avance(1, 'Mise en place…');
  await new Promise(r => setTimeout(r, 30));
  menu();
  $('charge').remove();
  const invite = new URLSearchParams(location.search).get('code');
  if (invite) {
    $('code').value = invite.slice(0, 4).toUpperCase();
    ouvrirEcran('salons', 'Ton code d’invitation est prêt.');
    $('code').focus();
    const url = new URL(location.href);
    url.searchParams.delete('code');
    history.replaceState(null, '', url);
  }
  requestAnimationFrame(image);
} catch (e) {
  console.error(e);
  $('etape').className = 'panne'; $('etape').textContent = `Le jeu n'a pas pu se charger : ${e.message}. Recharge la page, ou essaie un autre navigateur à jour.`;
}
// Accès pour les tests et le débogage depuis la console.
window.SPYXBOT = { get jeu() { return jeu; }, get decor() { return decor; }, R, camera, touches };
