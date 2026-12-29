// Camera, screens and everything between the simulation and the picture.
import { Gfx, T, U } from './gfx.js';
import { World, LOOK, land } from './world.js';
import { Orbs, Hands, Lines, Things, Worm, GLOW, KIND } from './models.js';
import { Fx } from './fx.js';
import { Sim, levelAt, marks, WR } from './sim.js';
import { LEVELS, REGIONS, GEAR, ITEMS, OPEN, SIZE } from './data.js';
import { save, keep, wipe, lvl, price, buy, open } from './save.js';
import { inp, setup, read, release, face } from './input.js';
import * as au from './audio.js';
import { svg } from './icons.js';
import { arch, clamp, lerp, smooth, TAU } from './util.js';
const { sfx } = au, $ = i => document.getElementById(i), V = (x, y, z) => new T.Vector3(x, y, z), dev = location.search.includes('dev');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const g = new Gfx($('view')), world = new World(g), fx = new Fx(g.scene), orbs = new Orbs(g.scene), hands = new Hands(g.cam), lines = new Lines(g.scene, hands), things = new Things(g.scene), worm = new Worm(g.scene);
world.onEnv = t => hands.env(t); hands.size(g.cam.aspect);
let sim, state = 'title', idx = 0, reg = 0, paused = false, clock = 0, trauma = 0, hold = 0, hurtA = 0, pit = { x: 0, z: 0, d: 0 }, show = null, ending = 0, tip = null, told = 0, lowW = 0, lean = 0, frameN = 0;

// ---- scenes
const REST = { name: '', R: 15, o: [['amber', 4, -0.04, -0.35], ['amber', 2, 0.45, 0.1], ['amber', 3, 0.35, -0.6]], rocks: [[-0.62, 0.05, 2], [0.62, -0.25, 1.9]], worm: 0, index: 50, par: 0 };
const MOODS = [['amber', 'amber', 'amber'], ['amber', 'glass', 'glass'], ['storm', 'amber', 'storm'], ['drift', 'amber', 'drift']];
function rest(r) { // the live picture behind the title and the map
  const l = { ...REST, region: r, wind: 0, o: REST.o.map((o, i) => [MOODS[r][i], ...o.slice(1)]), rocks: r === 1 ? [[-0.62, -0.2, 1.2, 8], [0.62, -0.35, 1.2, 9]] : REST.rocks }; sim = new Sim(l, {}, { seed: 4 }); sim.p.inv = 1e9; for (let i = 0; i < 170; i++) sim.step(1 / 60, { mx: 0, mz: 0, yaw: 0, pitch: 0 }); sim.ev.length = 0; world.build(sim, r); fx.clear(); worm.hide(); hands.o.visible = false; show = { t: 0, road: null, first: true }; pit.d = 0; U.uSee.value = 0; au.region(r); au.rumble(0);
}
function start(i) {
  idx = i; const L = { ...levelAt(i) }; if (i < 0) L.region = reg; L.wind = REGIONS[L.region].wind; sim = new Sim(L, save.gear, { assist: save.assist && inp.touch, sight: i < 0 || i >= OPEN.sight, thumper: i < 0 || i >= OPEN.thumper });
  world.build(sim, L.region); fx.clear(); worm.hide(); hands.o.visible = true; face(0, 0.06); release(); state = 'play'; paused = false; show = null; ending = 0; hurtA = 0; trauma = 0; pit.d = 0; U.uRidgeA.value = 0; lowW = 0; told = 0; inp.walked = inp.turned = 0; inp.on = true;
  $('map').hidden = $('panel').hidden = $('veil').hidden = true; $('hud').hidden = false; $('hint').hidden = true; $('say').textContent = ''; document.body.classList.toggle('flip', save.flip); $('bSight').hidden = !sim.canSee; $('bDrum').hidden = !L.worm || !(i < 0 || i >= OPEN.thumper); $('worm').classList.toggle('no', !L.worm); $('boss').hidden = !L.boss; if (L.boss) $('boss').firstElementChild.textContent = L.boss; last = {}; hud(); say(L.name); tip = TIPS[i] ? { l: TIPS[i], n: 0, t: 1.9 } : null; au.region(L.region); sfx.go();
}
const cut = f => { $('black').classList.add('on'); setTimeout(() => { f(); requestAnimationFrame(() => requestAnimationFrame(() => $('black').classList.remove('on'))); }, 290); };

