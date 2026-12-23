import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, layoutMap } from '../shared/maps.js';
import { KINDS, MONTRE, Nav, ROUND_TIME, Sim, ST, STEP, viser } from '../shared/sim.js';

for (const map of MAPS) {
  const l = layoutMap(map), nav = new Nav(l);
  test(`${map.id} : places et pièces libres, accessibles, objets sans chevauchement`, () => {
    const [ox, oz] = [l.rooms[0].x, l.rooms[0].z], pb = [];
    const voir = (n, x, z) => { if (nav.blocked[nav.at(x, z)]) pb.push(`${n} bloqué`); else if (!nav.path(ox, oz, x, z)) pb.push(`${n} inaccessible`); };
    for (const s of l.slots) voir(`${l.props[s.prop].type} (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`, s.x, s.z);
    for (const r of l.rooms) voir(r.nom, r.x, r.z);
    const S = l.props.filter(p => p.def.solid);
    for (const a of S) for (const b of [...S.filter(q => q.index > a.index).map(q => [q.type, q.box]), ...l.murs.filter(m => m.y0 === 0).map(m => ['mur', [m.x0, m.z0, m.x1, m.z1]])]) {
      const [n, B] = b, A = a.box;
      if (A[0] < B[2] - .01 && A[2] > B[0] + .01 && A[1] < B[3] - .01 && A[3] > B[1] + .01) pb.push(`${a.type} (${a.x}, ${a.z}) touche ${n}`);
    }
    for (const p of l.props.filter(q => q.def.tour)) for (let i = 0; i < 8; i++) {
      const a = (i + .5) * Math.PI / 4, s = Math.sin(a), k = Math.cos(a), d = Math.min((p.hw + .8) / Math.abs(s), (p.hd + .8) / Math.abs(k));
      if (nav.blocked[nav.at(p.x + s * d, p.z + k * d)]) { pb.push(`tour impossible : ${p.type} (${p.x}, ${p.z})`); break; }
    }
    assert.deepEqual(pb, []);
  });
  test(`${map.id} : chaque mission est faisable`, () => {
    for (const kind of Object.keys(KINDS)) for (let seed = 0; seed < 3; seed++) {
      const sim = new Sim({ map: map.id, seed, spyAI: true, kinds: [kind], level: 'difficile' });
      while (!sim.over) sim.step();
      assert.equal(sim.over.reason, 'extracted', `${kind}, graine ${seed}`);
    }
  });
}

