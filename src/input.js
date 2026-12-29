// Thumbs, or mouse and keys. Left thumb walks, right thumb looks, a tap shoots.
import { save } from './save.js';
import { clamp } from './util.js';
export const inp = { mx: 0, mz: 0, yaw: 0, pitch: 0, dx: 0, dy: 0, hold: false, tapT: 0, sight: false, thump: false, on: false, touch: matchMedia('(pointer: coarse)').matches, pause: null, walked: 0, turned: 0, wake: null };
const $ = i => document.getElementById(i), keys = {}; let walk = null, looks = new Map(), stick, knob, mouse = false, edge = 0;
const turn = (dx, dy, k) => { inp.yaw -= dx * k; inp.pitch = clamp(inp.pitch - dy * k, -1.2, 1.48); inp.dx += dx * k; inp.dy += dy * k; inp.turned += Math.abs(dx * k); };
export const face = (y, p = 0) => { inp.yaw = y; inp.pitch = p; };
export function release() { walk = null; looks.clear(); inp.mx = inp.mz = 0; inp.hold = false; mouse = false; for (const k in keys) keys[k] = false; stick?.classList.remove('on'); stick?.removeAttribute('style'); knob?.removeAttribute('style'); }
const mode = t => { if (inp.touch !== t) { inp.touch = t; inp.wake?.(); } document.body.classList.toggle('keys', !t); };
export function setup(view) {
  stick = $('stick'); knob = stick.firstElementChild; document.body.classList.toggle('keys', !inp.touch);
  const drag = e => { const l = looks.get(e.pointerId); if (!l) return; const dx = e.clientX - l.x, dy = e.clientY - l.y, dt = Math.max(4, e.timeStamp - l.t), v = Math.hypot(dx, dy) / dt; l.x = e.clientX; l.y = e.clientY; l.t = e.timeStamp; l.far += Math.hypot(dx, dy); turn(dx, dy * 0.85, 0.0043 * save.look * (0.8 + Math.min(1.5, v * 0.75))); };
  view.addEventListener('pointerdown', e => {
    if (!inp.on) return; e.preventDefault(); if (e.pointerType === 'mouse') { mode(false); if (document.pointerLockElement !== view) { try { view.requestPointerLock?.()?.catch?.(() => { }); } catch { } } if (e.button === 0) { mouse = true; inp.tapT = 0.25; } else if (e.button === 2) inp.sight = true; return; }
    mode(true); const left = e.clientX < innerWidth * 0.46; if (left !== !!save.flip && !walk) { walk = { id: e.pointerId, x: e.clientX, y: e.clientY }; stick.classList.add('on'); stick.style.cssText = `left:${e.clientX - 60}px;top:${e.clientY - 60}px;right:auto;bottom:auto`; } else looks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, t0: e.timeStamp, far: 0 });
    try { view.setPointerCapture(e.pointerId); } catch { }
  });
  const move = e => {
    if (e.pointerType === 'mouse') { if (!inp.on) return; if (document.pointerLockElement === view) { edge = 0; turn(e.movementX, e.movementY, 0.0021 * save.look); } else { turn(e.movementX, e.movementY, 0.0036 * save.look); const u = e.clientX / innerWidth; edge = u < 0.06 ? -1 : u > 0.94 ? 1 : 0; } return; }
    if (walk?.id === e.pointerId) { let dx = e.clientX - walk.x, dy = e.clientY - walk.y; const l = Math.hypot(dx, dy), m = 46; if (l > m) { walk.x += dx * (1 - m / l); walk.y += dy * (1 - m / l); dx *= m / l; dy *= m / l; stick.style.left = walk.x - 60 + 'px'; stick.style.top = walk.y - 60 + 'px'; } knob.style.transform = `translate(${dx}px,${dy}px)`; const k = l < 7 ? 0 : 1; inp.mx = dx / m * k; inp.mz = -dy / m * k; } else drag(e);
  };
  const up = e => { if (e.pointerType === 'mouse') { mouse = false; return; } if (walk?.id === e.pointerId) { walk = null; inp.mx = inp.mz = 0; stick.classList.remove('on'); stick.removeAttribute('style'); knob.removeAttribute('style'); return; } const l = looks.get(e.pointerId); if (l) { looks.delete(e.pointerId); if (e.type === 'pointerup' && l.far < 12 && e.timeStamp - l.t0 < 330 && !l.b) inp.tapT = 0.25; if (l.b) inp.hold = false; } };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  // the shoot button aims as well while you hold it
  $('bFire').addEventListener('pointerdown', e => { if (!inp.on) return; e.preventDefault(); inp.hold = true; inp.tapT = 0.25; if (e.pointerType !== 'mouse') { mode(true); looks.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, t0: e.timeStamp, far: 0, b: true }); try { $('bFire').setPointerCapture(e.pointerId); } catch { } } });
  addEventListener('pointerup', e => { if (e.pointerType === 'mouse') inp.hold = false; });
  $('bSight').addEventListener('pointerdown', e => { e.preventDefault(); inp.sight = true; }); $('bDrum').addEventListener('pointerdown', e => { e.preventDefault(); inp.thump = true; });
  addEventListener('contextmenu', e => e.preventDefault()); addEventListener('gesturestart', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.repeat) return; if (inp.on && /^(Arrow|Space|Key[WASDQE])/.test(e.code)) { e.preventDefault(); mode(false); keys[e.code] = true; if (e.code === 'KeyE') inp.sight = true; if (e.code === 'KeyQ') inp.thump = true; if (e.code === 'Space') inp.tapT = 0.25; } if (e.code === 'Escape' || e.code === 'KeyP') inp.pause?.(); });
  addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', release);
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== view && inp.on) inp.pause?.(true); });
}
export function read(dt) {
  if (!inp.touch) { inp.mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); inp.mz = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); const t = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + edge; if (t) turn(t * 640 * dt, 0, 0.004); }
  inp.tapT = Math.max(0, inp.tapT - dt); inp.walked += Math.hypot(inp.mx, inp.mz) * dt; const o = { mx: inp.mx, mz: inp.mz, yaw: inp.yaw, pitch: inp.pitch, fire: inp.hold || mouse || !!keys.Space || inp.tapT > 0, sight: inp.sight, thump: inp.thump, dx: inp.dx, dy: inp.dy }; inp.sight = inp.thump = false; inp.dx = inp.dy = 0; return o;
}
