export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// moves v towards to, same speed at any frame rate
export const ease = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-k * dt));
export function rng(s) { s = (s >>> 0) || 1; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); }
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.2; a *= 0.5; } return s / n; };

// The arena floor is almost flat. The simulation and the picture both use this.
export const floor = (x, z) => 0.16 * Math.sin(x * 0.33 + 0.6) * Math.cos(z * 0.29) + 0.09 * Math.sin((x + z) * 0.21);
// Rocks are plates (low, you stand on them) or pillars (tall, they block).
export function ground(rocks, x, z) {
  let g = floor(x, z);
  for (const k of rocks) { const d = Math.hypot(x - k.x, z - k.z); if (k.tall) { if (d < k.r) g = Math.max(g, k.h); } else if (d < k.r + 0.35) g = Math.max(g, lerp(g, k.h, smooth(k.r + 0.35, k.r - 0.25, d))); }
  return g;
}

// The road of a worm: an arch out of the sand and back in, as a table of points at equal distance.
export function arch(ax, az, bx, bz, h, deep = 14, bend = 1) {
  const raw = [], N = 90; let L = 0;
  for (let i = 0; i <= N; i++) { const u = i / N, e = u ** bend, p = [ax + (bx - ax) * e, -deep + (h + deep) * 4 * u * (1 - u), az + (bz - az) * e]; if (i) { const q = raw[i - 1]; L += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); } p.push(L); raw.push(p); }
  const at = (s, out = [0, 0, 0]) => { if (s <= 0) { out[0] = ax; out[1] = -deep + s; out[2] = az; return out; } if (s >= L) { out[0] = bx; out[1] = -deep - (s - L); out[2] = bz; return out; } let a = 0, b = N; while (b - a > 1) { const m = a + b >> 1; raw[m][3] <= s ? a = m : b = m; } const p = raw[a], q = raw[b], t = (s - p[3]) / (q[3] - p[3]); for (let k = 0; k < 3; k++) out[k] = lerp(p[k], q[k], t); return out; };
  return { at, L };
}
