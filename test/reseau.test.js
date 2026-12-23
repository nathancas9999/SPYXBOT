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
  assert.deepEqual(await until(a, m => m.k === 'start'), { k: 'start', role: 'spy', map: 'bureau' });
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