// ---- short lessons, one level at a time
const K = (a, b) => () => inp.touch ? a : b;
const TIPS = {
  0: [[K('Walk with your left thumb', 'Walk with W A S D'), () => inp.walked > 0.7], [K('Look around with your right thumb', 'Look around with the mouse'), () => inp.turned > 0.5], [K('Tap to shoot, or hold the hook button', 'Click to shoot'), () => told > 0], [() => 'The whole line pops bubbles, not just the tip', 4]],
  1: [[() => 'Rings on the sand show where a bubble lands. A closing ring means now.', 6]],
  2: [[() => 'Pick up the spice that falls. It fills the eye.', 6], [K('Eye full: press it to slow time and see their paths', 'Eye full: press E to slow time and see their paths'), () => sim.seeing > 0 || !sim.orbs.length, () => sim.sight >= 1]],
  3: [[() => 'Every bounce drums on the sand, and drums call the worm. Watch the ridge at the top.', 6], [() => 'Leave the red ring, or stand on rock', 4, () => sim.worm?.s === 'sign']],
  4: [[K('The thumper calls the worm to a place you choose. Plant it under the bubbles, then walk away.', 'Q plants a thumper. It calls the worm to that place. Plant it under the bubbles, then walk away.'), () => sim.drums.length || sim.thumpers < 1, () => sim.t > 4]],
  5: [[() => 'The mother takes four hits. One bite of the worm takes two.', 6]],
  6: [[() => 'Glass needs two hits. The first one cracks it.', 5]],
  12: [[() => 'Storm bubbles turn towards you when they land. Keep moving.', 5]],
  18: [[() => 'Drifters weigh nothing. They come in straight lines.', 5]],
  23: [[() => 'Shoot the glowing boils on its side when it arches over', 7]],
};
function teach(dt) { const h = $('hint'); if (!tip || sim.end) { h.hidden = true; return; } const s = tip.l[tip.n]; if (!s) { tip = null; return; } if (tip.t > 0 && !tip.up) { tip.t -= dt; return; } if (!tip.up) { if (s[2] && !s[2]()) return; tip.up = true; tip.t = 0; h.textContent = s[0](); h.hidden = false; } tip.t += dt; if (typeof s[1] === 'number' ? tip.t > s[1] : tip.t > 0.8 && s[1]()) { tip.up = false; tip.n++; tip.t = 0.35; h.hidden = true; } }

// ---- words and numbers on the screen
function say(t, red) { const b = document.createElement('b'); b.textContent = t; if (red) b.className = 'red'; $('say').replaceChildren(b); }
let last = {}; const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
const eyes = Array.from({ length: 5 }, () => $('eyes').appendChild(document.createElement('i')));
function hud() {
  const p = sim.p, busy = sim.arm === 'needle' ? sim.cd > 0.1 : sim.lines.filter(l => !l.stuck).length >= (sim.arm === 'twin' ? 2 : 1);
  set('water', p.water * 10 + sim.max, () => $('water').innerHTML = Array.from({ length: sim.max }, (_, i) => svg('water', i < p.water ? '' : 'no')).join(''));
  set('spice', sim.spice, v => $('gain').lastElementChild.textContent = v); set('busy', busy, v => { $('aim').classList.toggle('wait', v); $('bFire').classList.toggle('wait', v); });
  set('worn', (sim.shield ? 'S' : '') + sim.arm + (sim.arm === 'needle' ? sim.ammo : ''), () => $('worn').innerHTML = (sim.shield ? `<span>${svg('shield')}</span>` : '') + (sim.arm ? `<span>${svg(sim.arm)}${sim.arm === 'needle' ? sim.ammo : ''}</span>` : ''));
  const see = sim.seeing > 0 ? sim.seeing / sim.sightLen : sim.sight; set('see', Math.round(see * 50), v => $('bSight').style.setProperty('--p', v / 50)); set('seeOn', sim.sight >= 1, v => $('bSight').classList.toggle('on', v)); set('drum', sim.thumpers, v => { $('bDrum').lastElementChild.textContent = v; $('bDrum').classList.toggle('no', !v); });
  const w = sim.worm, n = w ? 1 : sim.noise; set('noise', Math.round(n * 120), v => $('hump').style.left = v / 1.2 + '%'); set('hot', w ? 2 : n > 0.75 ? 1 : 0, v => { $('worm').classList.toggle('hot', v > 0); $('worm').classList.toggle('now', v > 1); });
  if (sim.level.boss) set('boss', sim.full, v => $('boss').lastElementChild.firstElementChild.style.transform = `scaleX(${v})`);
  // who is coming from outside the view
  const half = Math.atan(Math.tan(g.cam.fov / 114.6) * g.cam.aspect) * 0.86, l = []; if (!sim.end) for (const o of sim.orbs) { const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) - o.r, q = sim.landing(o); let k = clamp(1.25 - d / 6.5); if (q) k = Math.max(k * 0.8, clamp(1.7 - Math.hypot(q.x - p.x, q.z - p.z) / (o.r + 1.4)) * clamp(1.6 - q.t * 0.7)); let a = Math.atan2(-dx, -dz) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (k > 0.12 && Math.abs(a) > half) l.push([k, a, o.k]); }
  l.sort((a, b) => b[0] - a[0]); eyes.forEach((e, i) => { const q = l[i]; if (!q) { if (e.on) { e.style.opacity = 0; e.on = false; } return; } e.on = true; e.style.opacity = Math.min(1, q[0] * 1.3); e.style.transform = `rotate(${-q[1]}rad) scale(${0.7 + q[0] * 0.5})`; e.style.setProperty('--c', q[0] > 0.72 ? '#ff4a2e' : '#f8ead3'); });
}

