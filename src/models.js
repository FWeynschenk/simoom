// Bubbles, the harpoon in your hands, lines, thumpers, gifts and the worm.
import { T, U, SKY, mat } from './gfx.js';
import { put, box, cyl, ball, cap, lathe, tube, chunk, glue } from './geo.js';
import { rockMat } from './world.js';
import { ICON } from './icons.js';
import { TAU, clamp, lerp, smooth } from './util.js';
const Z = new T.Vector3(0, 0, 1), Y = new T.Vector3(0, 1, 0), m4 = new T.Matrix4(), q4 = new T.Quaternion(), a3 = new T.Vector3(), b3 = new T.Vector3(), c3 = new T.Vector3();
export const KIND = { amber: 0, glass: 1, storm: 2, drift: 3 };
export const GLOW = { amber: [1, 0.42, 0.08], glass: [0.62, 0.9, 0.5], storm: [0.85, 0.5, 1], drift: [0.25, 0.85, 0.95] };

// ---- bubbles: hot gas in a thin wet skin
export class Orbs {
  constructor(scene, max = 48) {
    const g = new T.InstancedBufferGeometry(), s = new T.IcosahedronGeometry(1, 5); g.attributes.position = s.attributes.position; g.setAttribute('i', this.a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4));
    const M = new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { ...U },
      vertexShader: `attribute vec4 i;varying vec4 k;varying vec3 o,n;uniform float uTime;varying vec3 vRay;void main(){k=i;o=position;vec3 p=position;float w=i.w*3.+uTime;p*=1.+.018*sin(p.y*5.+w*3.)+.014*sin(p.x*6.-w*2.3)+.012*sin(p.z*7.+w*2.7);vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);n=normalize(mat3(instanceMatrix)*position);vRay=transpose(mat3(viewMatrix))*mv.xyz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `${SKY}uniform sampler2D uNoise;uniform float uTime,uGlow,uFog,uSee;varying vec4 k;varying vec3 o,n,vRay;
void main(){vec3 N=normalize(n),V=-normalize(vRay);float nv=clamp(dot(N,V),0.,1.),fr=pow(1.-nv,2.6);
vec3 q=o*.55-V*.35*nv+k.w*7.;float t=uTime*.045;vec2 w=texture2D(uNoise,q.xy*.3+t).rg-.5;float a=texture2D(uNoise,q.xy*.42+w*.35+vec2(t,-t*1.6)).r,b=texture2D(uNoise,q.zy*.5-w*.3-vec2(t*1.3,t)).r;float f=smoothstep(.3,.72,a*.6+b*.5+nv*.12-.04);
vec3 deep,hot,rim;float al=.8;if(k.x<.5){deep=vec3(.2,.018,.006);hot=vec3(1.2,.235,.018);rim=vec3(1.,.42,.14);al=.86;}else if(k.x<1.5){deep=vec3(.03,.05,.035);hot=vec3(.3,.42,.12);rim=vec3(.7,1.,.75);al=.9;}else if(k.x<2.5){deep=vec3(.12,.03,.22);hot=vec3(1.05,.5,1.5);rim=vec3(.9,.6,1.);}else{deep=vec3(.01,.13,.17);hot=vec3(.25,1.05,1.05);rim=vec3(.4,1.,1.);al=.62;}
vec3 c=mix(deep,hot*(.55+uGlow*.75),f*f);c+=hot*pow(nv,3.)*.2*uGlow*(1.+k.x*.1);
float li=max(dot(N,uSun),0.);c*=.62+li*.55;
vec3 ir=.5+.5*cos(6.283*(fr*1.5+a*.7+N.y*.35+vec3(0.,.33,.67)));vec3 R=reflect(-V,N);R.y=abs(R.y);c+=skyCol(R)*(fr*.5+.02)+rim*ir*fr*(.4+uGlow*.5);c+=uSunC*(pow(max(dot(reflect(-V,N),uSun),0.),180.)*9.);c+=hot*pow(max(dot(-V,uSun),0.),3.)*f*.5;
if(k.x>.5&&k.x<1.5){vec2 e=vec2(atan(o.x,o.z)*.5,o.y*.6);float cr=texture2D(uNoise,e*.5).b,edge=smoothstep(.09,.0,abs(cr-.13));c+=vec3(.5,.7,.55)*(1.-smoothstep(.0,.05,cr))*.35+skyCol(R)*.16*step(.3,texture2D(uNoise,floor(e*9.)/9.).a);c=mix(c,hot*3.,edge*k.y);}
if(k.x>1.5&&k.x<2.5){float z=texture2D(uNoise,o.xy*.55+vec2(uTime*.31,k.w)).r,z2=texture2D(uNoise,o.zy*.5-vec2(uTime*.27,k.w)).r;c+=vec3(1.3,1.,1.9)*(smoothstep(.022,.0,abs(z-.5))+smoothstep(.02,.0,abs(z2-.47)))*(1.1+fr);}
c=mix(c,vec3(3.2,2.8,2.3),k.z);al=mix(al,1.,max(fr,f*.8));float d=length(vRay),ff=1.-exp(-pow(d*uFog,1.4));c=mix(c,skyCol(normalize(vRay)),ff);c+=hot*uSee*.55;gl_FragColor=vec4(c*al,al);}` });
    const o = this.mesh = new T.InstancedMesh(g, M, max); o.castShadow = true; o.frustumCulled = false; o.renderOrder = 5; o.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(o); this.max = max; this.list = [];
  }
  draw(l, cam) { // far ones first
    const s = this.list; s.length = 0; for (const o of l) { o.far = (o.x - cam.x) ** 2 + (o.y - cam.y) ** 2 + (o.z - cam.z) ** 2; s.push(o); } s.sort((a, b) => b.far - a.far); const n = Math.min(s.length, this.max);
    for (let i = 0; i < n; i++) { const o = s[i], e = o.land < 0.6 ? Math.exp(-o.land * 8) * Math.cos(o.land * 21) : 0, v = o.vy ? clamp(Math.abs(o.vy) / 60, 0, 0.13) * (1 - Math.exp(-(o.land || 0) * 6)) : 0, y = 1 - e * 0.3 + v, x = 1 / Math.sqrt(y), r = o.r * (o.grow ?? 1); m4.makeScale(r * x, r * y, r * x).setPosition(o.x, o.y - (1 - y) * o.r * (e > 0 ? 1 : 0), o.z); this.mesh.setMatrixAt(i, m4); this.a.setXYZW(i, KIND[o.k], o.k === 'glass' && !o.shell ? 1 : 0, Math.max(0, 1 - o.age * 6) * (o.age >= 0 ? 0.8 : 1), o.seed); }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true;
  }
}

// ---- the harpoon. Drawn with its own lens and in front of everything
const P = { uHand: { value: new T.Matrix4() } };
function near(M) { const old = M.onBeforeCompile; M.onBeforeCompile = s => { old.call(M, s); s.uniforms.uHand = P.uHand; s.vertexShader = s.vertexShader.replace('#include <common>', 'uniform mat4 uHand;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position=uHand*mvPosition;gl_Position.z=gl_Position.z*.04-gl_Position.w*.95;').replace('#include <fog_vertex>', 'vRay=vec3(0.,.01,-.01);'); }; return M; }
const tooth = () => lathe([[0, 0], [0.026, 0.01], [0.034, 0.06], [0.027, 0.16], [0.012, 0.26], [0, 0.32]], 9, { rot: [-Math.PI / 2, 0, 0], col: (x, y) => y < 0.05 ? '#8a7c66' : '#f3ead2' });
export class Hands {
  constructor(cam) {
    const o = this.o = new T.Group(); cam.add(o); const iron = '#3f4144', brass = '#b98c4a', hide = '#3a2f2a', rub = '#26211f', pale = '#cfc3ad';
    const metal = this.metal = near(mat(T.MeshStandardMaterial, { vertexColors: true, metalness: 0.75, roughness: 0.36, envMapIntensity: 0.62 }, { key: 'metal', f: 'vec3 g=texture2D(uNoise,gl_FragCoord.xy*.0019).rgb;roughnessFactor=clamp(roughnessFactor+(g.r-.5)*.35,.08,1.);' })), cloth = this.cloth = near(mat(T.MeshStandardMaterial, { vertexColors: true, metalness: 0, roughness: 0.78, envMapIntensity: 1 }, { key: 'cloth' }));
    const gun = [chunk(0.075, 0.095, 0.34, 0.014, { at: [0, 0, 0], col: iron }), chunk(0.05, 0.035, 0.26, 0.008, { at: [0, 0.06, 0.02], col: brass }), ...[-1, 1].flatMap(s => [cyl(0.009, 0.009, 0.5, 8, { at: [s * 0.031, 0.018, -0.4], rot: [Math.PI / 2, 0, 0], col: '#80766a' }), chunk(0.02, 0.05, 0.05, 0.005, { at: [s * 0.036, 0.015, -0.62], col: brass }), tube([[s * 0.036, 0.015, -0.62], [s * 0.09, 0.03, -0.63], [s * 0.15, 0.032, -0.57], [s * 0.18, 0.03, -0.47]], 0.0085, { col: iron }, 12), tube([[s * 0.18, 0.03, -0.47], [s * 0.09, 0.03, -0.4], [0, 0.032, -0.34]], 0.0025, { col: pale }, 4)]), chunk(0.09, 0.02, 0.03, 0.005, { at: [0, -0.012, -0.5], col: iron }), chunk(0.085, 0.02, 0.03, 0.005, { at: [0, -0.012, -0.3], col: iron }), chunk(0.045, 0.13, 0.055, 0.01, { at: [0, -0.1, 0.09], rot: [-0.3, 0, 0], col: hide }), chunk(0.05, 0.07, 0.16, 0.012, { at: [0, -0.012, 0.24], rot: [-0.1, 0, 0], col: hide }), cyl(0.012, 0.012, 0.13, 6, { at: [0, 0.098, -0.02], rot: [0, 0, Math.PI / 2], col: brass })];
    this.gun = new T.Mesh(glue(gun), metal); o.add(this.gun);
    this.reel = new T.Mesh(glue([cyl(0.052, 0.052, 0.012, 20, { at: [0, -0.024, 0], col: brass }), cyl(0.052, 0.052, 0.012, 20, { at: [0, 0.024, 0], col: brass }), cyl(0.04, 0.04, 0.04, 18, { col: pale }), box(0.075, 0.014, 0.012, { at: [0, 0.034, 0], col: iron }), cyl(0.007, 0.007, 0.03, 6, { at: [0.034, 0.045, 0], col: iron })]), metal); this.reel.position.set(0.062, 0, -0.06); this.reel.rotation.z = -Math.PI / 2; o.add(this.reel);
    this.tip = new T.Group(); this.tip.add(new T.Mesh(glue([put(tooth(), { col: '#efe6cf' }), cyl(0.02, 0.024, 0.05, 8, { at: [0, 0, 0.02], rot: [Math.PI / 2, 0, 0], col: brass })]), cloth)); this.tip.position.set(0, 0.03, -0.52); o.add(this.tip); this.tip2 = this.tip.clone(); this.tip2.scale.setScalar(0.8); o.add(this.tip2);
    // two arms in a stillsuit
    const arm = [], hand = (sx, x, y, z) => { arm.push(put(new T.SphereGeometry(1, 14, 10), { at: [x, y, z], size: [0.042, 0.05, 0.055], col: hide })); for (let i = 0; i < 4; i++) { const f = z - 0.035 + i * 0.023; arm.push(tube([[x + sx * 0.03, y + 0.028, f], [x + sx * -0.005, y + 0.052, f - 0.004], [x - sx * 0.045, y + 0.03, f - 0.004], [x - sx * 0.05, y + 0.0, f]], 0.0135, { col: hide }, 9)); } };
    hand(1, 0.024, -0.105, 0.105); hand(-1, -0.012, -0.075, -0.24); arm.push(tube([[0.04, -0.09, 0.05], [0.02, -0.045, 0.02], [-0.012, -0.04, -0.005]], 0.014, { col: hide }, 8));
    const sleeve = p => { const cu = new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))); arm.push(put(new T.TubeGeometry(cu, 26, 0.05, 12), { col: rub })); for (let i = 1; i < 9; i++) { const c = cu.getPointAt(i / 9.5), d = cu.getTangentAt(i / 9.5), g = new T.TorusGeometry(0.0505, i % 3 ? 0.0045 : 0.0095, 6, 16); g.lookAt(d); arm.push(put(g, { at: [c.x, c.y, c.z], col: i % 3 ? '#3b332f' : '#6d5a48' })); } const u = p.map(q => [q[0], q[1] + 0.053, q[2]]); arm.push(tube(u, 0.0085, { col: '#8d6f4e' }, 24)); };
    sleeve([[0.034, -0.12, 0.13], [0.07, -0.19, 0.27], [0.15, -0.3, 0.55]]); sleeve([[-0.026, -0.095, -0.215], [-0.13, -0.18, -0.06], [-0.34, -0.36, 0.34]]);
    this.arm = new T.Mesh(glue(arm), cloth); o.add(this.arm); for (const m of [this.gun, this.reel, this.arm]) m.frustumCulled = false; o.traverse(x => { x.renderOrder = 8; x.frustumCulled = false; }); this.kick = 0; this.load = 1; this.lag = new T.Vector2(); this.out = 0;
  }
  env(t) { this.metal.envMap = this.cloth.envMap = t; this.metal.needsUpdate = this.cloth.needsUpdate = true; }
  size(a) { const f = 50, h = Math.tan(f / 114.6), t = 0.03 * h; P.uHand.value.makePerspective(-t * a, t * a, t, -t, 0.03, 10); this.tall = a < 1; this.home = a < 1 ? [0.1 + a * 0.05, -0.235, -0.8] : [0.29, -0.27, -0.8]; }
  // where the line leaves the barrel, in world space
  muzzle(cam, out) { this.tip.getWorldPosition(out).applyMatrix4(cam.matrixWorldInverse); out.applyMatrix4(P.uHand.value); out.z = 0.86; return out.unproject(cam); }
  draw(sim, dt, t, dx, dy) {
    const p = sim.p, two = sim.arm === 'twin', busy = sim.arm === 'needle' ? 0 : sim.lines.filter(l => !l.stuck).length, sp = Math.hypot(p.vx, p.vz) / 5; this.kick *= Math.exp(-dt * 11); this.load += ((busy ? 0 : 1) - this.load) * (1 - Math.exp(-dt * (busy ? 40 : 14)));
    this.lag.x += (clamp(dx * 0.8, -0.09, 0.09) - this.lag.x) * Math.min(1, dt * 9); this.lag.y += (clamp(dy * 0.8, -0.07, 0.07) - this.lag.y) * Math.min(1, dt * 9); this.out += ((sim.end === 'dead' ? 1 : 0) - this.out) * dt * 3; const b = p.bob * 1.75, w = sp * 0.013;
    this.o.position.set(this.home[0] + Math.sin(b) * w + this.lag.x * 0.5, this.home[1] - Math.abs(Math.cos(b)) * w + Math.sin(t * 1.3) * 0.003 - this.out * 0.5 - this.lag.y * 0.4, this.home[2] + this.kick * 0.085); this.o.rotation.set(0.045 + this.kick * 0.13 + this.lag.y - this.out, 0.075 + this.lag.x, Math.sin(b) * w * 1.5 - this.lag.x * 0.8);
    this.reel.rotation.x += busy ? dt * 46 : (1 - this.load) * -dt * 60; this.tip.visible = this.load > 0.12; const z = -0.52 + (1 - this.load) * 0.3; this.tip.position.set(two ? -0.016 : 0, 0.03, z); this.tip2.position.set(0.018, 0.034, z); this.tip2.visible = two && this.tip.visible;
  }
}

// ---- lines in the air and needles
export class Lines {
  constructor(scene, hands) {
    this.h = hands; const g = new T.CylinderGeometry(1, 1, 1, 6, 30, true); g.translate(0, 0.5, 0); this.pool = []; const tg = glue([tooth(), tooth().rotateX(0.5).translate(0, 0.03, 0.1).scale(0.5, 0.5, 0.5), tooth().rotateX(-0.5).translate(0, -0.03, 0.1).scale(0.5, 0.5, 0.5)]).scale(1.6, 1.6, 1.6), tm = mat(T.MeshLambertMaterial, { vertexColors: true, emissive: '#6b6250' }, { key: 'plain' });
    for (let i = 0; i < 7; i++) { const u = { uTime: U.uTime, uAge: { value: 0 }, uLen: { value: 1 }, uCol: { value: new T.Vector3() } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'uniform float uTime,uAge,uLen;varying float y;varying vec3 n;void main(){y=position.y;vec4 a=modelMatrix*vec4(0.,position.y,0.,1.);float e=sin(position.y*3.1416)*exp(-uAge*3.)*.16;vec3 o=mat3(modelMatrix)*vec3(position.x,0.,position.z);a.xyz+=vec3(sin(y*uLen*2.+uTime*42.),cos(y*uLen*1.7+uTime*37.),sin(y*uLen*1.4-uTime*40.))*e+o;vec4 v=viewMatrix*a;n=normalize(mat3(viewMatrix)*o);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform vec3 uCol;uniform float uLen,uTime;varying float y;varying vec3 n;void main(){float c=pow(max(n.z,0.),1.5);gl_FragColor=vec4(uCol*(c*c*2.6+c*.5)*(.75+.25*sin(y*uLen*5.-uTime*60.)),1.);}' })); m.frustumCulled = false; m.renderOrder = 6; const k = new T.Mesh(tg, tm); k.frustumCulled = false; scene.add(m, k); this.pool.push({ m, k, u }); }
    this.needles = new T.InstancedMesh(new T.CylinderGeometry(0.012, 0.03, 1.1, 5).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.1, 1.5) }), 20); this.needles.material.onBeforeCompile = s => Object.assign(s.uniforms, U); this.needles.frustumCulled = false; scene.add(this.needles);
  }
  draw(sim, cam) {
    this.pool.forEach((p, i) => { const l = sim.lines[i]; p.m.visible = p.k.visible = !!l; if (!l) return; if (!l.from) l.from = this.h.muzzle(cam, new T.Vector3()); const e = b3.set(l.o[0] + l.d[0] * l.len, l.o[1] + l.d[1] * l.len, l.o[2] + l.d[2] * l.len), d = c3.copy(e).sub(l.from), L = d.length(); d.divideScalar(L); q4.setFromUnitVectors(Y, d); const w = l.stuck ? 0.05 : 0.036; p.m.position.copy(l.from); p.m.quaternion.copy(q4); p.m.scale.set(w, L, w); p.k.position.copy(e); p.k.quaternion.setFromUnitVectors(a3.set(0, 0, -1), d); p.u.uAge.value = l.t; p.u.uLen.value = L; if (l.stuck) p.u.uCol.value.set(0.35, 0.8, 1.5).multiplyScalar(l.wait < 1 ? 0.5 + 0.5 * Math.sin(l.wait * 40) : 1); else p.u.uCol.value.set(1.5, 1.32, 1); });
    const n = Math.min(20, sim.shots.length); for (let i = 0; i < n; i++) { const s = sim.shots[i]; q4.setFromUnitVectors(a3.set(0, 0, -1), b3.set(s.dx, s.dy, s.dz)); m4.compose(c3.set(s.x, s.y - 0.16 * Math.exp(-s.t * 9), s.z), q4, a3.set(1, 1, 1)); this.needles.setMatrixAt(i, m4); } this.needles.count = n; this.needles.instanceMatrix.needsUpdate = true;
  }
}

// ---- thumpers and gifts
export class Things {
  constructor(scene) {
    const m = mat(T.MeshLambertMaterial, { vertexColors: true }, { key: 'plain' }); this.drums = [0, 1].map(() => { const o = new T.Group(); o.add(new T.Mesh(glue([cyl(0.13, 0.17, 0.55, 10, { at: [0, 0.28, 0], col: '#4b4d50' }), cyl(0.19, 0.19, 0.08, 10, { at: [0, 0.56, 0], col: '#b98c4a' }), cyl(0.2, 0.24, 0.07, 10, { at: [0, 0.04, 0], col: '#b98c4a' }), ...[0, 1, 2].map(i => tube([[Math.cos(i * 2.09) * 0.14, 0.3, Math.sin(i * 2.09) * 0.14], [Math.cos(i * 2.09) * 0.4, 0.2, Math.sin(i * 2.09) * 0.4], [Math.cos(i * 2.09) * 0.52, -0.1, Math.sin(i * 2.09) * 0.52]], 0.022, { col: '#5b5148' }, 6))]), m)); const r = o.rod = new T.Mesh(glue([cyl(0.045, 0.045, 1, 8, { at: [0, 0.5, 0], col: '#8b8174' }), cyl(0.12, 0.12, 0.16, 10, { at: [0, 1.02, 0], col: '#4b4d50' })]), m); o.add(r); o.traverse(q => q.castShadow = true); o.visible = false; scene.add(o); return o; });
    // gifts: a disc with a drawing, one texture for all
    const S = 128, K = this.K = ['water', 'shield', 'thumper', 'twin', 'stay', 'needle'], cv = document.createElement('canvas'); cv.width = S * 6; cv.height = S; const x = cv.getContext('2d'); K.forEach((k, i) => { x.save(); x.translate(i * S, 0); x.scale(S / 24, S / 24); x.translate(12, 12); x.scale(0.6, 0.6); x.translate(-12, -12); x.lineWidth = 2.3; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.stroke(new Path2D(ICON[k])); x.restore(); }); const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
    this.items = Array.from({ length: 8 }, () => { const u = { t: { value: t }, i: { value: 0 }, a: { value: 1 }, c: { value: new T.Vector3() }, uTime: U.uTime }, o = new T.Mesh(new T.PlaneGeometry(1.15, 1.15), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D t;uniform float i,a,uTime;uniform vec3 c;varying vec2 v;void main(){vec2 q=v*2.-1.;float d=length(q),s=texture2D(t,vec2((i+v.x)/6.,v.y)).a,r=smoothstep(.07,.02,abs(d-.84)),b=smoothstep(.86,.82,d),h=exp(-max(d-.84,0.)*9.)*step(.84,d)*.5;vec3 k=mix(c*.13,c*.4,smoothstep(-.6,.9,q.y));k=mix(k,vec3(2.2),s);k+=c*(r*2.4+h);float al=max(b*.9,r+h)*a;gl_FragColor=vec4(k,al);}' })); o.renderOrder = 6; o.visible = false; o.frustumCulled = false; scene.add(o); return { o, u }; });
    const mg = new T.IcosahedronGeometry(0.075, 0); this.motes = new T.InstancedMesh(mg, new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.15, 0.2) }), 90); this.motes.material.onBeforeCompile = s => Object.assign(s.uniforms, U); this.motes.frustumCulled = false; scene.add(this.motes);
  }
  draw(sim, t) {
    this.drums.forEach((o, i) => { const d = sim.drums[i]; o.visible = !!d; if (d) { o.position.set(d.x, d.y, d.z); const u = d.beat / 0.62; o.rod.position.y = 0.55 + (d.on ? (u < 0.75 ? smooth(0, 0.75, u) : 1 - (u - 0.75) * 4) * 0.42 : 0); } });
    this.items.forEach(({ o, u }, i) => { const d = sim.items[i]; o.visible = !!d; if (d) { o.position.set(d.x, d.y + Math.sin(t * 2.4 + i) * 0.08, d.z); u.i.value = this.K.indexOf(d.k); u.a.value = d.t > 11 ? 0.55 + 0.45 * Math.sin(d.t * 14) : 1; u.c.value.set(...{ water: [0.3, 0.75, 1], shield: [0.5, 0.75, 1], thumper: [1, 0.72, 0.4], twin: [1, 0.85, 0.6], stay: [0.4, 0.85, 1.1], needle: [1, 0.6, 0.4] }[d.k]); } });
    const n = Math.min(90, sim.motes.length); for (let i = 0; i < n; i++) { const m = sim.motes[i], s = m.t > 13 ? 0.5 + 0.5 * Math.sin(m.t * 18) : 1; m4.makeRotationY(t * 3 + i).scale(a3.setScalar(0.4 + s * 0.6)).setPosition(m.x, m.y + (m.rest ? 0.05 * Math.sin(t * 5 + i) + 0.05 : 0), m.z); this.motes.setMatrixAt(i, m4); } this.motes.count = n; this.motes.instanceMatrix.needsUpdate = true;
  }
}

// ---- the worm
const WR = 3.7, GAP = 1.25;
export class Worm {
  constructor(scene, n = 30) {
    this.n = n; const skin = '#8d7360', dk = '#35251e', M = mat(T.MeshLambertMaterial, { vertexColors: true, side: T.DoubleSide }, { key: 'worm', fp: 'uniform vec3 uSandB,uRockB;', f: `vec2 e=vUv2;vec4 a=texture2D(uNoise,e*vec2(3.,.35)),b=texture2D(uNoise,e*vec2(9.,1.3));float rib=abs(fract(e.x*22.+a.r*.8)-.5)*2.;diffuseColor.rgb*=(.55+b.r*.75)*(.8+.3*smoothstep(0.,.5,rib))*mix(.55,1.,smoothstep(.02,.2,b.b));vec3 wn=(vec4(normal,0.)*viewMatrix).xyz;diffuseColor.rgb=mix(diffuseColor.rgb,uSandB*.95,smoothstep(.35,.95,wn.y+(b.g-.5)*.8)*.6);normal=normalize(normal+(b.rgb-.5)*.7);totalEmissiveRadiance+=diffuseColor.rgb*(uHaze*.3+uMid*.15);totalEmissiveRadiance+=vec3(1.,.28,.04)*vGlow*(.5+.5*sin(uTime*7.));`, vp: 'attribute vec2 e;attribute float glow;varying vec2 vUv2;varying float vGlow;', v: 'vUv2=e;vGlow=glow;' });
    const inner = M.onBeforeCompile; M.onBeforeCompile = s => { inner(s); s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', 'varying vec2 vUv2;varying float vGlow;\n#include <clipping_planes_pars_fragment>'); };
    const prep = (g, gl) => { const p = g.attributes.position, e = new Float32Array(p.count * 2), w = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { let a = Math.atan2(p.getX(i), p.getZ(i)) / TAU + 0.5; const f = i - i % 3; if (g.index === null && i % 3) { const a0 = e[f * 2]; if (a - a0 > 0.5) a -= 1; else if (a0 - a > 0.5) a += 1; } e[i * 2] = a; e[i * 2 + 1] = p.getY(i); w[i] = gl ? gl(p.getX(i), p.getY(i), p.getZ(i)) : 0; } g.setAttribute('e', new T.BufferAttribute(e, 2)); g.setAttribute('glow', new T.BufferAttribute(w, 1)); return g; };
    const col = (x, y, z) => { const r = Math.hypot(x, z); return r < 0.93 ? dk : skin; }, ring = prep(glue([lathe([[0.8, -0.46], [0.9, -0.42], [0.985, -0.22], [1.02, -0.06], [1, 0.1], [0.955, 0.18], [0.88, 0.2]], 40, { col })]));
    this.body = new T.InstancedMesh(ring, M, n); this.body.frustumCulled = false; this.body.castShadow = true; scene.add(this.body);
    const hl = lathe([[0.87, -0.2], [1, -0.1], [1.03, 0.1], [0.96, 0.17], [0.97, 0.22], [1.06, 0.36], [1.08, 0.5], [1, 0.58], [1.02, 0.64], [1.09, 0.82], [1.08, 1], [0.99, 1.13], [0.88, 1.14], [0.8, 1.02], [0.72, 0.7], [0.58, 0.3], [0.4, -0.1], [0.14, -0.4], [0, -0.44]], 48, { col: (x, y, z) => { const r = Math.hypot(x, z); return r < 0.84 && y < 1.1 ? (r < 0.45 ? '#2a0d06' : '#5e2c1e') : r < 0.97 ? '#6b5444' : skin; } }), hp = hl.attributes.position;
    for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), a = Math.atan2(x, z), k = smooth(0.5, 1.1, y), l = Math.pow(Math.abs(Math.cos(a * 1.5)), 0.5); hp.setXYZ(i, x * (1 + k * 0.16 * l - k * 0.06), y + k * (l - 0.55) * 0.42, z * (1 + k * 0.16 * l - k * 0.06)); } hl.computeVertexNormals();
    const teeth = []; for (const [r, y, c, s, t] of [[0.86, 1.02, 46, 0.3, 0.6], [0.78, 0.82, 40, 0.28, 0.75], [0.7, 0.6, 34, 0.24, 0.85], [0.58, 0.32, 26, 0.2, 0.9]]) for (let i = 0; i < c; i++) { const a = (i + (y * 7 % 1)) / c * TAU, l = Math.pow(Math.abs(Math.cos(a * 1.5)), 0.5), k = smooth(0.5, 1.1, y), g = new T.ConeGeometry(0.026, s, 5); g.translate(0, s / 2, 0); teeth.push(put(g, { at: [Math.sin(a) * r * (1 + k * 0.12 * l), y + k * (l - 0.55) * 0.42, Math.cos(a) * r * (1 + k * 0.12 * l)], rot: [-t, a, 0, 'YXZ'], col: '#e9dcc0' })); }
    this.head = new T.Mesh(prep(glue([hl, ...teeth]), (x, y, z) => { const r = Math.hypot(x, z); return r < 0.6 && y < 0.5 ? (0.6 - r) * 2.6 : 0; }), M); this.head.frustumCulled = false; this.head.castShadow = true; scene.add(this.head); this.hide();
  }
  hide() { this.body.visible = this.head.visible = false; }
  // s: how far the head is along the road
  draw(road, s, t, size = 1) {
    this.body.visible = this.head.visible = true; const p = [0, 0, 0], q = [0, 0, 0], R = WR * size, g = GAP * size;
    for (let i = 0; i <= this.n; i++) { const a = s - i * g; road.at(a, p); road.at(a + 0.7, q); a3.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); q4.setFromUnitVectors(Y, a3); const tail = smooth(this.n, this.n * 0.45, i), w = R * (0.25 + 0.75 * tail) * (1 + 0.035 * Math.sin(t * 5 - i * 0.9)); if (!i) { const o = this.head; o.position.set(...p); o.quaternion.copy(q4); o.scale.set(R, R, R); } else { m4.compose(b3.set(...p), q4, c3.set(w, R * 0.92, w)); this.body.setMatrixAt(i - 1, m4); } }
    this.body.instanceMatrix.needsUpdate = true;
  }
}
