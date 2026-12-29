import { GEAR } from './data.js';
const K = 'simoom1'; const blank = () => ({ spice: 0, gear: {}, done: {}, best: 0, sound: true, music: true, look: 1, assist: true, flip: false, shake: true, told: {} });
let d = blank(); try { d = { ...d, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { }
export const save = d;
export const keep = () => { try { localStorage.setItem(K, JSON.stringify(d)); } catch { } };
export const wipe = () => { const { sound, music, look, assist, flip, shake } = d; for (const k in d) delete d[k]; Object.assign(d, blank(), { sound, music, look, assist, flip, shake }); keep(); };
export const lvl = id => d.gear[id] || 0;
export const price = id => GEAR.find(g => g.id === id).cost[lvl(id)] ?? null;
export function buy(id) { const p = price(id); if (p == null || d.spice < p) return false; d.spice -= p; d.gear[id] = lvl(id) + 1; keep(); return true; }
export const open = () => { let n = 0; while (d.done[n]) n++; return n; }; // the first level not yet won