// ---- what happens in the simulation becomes light, dust and noise
const buzz = n => { try { navigator.vibrate?.(n); } catch { } }, shake = v => { if (save.shake && !calm) trauma = Math.min(1, trauma + v); }, dist = e => Math.hypot(e.x - sim.p.x, e.z - sim.p.z);
const SPICE = V(0.95, 0.36, 0.1);
const on = {
  bounce(e) { const D = world.dust, near = 1 / (1 + dist(e) * 0.12); sfx.bounce(e.x, e.z, e.n, e.rock); g.stamp(0, e.x, e.z, e.r * 1.15 + 0.35, Math.random() * 6, 0.22 + e.n * 0.12); fx.puff(e.x, e.y + 0.05, e.z, e.rock ? 3 : 5 + e.n * 3, D, { r: e.r * 0.8, out: 2 + e.n * 0.9, up: 0.35 + e.n * 0.16, s0: 0.12 + e.n * 0.05, s1: 0.45 + e.n * 0.2, life: 0.7 + e.n * 0.1 }); if (state === 'play') shake(near * e.n * e.n * 0.012); },
  fence(e) { world.touch(e.x, e.y, e.z); if (state === 'play') sfx.fence(e.x, e.z); }, knock(e) { fx.puff(e.x, e.y, e.z, 8, world.dust, { r: 0.4, out: 1.4, up: 1, s1: 0.9 }); sfx.bounce(e.x, e.z, e.n, true); },
  mound(e) { sfx.mound(e.x, e.z); }, erupt(e) { sfx.erupt(e.x, e.z, e.n); g.stamp(0, e.x, e.z, e.r * 1.7 + 0.6, 1, 0.9); g.stamp(2, e.x, e.z, e.r * 2.6 + 0.8, 1, 0, 0.55); fx.puff(e.x, e.y + 0.1, e.z, 14 + e.n * 7, world.dust, { r: e.r * 0.6, out: 2 + e.n, up: 3 + e.n * 1.6, s0: 0.3, s1: 1.2 + e.n * 0.4, life: 1.5, grav: -5, drag: 1.4 }); fx.spark(e.x, 0.5, e.z, 26, GLOW[e.k], { v: 6 + e.n, s: 0.07 }); shake(0.12 + e.n * 0.05); },
  shoot() { told++; sfx.shoot(); hands.kick = 1; buzz(9); }, needle() { sfx.needle(); hands.kick = 0.55; }, reel() { sfx.reel(); inp.tapT = 0; },
  stick(e) { if (e.air) return; sfx.stick(e.x, e.z, e.rock); if (e.rock) fx.spark(e.x, e.y, e.z, 12, [1, 0.75, 0.4], { v: 4, s: 0.035 }); fx.puff(e.x, e.y, e.z, 7, world.dust, { r: 0.1, out: 0.8, up: 1.4, s0: 0.12, s1: 0.6 }); if (!e.rock) g.stamp(0, e.x, e.z, 0.4, 0, 0.5); },
  pop(e) { const c = GLOW[e.k], C = V(...c).multiplyScalar(0.75); sfx.pop(e.x, e.z, e.n); fx.flash(e.x, e.y, e.z, e.r * 3.4, c, 0.2); fx.spark(e.x, e.y, e.z, 16 + e.n * 13, c, { v: 3.5 + e.n * 1.7, s: 0.055 + e.n * 0.008, r: e.r * 0.8, life: 0.8 }); fx.puff(e.x, e.y, e.z, 5 + e.n * 2, C.lerp(SPICE, 0.35), { r: e.r * 0.5, out: 1.2 + e.n * 0.5, up: 0.3, s0: e.r * 0.3, s1: e.r * 0.85, life: 0.55, grav: -3 }); for (let i = 0; i < 10 + e.n * 6; i++) { const a = Math.random() * TAU, u = Math.random() * 2 - 1, w = Math.sqrt(1 - u * u), x = Math.cos(a) * w, z = Math.sin(a) * w; fx.add(e.x + x * e.r, e.y + u * e.r, e.z + z * e.r, x * 2.4, u * 2 + 1, z * 2.4, 0.5 + Math.random() * 0.4, e.r * 0.13, 0.03, -9, 0.6, C.x, C.y, C.z); }; g.stamp(2, e.x, e.z, e.r * 1.9 + 0.5, Math.random() * 6, 0, 0.3); shake(0.06 + e.n * 0.05); hold = 0.028 + e.n * 0.012; hitmark(); buzz(14 + e.n * 5); },
  crack(e) { sfx.crack(e.x, e.z); fx.flash(e.x, e.y, e.z, e.r * 2.6, [1, 0.9, 0.7], 0.14); fx.spark(e.x, e.y, e.z, 26, e.k === 'glass' ? [0.7, 1, 0.75] : GLOW[e.k], { v: 6, s: 0.06, r: e.r }); hold = 0.05; shake(0.12); hitmark(); buzz(18); }, boil(e) { on.pop(e); shake(0.2); say(sim.old.left ? sim.old.left + ' left' : 'It sinks'); }, oldDead() { shake(1); sfx.breach(0, 0); },
  shieldOff() { sfx.shieldOff(); shake(0.4); buzz(40); say('Shield gone'); }, hurt(e) { sfx.hurt(); hurtA = 1; shake(0.75); buzz([50, 40, 70]); }, dead() { sfx.dead(); inp.on = false; }, thud(e) { sfx.thud(); shake(0.45); fx.puff(e.x, e.y, e.z, 16, world.dust, { r: 0.5, out: 3, up: 1.2 }); },
  sign() { sfx.sign(); say('Wormsign', true); buzz([30, 50, 30]); }, breach(e) { sfx.breach(e.x, e.z); shake(1); buzz(160); g.stamp(0, e.x, e.z, WR * 1.5, 1, 1.6); fx.puff(e.x, 0.1, e.z, 70, world.dust, { r: WR * 1.05, out: 8, up: 11, s0: 0.5, s1: 2.2, life: 1.7, grav: -9, drag: 0.8 }); fx.puff(e.x, 0.3, e.z, 34, world.dust, { r: WR, out: 13, up: 2, s0: 0.8, s1: 3.6, life: 1.7 }); }, arch(e) { sfx.arch(e.x, e.z); shake(0.6); },
  gulp(e) { sfx.gulp(); fx.spark(e.x, e.y, e.z, 40, GLOW[e.k], { v: 8, s: 0.08 }); say('Swallowed whole'); hitmark(); },
  sight() { sfx.sight(); buzz(25); }, sightOff() { sfx.sightOff(); }, ready() { sfx.ready(); }, mote() { sfx.mote(); }, item(e) { sfx.item(); say(ITEMS[e.k]); buzz(12); },
  step(e) { if (state !== 'play') return; sfx.step(e.rock); if (!e.rock) { const s = e.side ? 0.17 : -0.17, y = sim.p.yaw; g.stamp(1, e.x + Math.cos(y) * s, e.z - Math.sin(y) * s, 0.2, y, 0.5); fx.puff(e.x, e.y + 0.03, e.z, 2, world.dust, { r: 0.1, out: 0.5, up: 0.4, s0: 0.08, s1: 0.35, life: 0.6 }); } },
  drum() { sfx.drum(); }, beat(e) { sfx.beat(e.x, e.z); g.stamp(0, e.x, e.z, 0.7, 0, 0.12); fx.puff(e.x, e.y, e.z, 6, world.dust, { r: 0.4, out: 2.4, up: 0.4, s0: 0.12, s1: 0.5, life: 0.7 }); shake(0.03); },
  wave(e) { say('Wave ' + e.n); }, win() { sfx.win(); inp.on = false; buzz([20, 60, 20, 60, 50]); say('Quiet again'); },
};
let hm = 0; const hitmark = () => { hm = 0.16; $('aim').classList.add('hit'); };

