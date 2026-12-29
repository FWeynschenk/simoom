// The game without graphics. Everything that happens lands in ev, for picture and sound.
import { SIZE, G, LEVELS, endless } from './data.js';
import { TAU, clamp, lerp, rng, ground, arch, smooth } from './util.js';
export const WR = 4.4; // how wide the worm bites
const EYE = 1.65;
let ids = 0;

export class Sim {
  constructor(level, gear = {}, o = {}) {
    this.level = level; this.gear = gear; this.R = level.R; this.rnd = rng(o.seed ?? (Math.random() * 1e9)); this.assist = o.assist ?? true; this.wave = 0;
    this.rocks = level.rocks.map(([x, z, r, h]) => ({ x: x * level.R, z: z * level.R, r, h: h || 0.55, tall: !!h }));
    this.t = 0; this.ev = []; this.orbs = []; this.mounds = []; this.lines = []; this.shots = []; this.motes = []; this.items = []; this.drums = [];
    this.waves = level.endless ? [] : [...level.w || []]; this.wind = level.wind || 0; this.pace = 1 + (level.region || 0) * 0.09;
    this.max = 3 + (gear.water || 0);
    this.p = { x: 0, y: 0, z: level.R * 0.6, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, air: false, inv: 0, water: this.max, step: 0, rock: false, bob: 0 };
    this.p.y = ground(this.rocks, 0, this.p.z);
    this.shield = false; this.arm = null; this.ammo = 0; this.cd = 0.3; this.sight = 0; this.seeing = 0; this.sightLen = 5 + (gear.eye || 0) * 1.5; this.canSee = o.sight ?? true;
    this.thumpers = o.thumper === false ? 0 : 1 + (gear.drum || 0);
    this.spice = 0; this.hits = 0; this.pops = 0; this.fed = 0; this.dry = 0; this.end = null; this.endT = 0; this.slow = 1;
    this.noise = 0; this.strikes = 0; this.worm = null; this.old = level.old ? { left: level.old, all: level.old, boils: [], next: 2.5, n: 0 } : null;
    if (this.old) for (let i = 0; i < level.old; i++) this.old.boils.push({ s: 4.5 + i * 2.6, side: i % 2 ? 1 : -1, on: true, x: 0, y: -20, z: 0, r: 0.95 });
    for (const b of level.endless ? endless(0, this.R) : level.o) this.rise(b, 0.6);
  }
  say(t, o = {}) { o.t = t; this.ev.push(o); return o; }
  get full() { return this.boss ? this.boss.hp / this.boss.top : this.old ? this.old.left / this.old.all : 0; }
  at(x, z) { return ground(this.rocks, x, z); }

  // the sand swells before a bubble comes out
  rise([k, n, x, z, hp], wait = 0) { x *= this.R; z *= this.R; for (const r of this.rocks) { const d = Math.hypot(x - r.x, z - r.z) || 1, m = r.r + SIZE[n].r + 0.4; if (d < m) { x = r.x + (x - r.x) / d * m; z = r.z + (z - r.z) / d * m; } } this.mounds.push({ k, n, x, z, hp, t: -wait, len: 1.5 }); }
  orb(k, n, x, y, z, vx, vy, vz) { const o = { id: ++ids, k, n, r: SIZE[n].r, x, y, z, vx, vy, vz, shell: k === 'glass' ? 1 : 0, hp: 0, age: 0, land: 9, seed: this.rnd() }; this.orbs.push(o); return o; }

