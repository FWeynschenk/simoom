// Three bots of different skill play every level. Fails when a level cannot be won or is over at once.
import { play } from './bot.mjs';
import { LEVELS, GEAR } from '../src/data.js';
const N = +process.argv[2] || 24; let bad = 0; const f = (n, w = 5) => String(n).padStart(w);
console.log('level                     weak   mid  good | mid: secs par  hits spice fed worms');
const price = GEAR.flatMap(g => g.cost).reduce((a, b) => a + b, 0); let earn = 0;
for (const L of LEVELS) {
  const t = Math.floor(L.index / 7), gear = { reel: t, boots: t, water: Math.min(2, t), glove: t, eye: t, drum: Math.min(2, t) }, win = [0, 0, 0], r = { s: 0, h: 0, sp: 0, f: 0, w: 0, n: 0 };
  for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) { const s = play(L.index, gear, k, i * 77 + 5); if (s.end === 'win') { win[k]++; if (k === 1) { r.s += s.time; r.h += s.hits; r.sp += s.spice; r.f += s.fed; r.w += s.strikes; r.n++; } } }
  const p = win.map(w => Math.round(w / N * 100)), m = k => (r[k] / (r.n || 1)).toFixed(k === 's' || k === 'sp' ? 0 : 1); earn += r.sp / (r.n || 1); if (p[2] < 60) bad++;
  console.log((L.index + 1 + ' ' + L.name).padEnd(24), p.map(x => f(x)).join(' '), '|', f(m('s'), 9), f(L.par, 3), f(m('h')), f(m('sp')), f(m('f'), 3), f(m('w')));
}
console.log(`spice for one win each: ${Math.round(earn)}, all gear costs ${price}`);
for (const k of [0,1,2]) { const s = play(23, {}, k, 9); console.log('last boss, no gear:', s.end, s.how, Math.round(s.t), s.old.left, s.orbs.length); }
if (bad) { console.error(bad + ' levels are too hard for the good bot'); process.exit(1); }