// ---- the worm in the ground and above it
function ground(dt, t) {
  let r = 0, ridge = 0; const w = sim.worm, o = sim.old;
  if (w?.s === 'sign') { const u = w.t / w.len, k = Math.min(1, u * 1.12), hx = lerp(w.fx, w.x, k), hz = lerp(w.fz, w.z, k), d = Math.hypot(w.fx - w.x, w.fz - w.z), tx = (w.fx - w.x) / d, tz = (w.fz - w.z) / d; U.uRidge.value.set(hx, hz, hx + tx * 17, hz + tz * 17); ridge = 1.9 * smooth(0, 0.12, u) * (1 - smooth(0.8, 0.98, u) * 0.8); r = 0.25 + u * 0.75; pit.x = w.x; pit.z = w.z; pit.d = smooth(0.7, 1, u) * 0.85; if (frameN % 2 === 0) { const y = land(hx, hz, sim.R, world.kind); fx.puff(hx, y + ridge * 0.7, hz, 3, world.dust, { r: 1.8, out: 2.6, up: 2.4, s0: 0.5, s1: 2.3, life: 1.5 }); } fx.ring(w.x, w.z, WR, sim.at(w.x, w.z), u, 4, smooth(0, 0.12, u)); if (frameN % 3 === 0 && u > 0.55) fx.puff(w.x, 0.05, w.z, 3, world.dust, { r: WR * 0.8, out: -1.2, up: 1.2, s0: 0.2, s1: 1.1, life: 0.9 }); shake(u * dt * 1.1); }
  else if (w?.s === 'up') { const s = w.t * w.sp; worm.draw(w.road, s, t); pit.x = w.x; pit.z = w.z; pit.d = lerp(pit.d, s < w.road.L + 20 ? 2.6 : 0, Math.min(1, dt * 9)); r = 1 - w.t / w.len * 0.7; crumbs(w.road, s, 1); if (!w.down && s > w.road.L * 0.86) { w.down = true; splash(w.road, 1); } }
  else { pit.d *= Math.exp(-dt * 2.4); if (o?.road) { worm.draw(o.road, o.s, t); r = 0.8; crumbs(o.road, o.s, 1); if (o.s < 24 && !o.up) { o.up = true; splash(o.road, 1, 1); } if (o.s > o.road.L * 0.84 && o.up) { o.up = false; splash(o.road, 1); } shake(dt * 0.6); } else if (!show?.road) { worm.hide(); if (o) o.up = false; } }
  if (show) { show.t -= dt; if (!show.road && show.t < 0) { const f = show.n = (show.n || 0) + 1, s = f % 2 ? 1 : -1; show.road = arch(-58 * s, -88, 40 * s, -112, 38, 34, 1); show.s = show.first ? 62 : 18; show.a = show.first; show.first = show.b = false; if (state !== 'title') sfx.arch(-30 * s, -50); } if (show.road) { show.s += dt * 21; worm.draw(show.road, show.s, t, 2.5); crumbs(show.road, show.s, 2.4); if (!show.a && show.s > 34) { show.a = true; splash(show.road, 3, 1); } if (!show.b && show.s > show.road.L * 0.8) { show.b = true; splash(show.road, 3); } if (show.s > show.road.L + 90) { show.road = null; show.t = 3; worm.hide(); } } }
  U.uRidgeA.value = ridge; U.uPit.value.set(pit.x, pit.z, WR, pit.d);
  // sand that swells before a bubble comes out: borrows the pit, upside down
  if (pit.d < 0.05 && ridge === 0 && sim.mounds.length) { const m = sim.mounds.reduce((a, b) => b.t > a.t && b.t > 0 ? b : a); if (m.t > 0) { const u = m.t / m.len; U.uPit.value.set(m.x, m.z, SIZE[m.n].r * 1.3 + 0.5, -(0.2 + SIZE[m.n].r * 0.55) * u * u); if (frameN % 2 === 0) { fx.puff(m.x, 0.1, m.z, 2, world.dust, { r: SIZE[m.n].r * (1.2 - u * 0.6), out: 0.8, up: 1 + u * 2.4, s0: 0.15, s1: 0.8, life: 0.8 }); fx.spark(m.x, 0.3, m.z, 1, GLOW[m.k], { v: 2 + u * 4, s: 0.05, r: 0.4 }); } } }
  for (const m of sim.mounds) if (m.t > 0) fx.ring(m.x, m.z, SIZE[m.n].r + 0.4, sim.at(m.x, m.z), m.t / m.len, KIND[m.k], 0.9);
  au.rumble(state === 'play' && !paused ? r : show?.road && state === 'map' ? 0.12 : 0);
}
const P3 = [0, 0, 0]; function crumbs(road, s, k) { if (frameN % 2) return; for (let i = 0; i < 2; i++) { road.at(s - Math.random() * 32 * k, P3); if (P3[1] > 0) fx.puff(P3[0], P3[1] - 2 * k, P3[2], 1, world.dust, { r: 3 * k, out: 0.6 * k, up: 0, s0: 0.35 * k, s1: 1.3 * k, life: 1.5, grav: -5 }); } }
function splash(road, k, first) { road.at(first ? road.L * 0.12 : road.L * 0.9, P3); const [x, , z] = P3, y = land(x, z, sim.R, world.kind); fx.puff(x, y, z, 60, world.dust, { r: 4 * k, out: 6 * k, up: 7 * k, s0: 0.7 * k, s1: 2.6 * k, life: 1.6 + k * 0.5, grav: -5 * k, drag: 1.2 }); if (state === 'play') { shake(0.6); sfx.arch(x, z); } }

