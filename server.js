// Sert le jeu et arbitre les parties à deux.
import http from 'node:http';
import os from 'node:os';
import { exec } from 'node:child_process';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { nouveauCode, Salle } from './shared/salle.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 3000;
const MOUNTS = [['/vendor/three/', 'node_modules/three/'], ['/vendor/peerjs/', 'node_modules/peerjs/'], ['/shared/', 'shared/'], ['/', 'public/']];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const rooms = new Map();

const server = http.createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (req.method === 'GET' && url === '/api/salons') {
      const salons = [];
      for (const [code, salle] of rooms) {
        if (salle.public && !salle.pleine) salons.push({ code, map: salle.map, n: salle.joueurs.length, total: salle.total });
        if (salons.length === 60) break;
      }
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(salons));
      return;
    }
    if (url === '/') url = '/index.html';
    const [prefix, dir] = MOUNTS.find(m => url.startsWith(m[0]));
    const base = path.join(ROOT, dir), file = path.join(base, url.slice(prefix.length));
    if (!file.startsWith(base)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch { res.writeHead(404); res.end('Introuvable'); }
});

const say = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));

function leave(ws) {
  const { room, code } = ws;
  if (!room) return;
  const membres = room.joueurs;
  ws.room = null;
  if (room.quitter(ws)) { rooms.delete(code); for (const p of membres) p.room = null; }
}

function handle(ws, m) {
  if (m.k === 'create' && !ws.room) {
    do ws.code = nouveauCode(); while (rooms.has(ws.code));
    rooms.set(ws.code, ws.room = new Salle(m.map, m.total));
    ws.room.public = m.public === true;
    ws.room.entrer(ws, m.role);
    say(ws, { k: 'room', code: ws.code });
  } else if (m.k === 'join' && !ws.room) {
    const code = String(m.code).toUpperCase(), r = rooms.get(code);
    if (!r || r.pleine) return say(ws, { k: 'err', m: r ? 'Cette partie est déjà complète.' : 'Aucune partie avec ce code. Vérifie les 4 lettres.' });
    ws.code = code; ws.room = r; r.entrer(ws);
  } else ws.room?.recevoir(ws, m);
}

const wss = new WebSocketServer({ server, maxPayload: 1024 });
wss.on('connection', ws => {
  ws.dire = m => say(ws, m);
  ws.on('message', raw => { let m; try { m = JSON.parse(raw); } catch { return; } if (m && typeof m === 'object') handle(ws, m); });
  ws.on('close', () => leave(ws));
  ws.on('error', () => {});
});

// Jouer.bat passe --ouvrir : la page s'ouvre une fois le serveur prêt.
const ouvrir = () => process.argv.includes('--ouvrir') && exec(`start "" http://localhost:${PORT}`);
server.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log(`Le port ${PORT} est déjà pris : SPYXBOT tourne sans doute dans une autre fenêtre.`); ouvrir();
});
wss.on('error', () => {}); // déjà traité par server
server.listen(PORT, () => {
  console.log('Garde cette fenêtre ouverte pendant que tu joues.');
  ouvrir();
  console.log(`SPYXBOT : http://localhost:${PORT}`);
  for (const l of Object.values(os.networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`Sans internet, même réseau : http://${l.address}:${PORT}/?local`);
});
