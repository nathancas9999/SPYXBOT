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
  const a = await open(), b = await open(), tell = (ws, m) => ws.send(JSON.stringify(m));
  t.after(() => { a.close(); b.close(); });
  tell(b, { k: 'join', code: 'ZZZZ' }); await until(b, m => m.k === 'err');
  tell(a, { k: 'create', map: 'bureau', role: 'spy' });
  const { code } = await until(a, m => m.k === 'room');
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