// ---- one picture
function camera(dt, t) {
  const c = g.cam, p = sim.p; trauma = Math.max(0, trauma - dt * 1.5); const s = trauma * trauma, n = k => Math.sin(t * 31 * k + k * 9) * 0.6 + Math.sin(t * 47 * k) * 0.4;
  if (state === 'play') { const w = Math.min(1, Math.hypot(p.vx, p.vz) / 5), b = p.bob * 1.75, sink = U.uPit.value.w > 0 ? U.uPit.value.w * Math.exp(-(((p.x - pit.x) ** 2 + (p.z - pit.z) ** 2) / WR / WR) * 2.2) : 0, sx = Math.cos(p.yaw) * p.vx - Math.sin(p.yaw) * p.vz; lean += (-sx * 0.0042 - lean) * Math.min(1, dt * 8); if (sim.end === 'dead') lowW = Math.min(1, lowW + dt * 1.3); c.position.set(p.x + n(1.1) * s * 0.14, p.y + 1.65 - Math.abs(Math.cos(b)) * w * 0.05 - Math.min(1, sink) - lowW * lowW * 1.25 + n(1.3) * s * 0.14, p.z); c.rotation.set(p.pitch + n(0.9) * s * 0.035, p.yaw + n(1.2) * s * 0.035, lean + n(0.7) * s * 0.05 + lowW * 0.5); }
  else { const k = t * 0.09, a = c.aspect < 1; c.position.set(Math.sin(k) * 2.6, 2.1 + Math.sin(k * 1.7) * 0.25, sim.R * 0.86); c.rotation.set(a ? 0.1 : 0.12, Math.sin(k * 1.3) * 0.09, 0); if (state === 'map') c.rotation.x = a ? -0.12 : -0.04; }
  const f = g.fov * (1 + smooth(0, 1, U.uSee.value) * 0.09); if (Math.abs(f - c.fov) > 0.05) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld();
}
function draw(dt, t, i) {
  const c = g.cam, slow = state === 'play' ? sim.slow : 1; camera(dt, t); au.hear(c.position.x, c.position.z, c.rotation.y); if (world.update(dt * slow, t, c) && state === 'play') sfx.bolt(); ground(dt * slow, t);
  const l = sim.old ? [...sim.orbs, ...sim.old.boils.filter(b => b.on && b.y > -3).map(b => ({ ...b, k: 'amber', land: 9, age: 1, seed: b.s, vy: 0, r: b.r * (1 + 0.07 * Math.sin(t * 6 + b.s)) }))] : sim.orbs; orbs.draw(l, c.position);
  for (const o of sim.orbs) { const q = sim.landing(o); if (q) { const k = clamp(1 - q.t / 1.5); fx.ring(q.x, q.z, o.r + 0.12, sim.at(q.x, q.z), k, KIND[o.k], (state === 'play' ? 0.4 : 0.15) + k * 0.6); } else { const h = clamp(1 - (o.y - o.r) / 4); fx.ring(o.x, o.z, o.r + 0.12, sim.at(o.x, o.z), h * 0.6, 3, 0.3 + h * 0.5); } if (U.uSee.value > 0.02 && state === 'play') { const q = sim.path(o); for (let j = 0; j < q.length; j += 3) fx.dot(q[j], q[j + 1], q[j + 2], 0.07 + o.r * 0.06, 1 - j / q.length * 0.8, j / 3); } }
  if (Math.random() < dt * 14 * (0.4 + world.L.blow * 1.6)) { const a = Math.random() * TAU, d = 3 + Math.random() * 12; fx.add(c.position.x + Math.cos(a) * d - 3, 0.2 + Math.random() * 2, c.position.z + Math.sin(a) * d, 2.4 + world.L.blow * 7, 0.2, 1 + world.L.blow * 2.5, 2.4, 0.4, 1.8, 0, 0, world.dust.x * 0.9, world.dust.y * 0.9, world.dust.z * 0.9); }
  things.draw(sim, t); if (state === 'play') hands.draw(sim, dt, t, i?.dx || 0, i?.dy || 0); lines.draw(sim, c); fx.flush(dt * slow);
  const u = g.fin.uniforms; U.uSee.value += ((state === 'play' && sim.seeing > 0 ? 1 : 0) - U.uSee.value) * Math.min(1, dt * 7); hurtA *= Math.exp(-dt * 2.6); u.uHurt.value = hurtA; u.uLow.value = state === 'play' && sim.p.water === 1 ? 0.45 + 0.25 * Math.sin(t * 4) : 0; u.uDim.value = 1 - lowW * 0.55; if (hm > 0 && (hm -= dt) <= 0) $('aim').classList.remove('hit');
  frameN++; g.render(dt);
}
let was = 0, halted = false; function frame(now) {
  if (halted) return; requestAnimationFrame(frame); const real = Math.min(0.1, (now - was) / 1000 || 0.016), dt = Math.min(0.05, real); was = now; if (document.hidden) return; if (state === 'play' && !paused) g.watch(real); tick(dt);
}
function tick(dt) {
  if (paused) { g.render(0); return; } clock += dt; let i = null;
  if (state === 'play') { i = read(dt); if (sim.end) { i.fire = false; } let d = dt; if (hold > 0) { hold -= dt; d = dt * 0.12; } const n = Math.max(1, Math.ceil(d / 0.0168)); for (let k = 0; k < n; k++) { sim.step(d / n, { ...i, sight: i.sight && !k, thump: i.thump && !k }); } }
  else { const n = Math.max(1, Math.ceil(dt / 0.0168)); for (let k = 0; k < n; k++) sim.step(dt / n, { mx: 0, mz: 0, yaw: 0, pitch: 0 }); }
  for (const e of sim.ev) if (state === 'play' || e.t === 'bounce' || e.t === 'fence') { if (state !== 'play' && e.t === 'bounce') { const v = au.sfx.bounce; au.sfx.bounce = () => { }; on.bounce(e); au.sfx.bounce = v; } else on[e.t]?.(e); } sim.ev.length = 0;
  draw(dt, clock, i); if (state === 'play') { hud(); teach(dt); au.mood(sim.worm ? 1 : sim.noise, 1); if (sim.end && !ending && sim.endT > (sim.end === 'win' ? 2 : 2.3)) { ending = 1; result(); } } else au.mood(0, 0);
}

