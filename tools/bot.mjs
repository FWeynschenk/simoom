// Plays with human-like limits: turns at a limited speed, aims with an error, sees danger late.
import { Sim, levelAt } from '../src/sim.js';
import { REGIONS, OPEN } from '../src/data.js';
import { clamp } from '../src/util.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function play(i, gear, skill, seed, limit = 300) {
  const L = { ...levelAt(i) }; L.wind = REGIONS[L.region].wind; const s = new Sim(L, gear, { seed, sight: i < 0 || i >= OPEN.sight, thumper: i < 0 || i >= OPEN.thumper });
  let yaw = 0, pitch = 0, err = [0, 0], think = 0, mx = 0, mz = 0, want = null; const dt = 1 / 60, turn = [1.1, 1.7, 2.6][skill], miss = [0.17, 0.12, 0.075][skill], late = [0.6, 0.42, 0.26][skill], calm = [1, 0.7, 0.45][skill]; let ready = 0;
  while (s.t < limit && !(s.end && s.endT > 1.8)) {
    think -= dt; const p = s.p;
    if (think <= 0) {
      think = late; err = [(Math.random() - 0.5) * 2 * miss, (Math.random() - 0.5) * 2 * miss]; let fx = 0, fz = 0;
      for (const o of s.orbs) { const side = Math.abs(wrap(Math.atan2(p.x - o.x, p.z - o.z) - yaw)); if (side > 0.75 && Math.random() > [0.12, 0.25, 0.45][skill]) continue; const c = { ...o }; for (let k = 0; k < 6; k++) { s.move(c, 0.12, c); const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1, near = o.r + 2.1; if (d < near && c.y - o.r < p.y + 2.3) { const w = (near - d) / near * (3 - k * 0.35); fx += dx / d * w; fz += dz / d * w; } } }
      const w = s.worm; if (w && w.s === 'sign' && !w.drum) { const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1; if (d < 7 && !p.rock) { fx += dx / d * 3 - p.x * 0.05; fz += dz / d * 3 - p.z * 0.05; } }
      for (const q of s.drums) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1; if (d < 7) { fx += dx / d * 2; fz += dz / d * 2; } }
      if (Math.hypot(fx, fz) < 0.1) { const m = s.items[0] || s.motes.filter(m => m.rest)[0]; if (m) { const d = Math.hypot(m.x - p.x, m.z - p.z) || 1; fx = (m.x - p.x) / d * 0.8; fz = (m.z - p.z) / d * 0.8; } else { fx = -p.x * 0.04; fz = -p.z * 0.04; } }
      const e = Math.hypot(p.x, p.z); if (e > s.R - 3) { fx -= p.x / e * 0.9; fz -= p.z / e * 0.9; }
      const l = Math.max(1, Math.hypot(fx, fz)); fx /= l; fz /= l; const sn = Math.sin(yaw), cs = Math.cos(yaw); mx = fx * cs - fz * sn; mz = -fx * sn - fz * cs;
      const all = [...s.orbs, ...s.old ? s.old.boils.filter(b => b.on && b.y > 0.5) : []]; want = all.map(o => [o, Math.hypot(o.x - p.x, o.z - p.z) - (o === want ? 2 : 0)]).sort((a, b) => a[1] - b[1])[0]?.[0];
    }
    let fire = false;
    if (want) { const t = Math.hypot(want.x - p.x, want.y - p.y - 1.65, want.z - p.z) / 46, x = want.x + (want.vx || 0) * t - p.x, y = want.y + (want.vy || 0) * t - (want.age != null && want.k !== 'drift' ? 5 * t * t : 0) - p.y - 1.65, z = want.z + (want.vz || 0) * t - p.z, ty = Math.atan2(-x, -z) + err[0], tp = Math.atan2(y, Math.hypot(x, z)) + err[1], a = wrap(ty - yaw), b = tp - pitch; yaw += clamp(a, -turn * dt, turn * dt); pitch += clamp(b, -turn * dt, turn * dt); ready = Math.abs(a) < 0.06 && Math.abs(b) < 0.06 ? ready + dt : Math.max(0, ready - dt * 0.5); if (ready > calm * 0.5) { fire = true; ready = -calm * 0.5; } }
    s.step(dt, { mx, mz, yaw, pitch, fire, sight: s.sight >= 1 && s.orbs.length > 2, thump: skill > 0 && s.orbs.some(o => o.n > 2 && Math.hypot(o.x - p.x, o.z - p.z) < 4) }); s.ev.length = 0;
    for (const o of s.orbs) if (!Number.isFinite(o.x + o.y + o.z) || Math.hypot(o.x, o.z) > s.R + 1) throw new Error('bubble left the arena in level ' + i);
  }
  return s;
}
