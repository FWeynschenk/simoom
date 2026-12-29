// Shapes: small helpers that build coloured geometry and glue it together.
import { T } from './gfx.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { rng, TAU, lerp } from './util.js';
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), C = new T.Color();
// puts a geometry in place and gives it one colour (hex, or a function of x, y, z)
export function put(g, { at = [0, 0, 0], rot = [0, 0, 0], size = 1, col = 0xffffff, flat = false } = {}) {
  const s = Array.isArray(size) ? size : [size, size, size]; if (flat && g.index) g = g.toNonIndexed(); if (flat) g.computeVertexNormals(); if (!flat && !g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  M.compose(new T.Vector3(...at), Q.setFromEuler(E.set(rot[0], rot[1], rot[2], rot[3] || 'XYZ')), new T.Vector3(...s)); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { C.set(typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : col); c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; }
  g.applyMatrix4(M); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); if (g.index && flat) g.setIndex(null); return g;
}
export const glue = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));
export const box = (w, h, d, o) => put(new T.BoxGeometry(w, h, d), { ...o, flat: true });
export const cyl = (a, b, h, n, o) => put(new T.CylinderGeometry(a, b, h, n), o);
export const ball = (r, o, n = 14) => put(new T.SphereGeometry(r, n, Math.round(n * 0.7)), o);
export const cap = (r, h, o) => put(new T.CapsuleGeometry(r, h, 5, 12), o);
export const lathe = (pts, n, o) => put(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), o);
export const tube = (pts, r, o, n = 20) => put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 7), o);
// a box with cut edges, reads as machined metal
export function chunk(w, h, d, c, o) { const s = new T.Shape(), x = w / 2 - c, y = h / 2 - c; s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.lineTo(w / 2, -y); s.lineTo(w / 2, y); s.lineTo(x, h / 2); s.lineTo(-x, h / 2); s.lineTo(-w / 2, y); s.lineTo(-w / 2, -y); const g = new T.ExtrudeGeometry(s, { depth: d - c * 2, bevelEnabled: true, bevelThickness: c, bevelSize: 0.001, bevelSegments: 1 }); g.translate(0, 0, -d / 2 + c); return put(g, { ...o, flat: true }); }

// Rock in layers: steps in the outline, broken corners, a flat or a torn top
export function rock(w, h, d, seed, { top = 1, taper = 0.2, sides = 11, rows = 9, at = [0, 0, 0], rot = 0, sink = 2, steps = 0.13 } = {}) {
  const r = rng(seed), g = new T.CylinderGeometry(1, 1, 1, sides, rows, false), p = g.attributes.position, ang = Array.from({ length: sides + 1 }, () => 0.82 + r() * 0.34), lay = Array.from({ length: rows + 1 }, () => (r() - 0.5) * 2 * steps), tips = Array.from({ length: sides + 1 }, () => r()); ang[sides] = ang[0]; tips[sides] = tips[0]; const jig = {};
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i); const l = Math.hypot(x, z), a = Math.round(((Math.atan2(x, z) / TAU + 1) % 1) * sides) % sides, j = Math.round(y * rows), k = a + ':' + j, q = jig[k] ??= [(r() - 0.5) * 0.1, (r() - 0.5) * 0.3 / rows]; const m = l < 0.01 ? 0 : (ang[a] + lay[j] + q[0]) * (1 - taper * y); if (y > 0.99) y -= top * tips[l < 0.01 ? 0 : a] * 0.18; else if (y > 0.01) y += q[1]; p.setXYZ(i, l ? x / l * m * w : 0, y * (h + sink) - sink, l ? z / l * m * d : 0); }
  return put(g, { at, rot: [0, rot, 0], flat: true });
}
