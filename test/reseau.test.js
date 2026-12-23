import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';

test('une partie à deux se crée, se joue et protège l\'identité de l\'espion', async t => {
  const port = 3977, p = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT: port } });
  t.after(() => p.kill());
  await new Promise(r => p.stdout.once('data', r));
  assert.equal((await fetch(`http://localhost:${port}/..%2fserver.js`)).status, 404);
  const open = () => new Promise(r => { const ws = new WebSocket(`ws://localhost:${port}`); ws.log = []; ws.on('message', m => ws.log.push(JSON.parse(m))); ws.on('open', () => r(ws)); });
  const until = async (ws, f) => { for (let i = 0; i < 100; i++) { const m = ws.log.find(f); if (m) return m; await new Promise(r => setTimeout(r, 30)); } throw new Error('message attendu non reçu'); };
  const a = await open(), b = await open(), c = await open(), tell = (ws, m) => ws.send(JSON.stringify(m));
  t.after(() => { a.close(); b.close(); c.close(); });
  const salons = () => fetch(`http://localhost:${port}/api/salons`).then(r => r.json());
  tell(b, { k: 'join', code: 'ZZZZ' }); await until(b, m => m.k === 'err');
  tell(a, { k: 'create', map: 'bureau', role: 'spy' });
  const { code } = await until(a, m => m.k === 'room');
  assert.deepEqual(await salons(), []);
  tell(c, { k: 'create', map: 'penthouse', role: 'spy', public: true, total: 3 });
  const { code: publicCode } = await until(c, m => m.k === 'room');
  assert.deepEqual(await salons(), [{ code: publicCode, map: 'penthouse', n: 1, total: 3 }]);
  tell(b, { k: 'join', code });
  assert.deepEqual(await until(a, m => m.k === 'start'), { k: 'start', role: 'spy', map: 'bureau', total: 2 });
  assert.equal((await until(b, m => m.k === 'start')).role, 'sniper');
  const s = (await until(a, m => m.k === 'snap')).s;
  assert.equal(typeof s.spy.you, 'number');
  await until(b, m => m.k === 'snap');
  assert.ok(b.log.filter(m => m.k === 'snap').every(m => !m.s.spy && !m.s.aim));
  // L'espion marche
  const [x, z] = s.chars[s.spy.you];
  for (const [mx, mz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { tell(a, { k: 'in', mx, mz }); await new Promise(r => setTimeout(r, 450)); }
  await until(a, m => m.k === 'snap' && Math.hypot(m.s.chars[s.spy.you][0] - x, m.s.chars[s.spy.you][1] - z) > .2);
  a.close(); await until(b, m => m.k === 'left');
  const d = await open(), e = await open();
  t.after(() => { d.close(); e.close(); });
  tell(d, { k: 'join', code: publicCode });
  await until(c, m => m.k === 'salon' && m.n === 2);
  assert.deepEqual(await salons(), [{ code: publicCode, map: 'penthouse', n: 2, total: 3 }]);
  tell(e, { k: 'join', code: publicCode });
  await until(c, m => m.k === 'start');
  assert.deepEqual(await salons(), []);
});

test('salle à trois : salon, rôles, événements privés, rotation du sniper', async () => {
  const { Salle } = await import('../shared/salle.js');
  let tic; const salle = new Salle('musee', 3, f => { tic = f; return () => {}; }), J = [0, 1, 2, 3].map(() => ({ log: [], dire(m) { this.log.push(m); } })), [a, b, c, d] = J;
  salle.entrer(a, 'spy'); salle.entrer(d); assert.equal(d.role, 'sniper');
  assert.equal(salle.quitter(d), false); salle.entrer(b); assert.equal(b.role, 'sniper'); assert.equal(salle.pleine, false);
  salle.entrer(c); assert.deepEqual([a, b, c].map(j => j.role), ['spy', 'sniper', 'spy']); assert.ok(salle.pleine);
  await new Promise(r => setTimeout(r, 60)); salle.sim.emit('mission', 'spy', { n: 1 }); tic();
  const snap = j => j.log.findLast(m => m.k === 'snap').s, ev = j => j.log.filter(m => m.k === 'ev').length;
  assert.equal(snap(a).spy.you, salle.sim.equipe[0].id); assert.equal(snap(c).spy.you, salle.sim.equipe[1].id); assert.equal(snap(a).spy.ally.id, snap(c).spy.you);
  assert.equal(snap(b).spy, undefined); assert.deepEqual([ev(a), ev(b), ev(c)], [0, 0, 1]);
  const vus = new Set(); for (let i = 0; i < 3; i++) { salle.sim.finish('spy', 'extracted'); salle.recevoir(a, { k: 'again' }); vus.add([a, b, c].findIndex(j => j.role === 'sniper')); assert.equal(salle.joueurs.filter(j => j.role === 'sniper').length, 1); }
  assert.equal(vus.size, 3); assert.equal(salle.quitter(c), true); assert.equal(a.log.at(-1).k, 'left');
});

test('relais de secours : ordre et livraison malgré 40 % de pertes et des doublons', async () => {
  const { Canal } = await import('../public/js/relais.js'), recus = { a: [], b: [] }, tics = [];
  const minuteur = (f, ms) => { if (ms === 100) tics.push(f); return () => {}; };
  const a = new Canal('x', 'a', 'b', m => recus.a.push(m), minuteur, []), b = new Canal('x', 'b', 'a', m => recus.b.push(m), minuteur, []);
  let g = 7; const alea = () => (g = g * 16807 % 2147483647) / 2147483647, fil = vers => ({ charge: 0, dire: (_, m) => { for (let i = 0; i < 2; i++) if (alea() > .4) vers().trame(JSON.parse(JSON.stringify(m))); }, fermer() {}, battre() {} });
  a.relais = [fil(() => b)]; b.relais = [fil(() => a)];
  for (let i = 0; i < 60; i++) { a.dire({ k: 'ev', i }); a.dire({ k: 'snap', i }); b.dire({ k: 'act', i }); for (const f of tics) f(); }
  for (let i = 0; i < 120; i++) { a.presse = b.presse = true; for (const f of tics) f(); }
  assert.deepEqual(recus.b.filter(m => m.k === 'ev').map(m => m.i), Array.from({ length: 60 }, (_, i) => i));
  assert.deepEqual(recus.a.map(m => m.i), Array.from({ length: 60 }, (_, i) => i));
  const snaps = recus.b.filter(m => m.k === 'snap').map(m => m.i); assert.equal(snaps.at(-1), 59); assert.ok(snaps.every((v, i) => !i || v > snaps[i - 1]));
  a.fermer(); b.fermer();
});

test('le tir porte sa propre visée, même si une visée plus récente arrive avant', async () => {
  const { Salle } = await import('../shared/salle.js'), j = () => ({ dire() {} }), a = j(), b = j(), salle = new Salle('bureau', 2, () => () => {});
  salle.entrer(a, 'spy'); salle.entrer(b); salle.sim.shoot = () => { salle.vise = { ...salle.sim.aim }; };
  salle.recevoir(b, { k: 'aim', a: 2, h: 9, yaw: 0, pitch: 0 }); salle.recevoir(b, { k: 'shoot', claim: 3, a: 1, h: 7, yaw: .5, pitch: -.2 });
  assert.deepEqual(salle.vise, { a: 1, h: 7, yaw: .5, pitch: -.2 });
});