  move(o, dt, ghost) {
    const S = SIZE[o.n], V = S.v * this.pace; o.x += (o.vx + this.wind * (o.k === 'drift' ? 0.5 : 1)) * dt; o.z += o.vz * dt;
    if (o.k === 'drift') o.y += o.vy * dt; else { o.y += o.vy * dt - G * dt * dt / 2; o.vy -= G * dt; }
    const d = Math.hypot(o.x, o.z), lim = this.R - o.r;
    if (d > lim) { const nx = o.x / d, nz = o.z / d, v = o.vx * nx + o.vz * nz; o.x = nx * lim; o.z = nz * lim; if (v > 0) { o.vx -= 2 * v * nx; o.vz -= 2 * v * nz; if (!ghost) this.say('fence', { x: nx * this.R, y: o.y, z: nz * this.R, r: o.r }); } }
    for (const k of this.rocks) if (k.tall && o.y - o.r * 0.5 < k.h) { const ex = o.x - k.x, ez = o.z - k.z, e = Math.hypot(ex, ez) || 1, m = k.r + o.r; if (e < m) { const nx = ex / e, nz = ez / e, v = o.vx * nx + o.vz * nz; o.x = k.x + nx * m; o.z = k.z + nz * m; if (v < 0) { o.vx -= 2 * v * nx; o.vz -= 2 * v * nz; if (!ghost) this.say('knock', { x: k.x + nx * k.r, y: o.y, z: k.z + nz * k.r, n: o.n }); } } }
    const g = this.at(o.x, o.z) + o.r;
    if (o.k === 'drift') { if (o.y < g + 0.25 && o.vy < 0) { o.y = g + 0.25; o.vy = -o.vy; } else if (o.y > 6.5 && o.vy > 0) o.vy = -o.vy; return; }
    if (o.y < g && o.vy < 0) {
      o.y = g; o.vy = Math.sqrt(2 * G * S.H); o.land = 0;
      if (ghost) { ghost.landed = true; return; }
      let rock = false; for (const k of this.rocks) if (Math.hypot(o.x - k.x, o.z - k.z) < k.r) rock = true;
      if (!rock && this.level.worm) this.noise += 0.0028 * o.n;
      if (o.k === 'storm') { const a = Math.atan2(this.p.z - o.z, this.p.x - o.x), b = Math.atan2(o.vz, o.vx); let c = a - b; c = Math.atan2(Math.sin(c), Math.cos(c)); const t = b + clamp(c, -1.25, 1.25); o.vx = Math.cos(t) * V; o.vz = Math.sin(t) * V; }
      this.say('bounce', { x: o.x, y: g - o.r, z: o.z, n: o.n, r: o.r, k: o.k, rock });
    }
    // back to the speed that belongs to its size
    const v = Math.hypot(o.vx, o.vz) || 1, w = lerp(v, V, Math.min(1, dt * 1.5)) / v; o.vx *= w; o.vz *= w;
  }

  // where and when it lands, also used for the rings on the sand
  landing(o) { if (o.k === 'drift') return null; const g = this.at(o.x, o.z) + o.r, t = (o.vy + Math.sqrt(Math.max(0, o.vy * o.vy + 2 * G * (o.y - g)))) / G; let x = o.x + (o.vx + this.wind) * t, z = o.z + o.vz * t; const d = Math.hypot(x, z), m = this.R - o.r; if (d > m) { const over = d - m, k = (m - over) / d; x *= k; z *= k; } return { x, z, t }; }
  path(o, n = 22, dt = 0.09) { const c = { ...o }, out = []; for (let i = 0; i < n; i++) { this.move(c, dt / 2, c); this.move(c, dt / 2, c); out.push(c.x, c.y, c.z); } return out; }