const cadrer = (sim, c) => { for (let a = -3.1; a < 3.1; a += .2) { sim.setAim({ a, h: 7, yaw: 0, pitch: 0 }); if (sim.visible(c)) break; } sim.setAim({ ...sim.aim, ...viser(sim.oeil(), c.x, 1.2, c.z) }); };
test("abattre un bot fait perdre le sniper, abattre l'espion le fait gagner", () => {
  for (const good of [true, false]) {
    const sim = new Sim({ seed: 3 }), c = sim.chars[good ? sim.spy : (sim.spy + 1) % 16];
    cadrer(sim, c); sim.shoot(c.id);
    assert.equal(sim.over.winner, good ? 'sniper' : 'spy');
  }
});
test('un tir dans le vide ou à travers un mur ne touche personne', () => {
  const sim = new Sim({ seed: 3 }), c = sim.chars[sim.spy];
  sim.setAim({ a: 0, h: 5, yaw: 0, pitch: 1 }); sim.shoot(c.id); assert.equal(sim.over, null); assert.ok(sim.reload > 0);
  sim.reload = 0; c.x = -5.6; c.z = -3; sim.setAim({ a: Math.PI / 2, h: 2, yaw: 0, pitch: 0 }); sim.setAim({ ...sim.aim, ...viser(sim.oeil(), c.x, 1.2, c.z) });
  assert.equal(sim.visible(c), false); sim.shoot(c.id); assert.equal(sim.over, null);
});
test("le sniper ne reçoit ni l'identité ni les cibles de l'espion", () => {
  const sim = new Sim({ seed: 4 });
  for (let i = 0; i < 300; i++) sim.step();
  const s = sim.snapshot('sniper');
  assert.equal(s.spy, undefined); assert.equal(s.aim, undefined); assert.ok(s.sniper.missions.every(m => m.length === 2));
});
test('regarder sa montre ajoute du temps, avec un délai, et les bots ne le font jamais', () => {
  const sim = new Sim({ seed: 5 }), vus = new Set();
  sim.spyAction('watch');
  for (let i = 0; i < 900; i++) { sim.step(); sim.spyAction(i < 100 ? 'watch' : 'rien'); sim.chars.forEach(c => { if (sim.stateOf(c) === ST.watch) vus.add(c.id); }); }
  assert.deepEqual([...vus], [sim.spy]);
  assert.ok(Math.abs(sim.left - ROUND_TIME) < .1);
});
test('la montre donne 30 secondes et se recharge en 5 secondes après le geste', () => {
  const sim = new Sim({ seed: 5, espions: 2 });
  sim.spyAction('watch', 0);
  assert.equal(sim.snapshot('spy', 1).spy.montreActive, true);
  let bonus;
  for (let i = 0; i <= Math.ceil(MONTRE.duree / STEP) && !bonus; i++) {
    sim.step();
    bonus = sim.drain().find(e => e.type === 'montre');
  }
  assert.equal(bonus?.gain, 30);
  const recharge = sim.snapshot('spy', 1).spy;
  assert.equal(recharge.montreActive, false);
  assert.ok(recharge.montre <= 5 && recharge.montre > 5 - STEP);
  sim.spyAction('watch', 1);
  assert.equal(sim.snapshot('spy', 1).spy.montreActive, false);
  while (sim.t < sim.montreA) sim.step();
  sim.spyAction('watch', 1);
  assert.equal(sim.stateOf(sim.chars[sim.equipe[1].id]), ST.watch);
});
test('fixer un objet valide la mission après sept secondes', () => {
  const sim = new Sim({ seed: 5, kinds: ['longue'] }), [S] = sim.equipe, [m] = S.missions;
  const c = sim.chars[S.id], slot = sim.layout.slots.find(s => s.prop === m.prop);
  sim.take(c, slot);
  c.mode = 'act';
  for (let i = 1; i < 7 / STEP; i++) sim.suivreMissions(S, STEP);
  assert.equal(m.done, false);
  sim.suivreMissions(S, STEP);
  assert.equal(m.done, true);
});
test('le bavardage ressemble à un contact sans valider la mission', () => {
  const sim = new Sim({ seed: 5, bots: 1, kinds: ['contact'] }), [S] = sim.equipe, [contact] = S.missions;
  const c = sim.chars[S.id], invite = sim.chars[contact.cible];
  const { x, z } = sim.layout.rooms[0];
  Object.assign(c, { x, z });
  Object.assign(invite, { x: x + .7, z });
  assert.equal(sim.snapshot('spy').spy.bavardage, invite.id);
  sim.spyAction('bluff');
  const geste = sim.snapshot('sniper').chars[c.id].slice(3);
  assert.equal(geste[0], ST.geste);
  for (let i = 0; i < 100; i++) {
    sim.t += STEP;
    sim.driveHuman(c, S.input, STEP);
    sim.suivreMissions(S, STEP);
  }
  assert.equal(contact.p, 0);
  assert.equal(sim.reports.length, 0);
  sim.spyAction('bluff');
  assert.equal(c.mode, 'idle');
  sim.spyAction('special');
  assert.deepEqual(sim.snapshot('sniper').chars[c.id].slice(3), geste);
});
test('E ne déplace pas l\'espion et le fait pivoter par le plus court chemin', () => {
  const sim = new Sim({ seed: 6 }), c = sim.chars[sim.spy], s = sim.layout.slots.find(q => q.by < 0);
  c.x = s.x + .3; c.z = s.z; const but = Math.atan2(s.ax - c.x, s.az - c.z); c.yaw = but + 1;
  sim.spyAction('act'); const [x, z] = [c.x, c.z]; let total = 0, y = c.yaw;
  for (let i = 0; i < 60; i++) { sim.step(); total += Math.abs(Math.atan2(Math.sin(c.yaw - y), Math.cos(c.yaw - y))); y = c.yaw; }
  assert.deepEqual([c.x, c.z, c.mode], [x, z, 'act']); assert.ok(total < 1.05);
});

test('à trois : missions distinctes, il faut abattre les deux espions, le survivant peut gagner', () => {
  for (const suite of ['tuer', 'finir', 'bot']) {
    const sim = new Sim({ map: 'bureau', seed: 8, espions: 2 }), [A, B] = sim.equipe, tirer = id => { sim.reload = 0; cadrer(sim, sim.chars[id]); sim.shoot(id); };
    assert.notEqual(A.id, B.id); assert.equal(new Set([...A.missions, ...B.missions].map(m => m.kind)).size, 8);
    sim.setInput({ mx: 1, mz: 0 }, 1); const [ax, az, bx, bz] = [sim.chars[A.id].x, sim.chars[A.id].z, sim.chars[B.id].x, sim.chars[B.id].z];
    for (let i = 0; i < 40; i++) sim.step();
    sim.setInput({ mx: 0, mz: 0 }, 1);
    assert.deepEqual([sim.chars[A.id].x, sim.chars[A.id].z], [ax, az]); assert.ok(Math.hypot(sim.chars[B.id].x - bx, sim.chars[B.id].z - bz) > .05);
    assert.equal(sim.snapshot('spy', 1).spy.you, B.id); assert.equal(sim.snapshot('sniper').sniper.missions.length, 8);
    tirer(A.id); assert.equal(sim.over, null); sim.step(); assert.equal(sim.snapshot('sniper').sniper.missions.length, 4);
    sim.spyAction('watch', 0); assert.equal(sim.chars[A.id].watchT, 0);
    if (suite === 'tuer') { tirer(B.id); assert.equal(sim.over.winner, 'sniper'); }
    if (suite === 'bot') { tirer(sim.chars.find(c => !sim.estEspion(c.id)).id); assert.equal(sim.over.reason, 'bot_shot'); }
    if (suite === 'finir') { for (const m of B.missions) m.done = true; for (let i = 0; i < 320; i++) sim.step(); assert.equal(sim.over.reason, 'extracted'); }
  }
});
