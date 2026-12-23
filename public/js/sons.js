// Tous les sons sont synthétisés.
let ctx = null, out = null;
export function reveiller() {
  if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
}
function note(f, d, v, type = 'sine', at = 0, vers = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (vers) o.frequency.exponentialRampToValueAtTime(vers, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + .05);
}
function souffle(d, v, f) {
  const n = ctx.sampleRate * d, b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; q.type = 'lowpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(out); s.start();
}
const SONS = {
  shot() { souffle(.7, 1.1, 2600); note(130, .3, .8, 'triangle', 0, 38); },
  mission() { note(660, .12, .2, 'triangle'); note(990, .25, .2, 'triangle', .1); },
  report() { note(440, .09, .16, 'square'); note(440, .09, .16, 'square', .16); },
  extract() { for (let i = 0; i < 4; i++) note(880, .12, .14, 'square', i * .22); },
  coeur() { note(62, .16, .7, 'sine', 0, 42); note(56, .16, .5, 'sine', .17, 38); },
  clic() { note(1200, .03, .1, 'square'); },
  gagne() { for (const [i, f] of [392, 523, 659, 784].entries()) note(f, .5, .2, 'triangle', i * .11); },
  perdu() { for (const [i, f] of [392, 349, 294, 220].entries()) note(f, .6, .2, 'triangle', i * .17); },
};
export const son = n => { if (ctx) SONS[n]?.(); };