  hit(o, dx, dz, how) {
    const say = t => this.say(t, { x: o.x, y: o.y, z: o.z, n: o.n, r: o.r, k: o.k, how, id: o.id });
    if (o.age < 0.12) return false;
    if (o.shell > 0) { o.shell--; o.vy = Math.max(o.vy, 3.5); o.age = 0; say('crack'); return true; }
    if (o.hp > 0) { o.hp--; o.age = -0.25; say('crack'); this.split(o, 2, dx, dz, 1); if (o.hp) return true; }
    this.orbs.splice(this.orbs.indexOf(o), 1); if (this.boss === o) this.boss = null; this.pops++; say('pop');
    if (o.n > 1) this.split(o, o.n - 1, dx, dz, 2);
    this.spill(o.x, o.y, o.z, o.n === 1 ? 2 : 1);
    this.dry++; if (o.n > 1 && how !== 'gift' && (this.rnd() < 0.16 || this.dry > 5)) { this.dry = 0; this.gift(o.x, o.y, o.z); }
    return true;
  }
  split(o, n, dx, dz, many) { // the halves leave to the left and right of the shot, never straight at you
    const l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l, S = SIZE[n], one = this.rnd() < 0.5 ? 1 : -1;
    for (let i = 0; i < many; i++) { const s = many === 1 ? one : i ? 1 : -1, k = o.k === 'glass' ? 'amber' : o.k; this.orb(k, n, o.x + px * s * S.r * 0.7, o.y, o.z + pz * s * S.r * 0.7, px * s * S.v + dx * 0.4, k === 'drift' ? (i ? 1 : -1) * 1.6 : 5.4, pz * s * S.v + dz * 0.4); }
  }
  spill(x, y, z, n) { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, v = 1 + this.rnd() * 1.6; this.motes.push({ x, y, z, vx: Math.cos(a) * v, vy: 2 + this.rnd() * 2, vz: Math.sin(a) * v, t: 0, rest: false }); } }
  gift(x, y, z) {
    const bag = ['twin', 'stay', 'needle']; if (!this.shield) bag.push('shield'); if (this.p.water < this.max) bag.push('water', 'water'); if (this.level.worm && this.thumpers < 3 && this.level.index >= 4) bag.push('thumper');
    this.items.push({ k: bag[Math.floor(this.rnd() * bag.length)], x, y, z, vy: 3, t: 0 });
  }

  fire() {
    const p = this.p, many = this.arm === 'twin' ? 2 : 1, needle = this.arm === 'needle'; if (this.cd > 0 || this.end || (!needle && this.lines.filter(l => !l.stuck).length >= many)) return;
    const c = Math.cos(p.pitch); let d = [-Math.sin(p.yaw) * c, Math.sin(p.pitch), -Math.cos(p.yaw) * c]; const o = [p.x, p.y + EYE, p.z], v = needle ? 60 : 46 + (this.gear.reel || 0) * 9;
    if (this.assist) { // bends the shot a little towards where the nearest bubble will be
      let best = 0.075, to = null;
      for (const b of [...this.orbs, ...this.old ? this.old.boils.filter(b => b.on && b.y > 0) : []]) { let t = Math.hypot(b.x - o[0], b.y - o[1], b.z - o[2]) / v; for (let i = 0; i < 2; i++) { const x = b.x + (b.vx || 0) * t - o[0], y = b.y + (b.vy || 0) * t - (b.k && b.k !== 'drift' ? G * t * t / 2 : 0) - o[1], z = b.z + (b.vz || 0) * t - o[2], l = Math.hypot(x, y, z); t = l / v; const a = Math.acos(clamp((x * d[0] + y * d[1] + z * d[2]) / l, -1, 1)) - Math.asin(clamp(b.r / l, 0, 1)) * 0.8; if (i && a < best && l < 34) { best = a; to = [x / l, y / l, z / l, a]; } } }
      if (to) { const k = 0.9; d = d.map((q, i) => lerp(q, to[i], k)); const l = Math.hypot(...d); d = d.map(q => q / l); }
    }
    if (needle) { this.shots.push({ x: o[0], y: o[1], z: o[2], dx: d[0], dy: d[1], dz: d[2], v, t: 0 }); this.cd = 0.17; if (--this.ammo <= 0) this.arm = null; this.say('needle'); return; }
    let max = 0, rock = false; for (; max < 30; max += 0.25) { const x = o[0] + d[0] * max, y = o[1] + d[1] * max, z = o[2] + d[2] * max; if (max > 1 && y < this.at(x, z)) { rock = this.rocks.some(k => Math.hypot(x - k.x, z - k.z) < k.r + 0.2); break; } if (Math.hypot(x, z) > this.R + 1.5) break; }
    this.lines.push({ o, d, len: 0.5, max: Math.max(1.5, max), v, wait: this.arm === 'stay' ? 6 : 0.16, stay: this.arm === 'stay', stuck: false, rock, t: 0 }); this.cd = 0.12; this.say('shoot');
  }
  touch(l, b) { const x = b.x - l.o[0], y = b.y - l.o[1], z = b.z - l.o[2], t = clamp(x * l.d[0] + y * l.d[1] + z * l.d[2], 0, l.len); return Math.hypot(x - l.d[0] * t, y - l.d[1] * t, z - l.d[2] * t) < b.r + 0.17; }

  hurt(n, x, z, how) {
    const p = this.p; if (p.inv > 0 || this.end) return; const a = Math.atan2(p.z - z, p.x - x); p.vx += Math.cos(a) * 7; p.vz += Math.sin(a) * 7;
    if (this.shield && how !== 'worm') { this.shield = false; p.inv = 1.3; this.say('shieldOff'); return; }
    p.water = Math.max(0, p.water - n); p.inv = 2; this.hits++; this.shield = false; this.arm = null; this.say('hurt', { how, a });
    if (!p.water) { this.end = 'dead'; this.how = how; this.endT = 0; this.say('dead', { how }); }
  }

  callWorm() {
    let x, z; const p = this.p, drum = this.drums.find(d => d.on), big = [...this.orbs].sort((a, b) => b.n - a.n)[0];
    if (drum) { x = drum.x; z = drum.z; } else if (!p.rock) { x = p.x; z = p.z; } else if (big) { x = big.x; z = big.z; } else { x = -p.x; z = -p.z; }
    const from = this.rnd() * TAU; this.worm = { s: 'sign', t: 0, len: 3.4, x, z, fx: Math.cos(from) * 95, fz: Math.sin(from) * 95, drum }; this.clear(this.worm); this.say('sign', { x: this.worm.x, z: this.worm.z });
  }
  clear(w) { const m = this.R - 1; for (let i = 0; i < 3; i++) for (const k of this.rocks) { const d = Math.hypot(w.x - k.x, w.z - k.z) || 0.01, r = k.r + 2.6; if (d < r) { w.x = k.x + (w.x - k.x) / d * r; w.z = k.z + (w.z - k.z) / d * r; } } const d = Math.hypot(w.x, w.z); if (d > m) { w.x *= m / d; w.z *= m / d; } }
  wormStep(dt, real) {
    const p = this.p, L = this.level;
    if (!this.worm) {
      if (!L.worm && !this.drums.length) return; if (this.end) return;
      const walk = Math.hypot(p.vx, p.vz) > 1 && !p.rock ? 1 : 0; if (L.worm && this.t > 3) this.noise += dt * (1 / L.worm) * (0.62 + walk * 0.2) * (1 + Math.min(6, this.strikes) * 0.16) * (this.shield ? 1.5 : 1);
      if (this.drums.some(d => d.on)) this.noise += dt * 0.3;
      if (this.noise >= 1) { this.noise = 1; this.callWorm(); } return;
    }
    const w = this.worm; w.t += dt;
    if (w.s === 'sign') {
      if (!w.drum && !p.rock && w.t < w.len - 1.35) { const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz), k = Math.min(1, 4.2 * dt / (d || 1)); w.x += dx * k; w.z += dz * k; this.clear(w); }
      if (w.t >= w.len) { const out = Math.atan2(w.z, w.x) + (this.rnd() - 0.5) * 0.8, a = Math.hypot(w.x, w.z) < 3 ? Math.atan2(w.z - p.z, w.x - p.x) : out, far = this.R + 13; w.s = 'up'; w.t = 0; w.road = arch(w.x, w.z, Math.cos(a) * far, Math.sin(a) * far, 13, 14, 2); w.len = 4.6; w.sp = 24; this.strikes++; for (const d of this.drums) d.on = false; this.say('breach', { x: w.x, z: w.z }); }
      return;
    }
    if (w.s === 'up') {
      if (w.t < 0.85) { // it swallows everything over its mouth
        for (const o of [...this.orbs]) if (Math.hypot(o.x - w.x, o.z - w.z) < WR + o.r * 0.4 && o.y < 3 + w.t * 16) { if (o.hp > 1) { if (!w.bit) { w.bit = true; o.hp = Math.max(1, o.hp - 2); o.vy = 9; this.say('crack', { x: o.x, y: o.y, z: o.z, n: o.n, r: o.r, k: o.k, id: o.id }); } continue; } this.orbs.splice(this.orbs.indexOf(o), 1); if (this.boss === o) this.boss = null; this.fed++; this.say('gulp', { x: o.x, y: o.y, z: o.z, n: o.n, r: o.r, k: o.k }); this.spill(o.x, o.y + 2, o.z, 2 ** (o.n - 1) + 1); }
        if (!p.rock && Math.hypot(p.x - w.x, p.z - w.z) < WR - 0.3 && p.inv <= 0) { this.hurt(2, w.x, w.z, 'worm'); p.vy = 12; p.air = true; }
      }
      if (w.t < 2.6) { const d = Math.hypot(p.x - w.x, p.z - w.z) || 0.1; if (d < WR - 0.6) { p.x = w.x + (p.x - w.x) / d * (WR - 0.6); p.z = w.z + (p.z - w.z) / d * (WR - 0.6); } }
      if (w.t > w.len) { this.worm = null; this.noise = 0; this.drums = this.drums.filter(d => d.on); }
    }
  }
  // the last boss: arches over the arena, its boils are the target
  oldStep(dt) {
    const o = this.old; if (o.left <= 0) { if (o.road) { o.s += dt * o.sp; if (o.s > o.road.L + 30) o.road = null; } return; }
    if (!o.road) { o.next -= dt; if (o.next > 0 || this.worm) return;
      if (o.n % 3 === 2 && !this.end) { o.n++; o.next = 2.2; this.noise = 1; this.callWorm(); return; }
      const a = this.rnd() * TAU, off = (this.rnd() < 0.5 ? -1 : 1) * (0.35 + this.rnd() * 0.2) * this.R, e = this.R + 9, nx = -Math.sin(a) * off, nz = Math.cos(a) * off; o.road = arch(Math.cos(a) * e + nx, Math.sin(a) * e + nz, -Math.cos(a) * e + nx, -Math.sin(a) * e + nz, 10.5, 12, 1); o.nx = -Math.sign(off) * -Math.sin(a); o.nz = -Math.sign(off) * Math.cos(a); o.s = 0; o.sp = 7.5; o.n++; this.say('arch', { x: Math.cos(a) * e + nx, z: Math.sin(a) * e + nz, a }); return; }
    o.s += dt * o.sp; const q = [0, 0, 0];
    for (const b of o.boils) { o.road.at(o.s - b.s, q); const sx = o.nx, sz = o.nz; const x = q[0] + sx * 3.1, y = q[1] - 0.3 + b.side * 1.3, z = q[2] + sz * 3.1; if (dt > 0) { b.vx = (x - b.x) / dt; b.vy = (y - b.y) / dt; b.vz = (z - b.z) / dt; if (Math.hypot(b.vx, b.vy, b.vz) > 20) b.vx = b.vy = b.vz = 0; } b.x = x; b.y = y; b.z = z; }
    if (o.s > o.road.L + 30) { o.road = null; o.next = 1.6; for (const b of o.boils) b.y = -20; }
  }
  popBoil(b) { b.on = false; const o = this.old; o.left--; this.pops++; this.say('boil', { x: b.x, y: b.y, z: b.z, n: 2, r: b.r, k: 'amber' }); const far = Math.min(1, (this.R - 1.2) / (Math.hypot(b.x, b.z) || 1)); if (o.left > 0) this.orb(['amber', 'drift', 'storm', 'amber'][o.left % 4], 2, b.x * far, Math.max(1, b.y - 0.5), b.z * far, (this.rnd() - 0.5) * 4, 1, (this.rnd() - 0.5) * 4); else { this.say('oldDead'); } this.spill(b.x, b.y, b.z, 2); if (this.rnd() < 0.3) this.gift(b.x, b.y, b.z); }

  step(dt, i) {
    this.t += dt; const p = this.p; p.yaw = i.yaw; p.pitch = i.pitch;
    if (i.sight && this.canSee && this.sight >= 1 && !this.seeing && !this.end) { this.seeing = this.sightLen; this.sight = 0; this.say('sight'); }
    if (this.seeing > 0) { this.seeing = Math.max(0, this.seeing - dt); if (!this.seeing) this.say('sightOff'); }
    const see = this.seeing > 0 ? smooth(0, 0.4, Math.min(this.seeing, this.sightLen - this.seeing + 0.1)) : 0; this.slow = lerp(1, 0.32, see); const w = dt * this.slow, me = dt * lerp(1, 0.62, see);
    // you
    const sp = 5 * (1 + (this.gear.boots || 0) * 0.09), len = Math.max(1, Math.hypot(i.mx, i.mz)), sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), mx = i.mx / len, mz = i.mz / len, on = this.end === 'dead' ? 0 : 1, tx = (cs * mx - sn * mz) * sp * on, tz = (-sn * mx - cs * mz) * sp * on, k = 1 - Math.exp(-(p.air ? 1.5 : 11) * me);
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k; p.x += p.vx * me; p.z += p.vz * me;
    const d = Math.hypot(p.x, p.z), m = this.R - 0.6; if (d > m) { p.x *= m / d; p.z *= m / d; }
    p.rock = false; for (const r of this.rocks) { const e = Math.hypot(p.x - r.x, p.z - r.z) || 0.01; if (r.tall) { if (e < r.r + 0.5) { p.x = r.x + (p.x - r.x) / e * (r.r + 0.5); p.z = r.z + (p.z - r.z) / e * (r.r + 0.5); } } else if (e < r.r + 0.1) p.rock = true; }
    const g = this.at(p.x, p.z); if (p.air) { p.vy -= G * me; p.y += p.vy * me; if (p.y <= g && p.vy < 0) { p.y = g; p.air = false; this.say('thud', { x: p.x, y: g, z: p.z }); } } else p.y += (g - p.y) * Math.min(1, me * 16);
    if (!p.air) { const v = Math.hypot(p.vx, p.vz) * me; p.step += v; p.bob += v; if (p.step > 1.7) { p.step = 0; p.foot = !p.foot; this.say('step', { x: p.x, y: g, z: p.z, side: p.foot, rock: p.rock }); } }
    p.inv = Math.max(0, p.inv - me); this.cd -= me;
    if (i.fire) this.fire();
    if (i.thump && this.thumpers > 0 && !this.worm && !this.drums.length && !p.air && !this.end) { this.thumpers--; const q = { x: p.x - sn * 1.1, z: p.z - cs * 1.1, t: 0, on: true, beat: 0 }; q.y = this.at(q.x, q.z); this.drums.push(q); this.say('drum', q); }
    for (const q of this.drums) { q.t += w; q.beat += w; if (q.on && q.beat > 0.62) { q.beat = 0; this.say('beat', { x: q.x, y: q.y, z: q.z }); } }
    // sand that swells
    for (const h of [...this.mounds]) { const was = h.t; h.t += w; if (was <= 0 && h.t > 0) this.say('mound', { x: h.x, z: h.z, n: h.n }); if (h.t >= h.len) { this.mounds.splice(this.mounds.indexOf(h), 1); const S = SIZE[h.n], a = Math.atan2(h.z - p.z, h.x - p.x) + (this.rnd() < 0.5 ? 1 : -1) * (1.1 + this.rnd() * 0.7), o = this.orb(h.k, h.n, h.x, this.at(h.x, h.z) + S.r * 0.6, h.z, Math.cos(a) * S.v, h.k === 'drift' ? 1.7 : Math.sqrt(2 * G * S.H), Math.sin(a) * S.v); if (h.hp) { o.hp = o.top = h.hp; this.boss = o; } this.say('erupt', { x: h.x, y: 0, z: h.z, n: h.n, r: S.r, k: h.k }); } }
    for (const o of this.orbs) { o.age += w; o.land += w; this.move(o, w); }
    // lines
    for (const l of [...this.lines]) {
      l.t += me; if (l.len < l.max) { l.len += l.v * me; if (l.len >= l.max) { l.len = l.max; if (l.stay) l.stuck = true; this.say('stick', { x: l.o[0] + l.d[0] * l.max, y: l.o[1] + l.d[1] * l.max, z: l.o[2] + l.d[2] * l.max, rock: l.rock, air: l.max >= 29.9 }); } } else l.wait -= l.stay ? w : me;
      let gone = l.wait <= 0; for (const o of this.orbs) if (this.touch(l, o) && this.hit(o, l.d[0], l.d[2], 'line')) { gone = true; break; }
      if (!gone && this.old) for (const b of this.old.boils) if (b.on && b.y > 0.3 && this.touch(l, b)) { this.popBoil(b); gone = true; break; }
      if (gone) { this.lines.splice(this.lines.indexOf(l), 1); this.say('reel'); }
    }
    if (this.lines.filter(l => l.stuck).length > 3) this.lines.splice(this.lines.findIndex(l => l.stuck), 1);
    for (const s of [...this.shots]) { s.t += me; const a = { o: [s.x, s.y, s.z], d: [s.dx, s.dy, s.dz], len: s.v * me }; let gone = s.t > 0.6 || s.y < this.at(s.x, s.z); for (const o of this.orbs) if (this.touch(a, o) && this.hit(o, s.dx, s.dz, 'needle')) { gone = true; break; } if (!gone && this.old) for (const b of this.old.boils) if (b.on && b.y > 0.3 && this.touch(a, b)) { this.popBoil(b); gone = true; break; } s.x += s.dx * s.v * me; s.y += s.dy * s.v * me; s.z += s.dz * s.v * me; if (gone) this.shots.splice(this.shots.indexOf(s), 1); }
    // do they touch you
    if (p.inv <= 0 && !this.end) for (const o of this.orbs) { const y = clamp(o.y, p.y + 0.3, p.y + 1.55); if (Math.hypot(o.x - p.x, o.y - y, o.z - p.z) < o.r * 0.92 + 0.28) { o.vy = Math.max(o.vy, 4); const a = Math.atan2(o.z - p.z, o.x - p.x), v = SIZE[o.n].v; o.vx = Math.cos(a) * v; o.vz = Math.sin(a) * v; this.hurt(1, o.x, o.z, 'orb'); break; } }
    // spice and gifts
    const pull = this.end === 'win' ? 60 : 4 + (this.gear.glove || 0) * 1.6;
    for (const q of [...this.motes]) {
      q.t += w; const dx = p.x - q.x, dy = p.y + 1 - q.y, dz = p.z - q.z, l = Math.hypot(dx, dy, dz);
      if (q.t > 0.45 && l < pull && this.end !== 'dead') { q.fly = (q.fly || 0) + me * 26; q.rest = false; const v = Math.min(l, (3 + q.fly) * me); q.x += dx / l * v; q.y += dy / l * v; q.z += dz / l * v; if (l < 0.8) { this.motes.splice(this.motes.indexOf(q), 1); this.spice++; if (this.canSee && !this.seeing) { const was = this.sight; this.sight = Math.min(1, this.sight + 0.09); if (was < 1 && this.sight >= 1) this.say('ready'); } this.say('mote'); } continue; }
      q.fly = 0; if (!q.rest) { q.vy -= G * w; q.x += q.vx * w; q.y += q.vy * w; q.z += q.vz * w; const f = this.at(q.x, q.z) + 0.16; if (q.y < f) { q.y = f; q.rest = true; } } if (q.t > 16) this.motes.splice(this.motes.indexOf(q), 1);
    }
    for (const q of [...this.items]) { q.t += w; const f = this.at(q.x, q.z) + 0.75; if (q.y > f || q.vy > 0) { q.vy -= G * 0.6 * w; q.y = Math.max(f, q.y + q.vy * w); } const e = Math.hypot(q.x, q.z), lim = this.R - 1; if (e > lim) { q.x *= lim / e; q.z *= lim / e; }
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1.35 && Math.abs(q.y - p.y - 0.8) < 1.6 && !this.end) { this.items.splice(this.items.indexOf(q), 1); if (q.k === 'water') p.water = Math.min(this.max, p.water + 1); else if (q.k === 'shield') this.shield = true; else if (q.k === 'thumper') this.thumpers++; else { this.arm = q.k; this.ammo = 40; } this.say('item', { k: q.k }); } else if (q.t > 15) this.items.splice(this.items.indexOf(q), 1); }
    this.wormStep(w); if (this.old) this.oldStep(w);
    // what comes next
    this.endT += dt; if (this.end) return;
    const mass = this.orbs.reduce((s, o) => s + 2 ** (o.n - 1), 0);
    if (!this.mounds.length && this.waves.length && mass <= 2) for (const b of this.waves.shift()) this.rise(b);
    if (this.level.endless && !this.mounds.length && mass <= 1) { this.wave++; this.say('wave', { n: this.wave + 1 }); for (const b of endless(this.wave, this.R)) this.rise(b); }
    if (!this.orbs.length && !this.mounds.length && !this.waves.length && !this.level.endless && (!this.old || this.old.left <= 0)) { this.end = 'win'; this.endT = 0; this.time = this.t; this.noise = 0; this.say('win'); }
  }
}
export const levelAt = i => i < 0 ? { name: 'Deep sand', endless: true, R: 17, o: [], rocks: [[-0.5, 0.2, 2], [0.5, 0.15, 2], [0, -0.5, 2.2]], worm: 36, region: 0, index: 99, par: 0 } : LEVELS[i];
export const marks = s => [true, s.hits === 0, s.time <= s.level.par];
