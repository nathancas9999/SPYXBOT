// Statistiques IA contre IA : node tools/balance.js <map> <niveau> [parties]
import { Sim } from '../shared/sim.js';
const [map = 'musee', level = 'normal', n = 40] = process.argv.slice(2);
const r = {}; let time = 0;
for (let seed = 0; seed < n; seed++) {
  const s = new Sim({ map, level, seed, spyAI: true, sniperAI: true });
  while (!s.over) s.step();
  r[s.over.reason] = (r[s.over.reason] || 0) + 1; time += s.t;
}
console.log(map, level, r, 'durée moyenne', Math.round(time / n) + 's');