// ---- screens
const panel = h => { $('panel').innerHTML = h; $('panel').hidden = $('veil').hidden = false; $('panel').scrollTop = 0; }, close = () => { $('panel').hidden = $('veil').hidden = true; };
const opened = () => Math.min(LEVELS.length - 1, open()), DUNE = [[7, 78], [23, 62], [40, 44], [57, 28], [74, 46], [91, 72]];
let pick = 0; const need = i => i > open();
function map(i = opened()) {
  pick = i; const r = LEVELS[i].region; if (state !== 'map' && state !== 'title' || r !== reg || !sim || sim.level.index !== 50) { reg = r; rest(r); } state = 'map'; inp.on = false; lowW = 0; hurtA = 0; document.exitPointerLock?.(); $('title').classList.add('off'); $('hud').hidden = true; $('hint').hidden = true; $('say').textContent = ''; close(); $('map').hidden = false; paint();
}
function paint() {
  $('purse').textContent = save.spice; $('where').textContent = REGIONS[reg].name; $('bPrev').disabled = reg === 0; $('bNext').disabled = reg === REGIONS.length - 1;
  $('dune').innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="M0 86C14 74 24 60 34 50S50 27 57 28c6 1 12 12 18 20s14 24 25 30"/></svg>` + DUNE.map(([x, y], j) => { const i = reg * 6 + j, d = save.done[i], shut = need(i); return `<button class="dot${d ? ' done' : ''}${shut ? ' shut' : ''}${i === pick ? ' on' : ''}${j === 5 ? ' big' : ''}" data-i="${i}" style="left:${x}%;top:${y}%" aria-label="Level ${j + 1}, ${LEVELS[i].name}${shut ? ', locked' : ''}">${shut ? svg('lock') : j + 1}${d ? `<span class="tri">${d.map(k => `<i class="${k ? 'y' : ''}"></i>`).join('')}</span>` : ''}</button>`; }).join('');
  const L = LEVELS[pick], d = save.done[pick] || [], shut = need(pick); $('card').innerHTML = `<h3>${L.name}</h3>` + (shut ? `<div class="goals"><span>Win the level before it first</span></div>` : `<div class="goals">${['Clear the sand', 'No hit', `Under ${L.par} s`].map((t, k) => `<span class="${d[k] ? 'y' : ''}"><i></i>${t}</span>`).join('')}</div>`);
  $('bGo').disabled = shut; $('bGear').innerHTML = svg('hook') + 'Gear'; $('bGear').classList.toggle('can', GEAR.some(q => price(q.id) != null && price(q.id) <= save.spice)); const dk = open() < 6; $('bDeep').innerHTML = svg(dk ? 'lock' : 'spice') + (dk ? 'Deep sand' : 'Deep sand'); $('bDeep').disabled = dk; $('bDeep').setAttribute('aria-label', dk ? 'Deep sand, endless. Opens after the first region' : 'Deep sand, endless');
}
function result() {
  const won = sim.end === 'win', L = sim.level; let got = sim.spice, extra = 0, news = ''; document.exitPointerLock?.(); $('hint').hidden = true;
  if (L.endless) { const w = sim.wave + 1, rec = w > save.best; if (rec) save.best = w; save.spice += got; keep(); panel(`<div class="res"><h2>Wave ${w}</h2><p>${rec ? 'Your best so far' : 'Your best is wave ' + save.best}</p><div class="got"><i class="mote"></i>${got}</div><div class="row"><button class="alt" data-a="map">Map</button><button class="go" data-a="again">Again</button></div></div>`); return; }
  if (!won) { save.spice += got; keep(); panel(`<div class="res"><h2>${sim.how === 'worm' ? 'The worm has you' : 'Out of water'}</h2><p>${sim.how === 'worm' ? 'Rock is silent. Stand on it when the sand moves.' : sim.sight >= 1 && sim.canSee ? 'Your eye was full. Use it when it gets crowded.' : 'Watch the rings and keep walking.'}</p><div class="got"><i class="mote"></i>${got}<small>kept</small></div><div class="row"><button class="alt" data-a="map">Map</button><button class="alt" data-a="gear">Gear</button><button class="go" data-a="again">Again</button></div></div>`); return; }
  const m = marks(sim), old = save.done[idx] || [false, false, false]; m.forEach((k, i) => { if (k && !old[i]) extra += 10; }); const first = !save.done[idx]; save.done[idx] = m.map((k, i) => k || old[i]); save.spice += got + extra; keep();
  if (first && idx === OPEN.sight - 1) news = `<div class="new">${svg('sight')}<div><b>The Sight</b><br>From now on spice fills your eye. Use it to slow the world.</div></div>`; if (first && idx === OPEN.thumper - 1) news = `<div class="new">${svg('thumper')}<div><b>A thumper</b><br>From now on you choose where the worm strikes.</div></div>`; if (first && idx === 5) news = `<div class="new">${svg('spice')}<div><b>Deep sand is open</b><br>Endless waves. Find it on the map.</div></div>`;
  const end = idx === LEVELS.length - 1; panel(`<div class="res"><h2>${end ? 'The sand is yours' : 'The sand is quiet'}</h2><div class="three">${['Cleared', 'No hit', Math.round(sim.time) + ' of ' + L.par + ' s'].map((t, i) => `<div class="${m[i] ? 'y' : ''}"><i></i>${t}</div>`).join('')}</div><div class="got"><i class="mote"></i>${got}${extra ? `<small>and ${extra} for new marks</small>` : ''}</div>${news}<div class="row"><button class="alt" data-a="map">Map</button><button class="alt" data-a="gear">Gear</button><button class="go" data-a="${end ? 'map' : 'next'}">${end ? 'Done' : 'Next'}</button></div></div>`); m.forEach((k, i) => k && setTimeout(() => sfx.mark(i), i * 250));
}
let back = null; function gear(b) { if (b) back = b; panel(`<div class="top"><h2>Gear</h2><div class="purse"><i class="mote"></i>${save.spice}</div></div>${GEAR.map(q => { const p = price(q.id), n = lvl(q.id); return `<div class="gear">${svg(q.id)}<div><h3>${q.name}<span class="pips">${q.cost.map((_, i) => `<i class="${i < n ? 'y' : ''}"></i>`).join('')}</span></h3><small>${q.text}</small></div>${p == null ? '<span class="buy max">Full</span>' : `<button class="buy" data-b="${q.id}" ${p > save.spice ? 'disabled' : ''} aria-label="Buy ${q.name} for ${p} spice"><i class="mote"></i>${p}</button>`}</div>`; }).join('')}<div class="row stick"><button class="go" data-a="back">Done</button></div>`); }
const SW = [['sound', 'Sound', ''], ['music', 'Music', ''], ['assist', 'Aim help', 'Bends a shot a little. Touch only'], ['flip', 'Left-handed', 'Swaps the two sides'], ['shake', 'Screen shake', '']];
function settings(play) { const y = $('panel').scrollTop; panel(`<h2>${play ? 'Paused' : 'Settings'}</h2>${play ? '<div class="row" style="margin:12px 0 20px"><button class="alt" data-a="map">Map</button><button class="alt" data-a="again">Restart</button><button class="go" data-a="resume">Continue</button></div>' : ''}<label class="set">Look speed<input id="look" type="range" min="0.4" max="2.2" step="0.1" value="${save.look}"></label>${SW.map(([k, n, s]) => `<button class="set" role="switch" aria-checked="${save[k]}" data-s="${k}"><span>${n}${s ? `<small>${s}</small>` : ''}</span><i class="sw"></i></button>`).join('')}${document.fullscreenEnabled ? '<button class="set" data-a="full"><span>Full screen</span></button>' : ''}${play ? '' : `<button class="set" data-a="wipe"><span>Erase progress</span></button><div class="row"><button class="go" data-a="back">Done</button></div>`}`); $('panel').scrollTop = y; }
function halt() { if (state !== 'play' || paused || sim.end) return; paused = true; inp.on = false; release(); document.exitPointerLock?.(); au.rumble(0); au.mood(0, 0); settings(true); }
const go = i => cut(() => start(i));
const act = {
  map: () => cut(() => { paused = false; map(idx < 0 ? opened() : idx); }), again: () => go(idx), next: () => go(idx + 1), gear: () => gear($('panel').innerHTML), resume() { close(); paused = false; inp.on = true; release(); }, full() { try { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch?.(() => { }); } catch { } },
  back() { if (back) { panel(back); back = null; } else { close(); if (state === 'map') paint(); } }, wipe() { panel(`<h2>Erase everything?</h2><p>Levels, spice and gear are gone for good.</p><div class="row"><button class="alt" data-a="wiped">Erase</button><button class="go" data-a="back">Keep it</button></div>`); }, wiped() { wipe(); cut(() => map(0)); },
};
$('panel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; if (d.b) { if (buy(d.b)) { sfx.buy(); buzz(15); } const y = $('panel').scrollTop; gear(); $('panel').scrollTop = y; return; } sfx.tap(); if (d.s) { save[d.s] = !save[d.s]; keep(); b.setAttribute('aria-checked', save[d.s]); if (d.s === 'sound') au.sound(save.sound); if (d.s === 'music') au.music(save.music); if (d.s === 'flip') document.body.classList.toggle('flip', save.flip); return; } act[d.a]?.(); });
$('panel').addEventListener('input', e => { if (e.target.id === 'look') { save.look = +e.target.value; keep(); } });
$('dune').addEventListener('click', e => { const b = e.target.closest('.dot'); if (!b) return; const i = +b.dataset.i; if (need(i)) sfx.no(); else sfx.tap(); if (i === pick && !need(i)) return go(i); pick = i; paint(); });
const shift = d => { const r = clamp(reg + d, 0, REGIONS.length - 1); if (r === reg) return; sfx.tap(); cut(() => { reg = r; rest(r); const o = open(); pick = Math.floor(o / 6) === r ? Math.min(o, LEVELS.length - 1) : r * 6; paint(); }); }; $('bPrev').onclick = () => shift(-1); $('bNext').onclick = () => shift(1);
$('bGo').onclick = () => { if (!need(pick)) go(pick); }; $('bGear').onclick = () => { back = null; sfx.tap(); gear(); }; $('bDeep').onclick = () => { sfx.tap(); go(-1); }; $('bSet').onclick = () => { sfx.tap(); settings(); }; $('bPause').onclick = halt; $('veil').onclick = () => { if (state === 'map') act.back(); };
for (const [i, k] of [['bPause', 'pause'], ['bSet', 'more'], ['bPrev', 'back'], ['bNext', 'next'], ['bFire', 'hook'], ['bSight', 'sight']]) $(i).innerHTML = svg(k); $('bDrum').innerHTML = svg('thumper') + '<b>1</b>';
$('bStart').onclick = () => { au.unlock(); sfx.go(); if (!save.done[0]) go(0), $('title').classList.add('off'); else map(); };
addEventListener('pointerdown', au.unlock); addEventListener('keydown', au.unlock); addEventListener('resize', () => { g.size(); hands.size(g.cam.aspect); }); document.addEventListener('visibilitychange', () => { au.pause(document.hidden); if (document.hidden) halt(); });
au.sound(save.sound); au.music(save.music); inp.pause = () => { if (paused) return; halt(); }; inp.wake = () => { if (tip?.up) tip.up = false; }; setup($('view'));

rest(Math.min(3, Math.floor(opened() / 6))); reg = world.kind; $('bStart').disabled = false; $('bStart').textContent = 'Play'; requestAnimationFrame(frame);
if (dev) window.S = { get sim() { return sim; }, g, U, start, map, rest, tick, inp, save, face, fx, world, LEVELS, worm, au, freeze() { g.fixed = true; }, set state(v) { halted = true; } };
