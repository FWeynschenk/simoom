// The place: sky, dunes, rocks, the shield fence and what stands on the horizon. Built new for every level.
import { T, U, SKY, SPAN, mat } from './gfx.js';
import { box, cyl, rock, glue, put, chunk, lathe, tube } from './geo.js';
import { TAU, clamp, lerp, smooth, noise, fbm, floor, rng } from './util.js';

const c = h => { const k = new T.Color(h); return new T.Vector3(k.r, k.g, k.b); };
// one light, one air, one ground per region
export const LOOK = [
  { sun: [-0.55, 0.36, -0.75], sunC: [1, 0.7, 0.4], sunI: 5.2, haze: '#f2b679', mid: '#d99f78', top: '#4d7f8c', fog: 0.0052, sky: '#9fb6b4', gnd: '#c77a3c', hemi: 2.1, sandA: '#a5602c', sandB: '#e2a45c', rockA: '#7d4a30', rockB: '#c08256', dust: '#edb876', heat: 1, tint: [1.05, 0.86, 0.96], glow: 0.55, kind: 0, blow: 0.35 },
  { sun: [0.5, 0.8, -0.45], sunC: [1, 0.9, 0.74], sunI: 5, haze: '#f0d9b8', mid: '#a9cdc6', top: '#2f8394', fog: 0.0058, sky: '#b5d6d2', gnd: '#b8643a', hemi: 2.4, sandA: '#b06a3c', sandB: '#e8b987', rockA: '#7c3320', rockB: '#cf6f42', dust: '#f0cba0', heat: 1.2, tint: [0.98, 0.9, 1.06], glow: 0.5, kind: 1, blow: 0.2 },
  { sun: [0.3, 0.3, -0.9], sunC: [1, 0.6, 0.34], sunI: 4.4, haze: '#cf8048', mid: '#96502c', top: '#46241c', fog: 0.0125, sky: '#d0744a', gnd: '#6b2a16', hemi: 1.9, sandA: '#85492a', sandB: '#cf8d58', rockA: '#43241c', rockB: '#86503a', dust: '#dc9058', heat: 0.3, tint: [1, 0.84, 0.92], glow: 0.9, kind: 2, blow: 1 },
  { sun: [-0.42, 0.5, -0.72], sunC: [0.55, 0.78, 1], sunI: 2.5, haze: '#3f7f8f', mid: '#1c4a68', top: '#0a1838', fog: 0.0062, sky: '#4d86a8', gnd: '#2a3f58', hemi: 1.35, sandA: '#5d6470', sandB: '#a9aaa6', rockA: '#2f3a4c', rockB: '#66707a', dust: '#86a6b0', heat: 0, tint: [0.75, 0.9, 1.25], glow: 1.5, kind: 3, blow: 0.3 },
];

// dunes: a long climb, a sharp crest, a steep fall
function dune(x, z, L, a, s) { const u = (x * Math.cos(a) + z * Math.sin(a)) / L + (fbm(x / L * 0.42 + s, z / L * 0.42 - s, 3) - 0.5) * 2.6, f = u - Math.floor(u); return f < 0.7 ? Math.pow(f / 0.7, 1.35) : 0.5 + 0.5 * Math.cos((f - 0.7) / 0.3 * Math.PI); }
export function land(x, z, R, kind) {
  const d = Math.hypot(x, z), e = smooth(R + 1.5, R + 26, d), far = smooth(90, 420, d); if (e <= 0) return floor(x, z);
  const big = kind === 1 ? 0.45 : 1, n = noise(x / 90 + 7, z / 90);
  return floor(x, z) * (1 - e) + e * big * (dune(x, z, 46, 0.7, 3) * (3.4 + n * 6) + dune(x, z, 150, 0.35, 9) * (4 + far * 26) - 1 + far * 10 * n);
}

const DYN = `uniform vec4 uPit,uRidge;uniform float uRidgeA,uTime;varying float vRid;
float dyn(vec2 p){float d=length(p-uPit.xy)/uPit.z,y=-uPit.w*exp(-d*d*2.2)+uPit.w*.16*exp(-pow((d-1.35)*2.6,2.));vec2 a=uRidge.xy,b=uRidge.zw-a;float t=clamp(dot(p-a,b)/max(dot(b,b),.001),0.,1.),e=length(p-a-b*t);float w=2.6+t*2.;return y+uRidgeA*(1.-t*.75)*exp(-e*e/(w*w));}`;

function sand() {
  return mat(T.MeshLambertMaterial, {}, { key: 'sand', vp: DYN, v: 'vec2 wp=position.xz;float dy=dyn(wp);transformed.y+=dy;vRid=dy;', end: 'vNormal=normalize(normalMatrix*normalize(vec3(normal.x-(dyn(wp+vec2(.3,0.))-dy)/.3*normal.y,normal.y,normal.z-(dyn(wp+vec2(0.,.3))-dy)/.3*normal.y)));',
    fp: `uniform sampler2D uStamp;uniform vec3 uSandA,uSandB;uniform vec2 uWind;uniform float uDust;uniform vec4 uPit;varying float vRid;`,
    f: `vec3 wp=vRay+cameraPosition,wn=normalize((vec4(normal,0.)*viewMatrix).xyz);vec2 p=wp.xz;float dist=length(vRay);
vec4 n0=texture2D(uNoise,p*.013),n1=texture2D(uNoise,p*.09),n2=texture2D(uNoise,p*.71);vec2 wd=uWind;
float ph=dot(p,wd)*9.+n0.r*42.+n1.r*7.,fw=fwidth(ph),am=(1.-smoothstep(.7,2.4,fw))*(.35+.65*smoothstep(.35,.6,n1.g+n0.g-.5));float rp=cos(ph+.7*sin(ph));
float ph2=dot(p,vec2(-wd.y,wd.x)*.35+wd)*1.15+n0.g*9.,a2=1.-smoothstep(.7,2.4,fwidth(ph2));
vec2 gr=wd*(rp*.34*am+cos(ph2)*.075*a2)+(n2.rg-.5)*.34*exp(-dist*.05);
vec2 su=p/${(SPAN * 2).toFixed(1)}+.5;su.y=1.-su.y;vec3 sp=vec3(0.);if(all(greaterThan(su,vec2(.004)))&&all(lessThan(su,vec2(.996)))){float e=1./512.;sp=texture2D(uStamp,su).rgb;gr=gr*(1.-clamp(abs(sp.r)*1.6,0.,.75));gr+=vec2(texture2D(uStamp,su+vec2(e,0.)).r-texture2D(uStamp,su-vec2(e,0.)).r,texture2D(uStamp,su-vec2(0.,e)).r-texture2D(uStamp,su+vec2(0.,e)).r)*2.1;}
wn=normalize(wn-vec3(gr.x,0.,gr.y)*wn.y);normal=normalize((viewMatrix*vec4(wn,0.)).xyz);
float k=n0.r*.55+n1.r*.35+rp*.07*am+wn.y*.25-.05;vec3 sc=mix(uSandA,uSandB,smoothstep(.3,.95,k));sc*=1.+min(sp.r,0.)*.32;
sc=mix(sc,vec3(.62,.13,.02)*(.7+n2.r*.6),clamp(sp.g,0.,.85));
float st=texture2D(uNoise,vec2(dot(p,wd)*.035-uTime*.21,dot(p,vec2(-wd.y,wd.x))*.22+uTime*.012)).r*texture2D(uNoise,vec2(dot(p,wd)*.012-uTime*.12,dot(p,vec2(-wd.y,wd.x))*.05)).g;
sc=mix(sc,uSandB*1.25,smoothstep(.27,.5,st)*uDust*smoothstep(2.,14.,dist));
if(vRid<-.4)sc*=mix(1.,.35,clamp(-vRid*.18,0.,1.));
diffuseColor.rgb=sc;
float gl=step(.985,texture2D(uNoise,p*3.7).a)*exp(-dist*.09)*pow(max(dot(normalize(reflect(vRay,wn)+(n2.rgb-.5)*1.4),uSun),0.),4.);totalEmissiveRadiance+=gl*uSunC*(1.2+sp.g*vec3(6.,1.5,.2));` });
}
export const rockMat = (o = {}) => mat(T.MeshLambertMaterial, { vertexColors: true, ...o }, { key: 'rock', fp: 'uniform vec3 uRockA,uRockB,uSandB;', f: `vec3 wp=vRay+cameraPosition,wn=normalize((vec4(normal,0.)*viewMatrix).xyz),aw=pow(abs(wn),vec3(4.));aw/=aw.x+aw.y+aw.z;
vec4 a=texture2D(uNoise,wp.zy*.11)*aw.x+texture2D(uNoise,wp.xz*.11)*aw.y+texture2D(uNoise,wp.xy*.11)*aw.z,b=texture2D(uNoise,wp.zy*.53)*aw.x+texture2D(uNoise,wp.xz*.53)*aw.y+texture2D(uNoise,wp.xy*.53)*aw.z;
float la=wp.y*1.15+a.r*3.4,s1=smoothstep(.25,.75,abs(fract(la*.5)-.5)*2.),s2=abs(fract(la*1.7)-.5)*2.;vec3 rc=mix(uRockA,uRockB,s1*.55+a.g*.5+s2*.14-.1);rc*=.72+b.r*.62;rc*=mix(.6,1.,smoothstep(.02,.16,a.b))*mix(.8,1.,smoothstep(.05,.3,b.b));
rc=mix(rc,uSandB*.92,smoothstep(.55,.9,wn.y+(b.g-.5)*.5)*.85);diffuseColor.rgb*=rc;
wn=normalize(wn+(b.rgb-.5)*.75+vec3(0.,(s2-.5)*.25,0.));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);` });

const skyMat = () => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U, uKind: { value: 0 }, uFlash: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `${SKY}uniform sampler2D uNoise;uniform float uTime,uFlash;uniform int uKind;varying vec3 d;
vec4 disc(vec3 d,vec3 c,float r,vec3 lit){float a=dot(d,c);if(a<0.)return vec4(0.);vec3 u=normalize(cross(vec3(0.,1.,0.),c)),v=cross(c,u);vec2 q=vec2(dot(d,u),dot(d,v))/r;float l=length(q);if(l>1.06)return vec4(0.);vec3 n=vec3(q,sqrt(max(0.,1.-l*l)));float s=smoothstep(-.12,.55,dot(n,lit));vec2 w=q*.17+c.xy;return vec4(vec3(s*(.62+texture2D(uNoise,w).r*.55)*(.75+.3*smoothstep(.0,.2,texture2D(uNoise,w*1.7).b))),1.-smoothstep(.985,1.03,l));}
void main(){vec3 n=normalize(d);vec3 c=skyCol(n);float s=max(dot(n,uSun),0.);
if(uKind<2){c+=uSunC*smoothstep(.99935,.9996,s)*22.+uSunC*pow(s,900.)*2.;vec4 m=disc(n,normalize(vec3(.62,.42,-.66)),.075,normalize(vec3(-.8,.25,.5)));c=mix(c,c*.8+m.rgb*uHaze*.75,m.a*.55);float q=max(n.y,.03);vec2 w=n.xz/q;float ci=texture2D(uNoise,w*vec2(.05,.018)+uTime*.0006).r*texture2D(uNoise,w*vec2(.021,.06)).g;c=mix(c,uHaze*1.25+uSunC*.12,smoothstep(.24,.52,ci)*.45*smoothstep(.03,.25,n.y));}
else if(uKind==2){c+=uSunC*smoothstep(.9975,.9995,s)*2.2;float a=atan(n.x,-n.z),y=max(n.y,0.);float w=texture2D(uNoise,vec2(a*.45-uTime*.006,y*.7+uTime*.004)).r*.6+texture2D(uNoise,vec2(a*1.6-uTime*.02,y*2.+uTime*.01)).g*.4;float wall=smoothstep(.62,.18,y+(w-.5)*.42);c=mix(c,mix(uHaze*.38,uHaze*1.05,smoothstep(.3,.72,w)),wall*.8);c+=vec3(1.,.72,.62)*uFlash*wall*pow(w,3.)*5.;}
else{vec2 g=n.xz/(abs(n.y)+.35);float st=texture2D(uNoise,g*.9).a*texture2D(uNoise,g*.9+.37).a;c+=vec3(.8,.9,1.)*smoothstep(.93,1.,st)*smoothstep(.05,.4,n.y)*1.6;c+=vec3(.16,.2,.34)*pow(texture2D(uNoise,g*vec2(.12,.05)+.2).r,3.)*smoothstep(.1,.5,n.y);
vec4 m=disc(n,uSun,.105,normalize(vec3(.35,.3,.85)));c=mix(c,m.rgb*vec3(1.5,1.72,1.9),m.a);m=disc(n,normalize(vec3(.34,.33,-.88)),.05,normalize(vec3(-.75,.35,.45)));c=mix(c,m.rgb*vec3(1.9,1.35,1.)*.9+c*.15,m.a);}
gl_FragColor=vec4(c,1.);}` });

const fenceMat = () => new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: U.uTime, uNoise: U.uNoise, uSee: U.uSee, uHits: { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, 0, 9)) }, uMe: { value: new T.Vector3() } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: `uniform vec4 uHits[6];uniform vec3 uMe;uniform float uTime;uniform sampler2D uNoise;varying vec3 w;void main(){float a=0.;for(int i=0;i<6;i++){float t=uHits[i].w;if(t<1.1){float d=distance(w,uHits[i].xyz),e=t*7.;a+=(exp(-pow((d-e)*1.5,2.))*.9+exp(-d*d*.5)*exp(-t*5.)*1.6)*(1.-t/1.1);}}
float n=texture2D(uNoise,vec2(atan(w.x,w.z)*3.,w.y*.12-uTime*.05)).r;a*=.5+n;a+=exp(-max(w.y,0.)*2.4)*.1*(.5+n)+smoothstep(4.,.6,distance(w.xz,uMe.xz))*.3*n*exp(-max(w.y-1.,0.)*.5);gl_FragColor=vec4(vec3(.42,.72,1.)*a,1.);}` });

const dark = '#4a4038', steel = '#6e6156';
function crawler() { // a spice harvester that did not get away
  const l = [chunk(14, 9, 38, 1.6, { at: [0, 9, 0], col: steel }), chunk(18, 4, 30, 1, { at: [0, 5, 2], col: dark }), chunk(9, 6, 9, 1.2, { at: [0, 15, -10], col: steel }), box(7, 1.6, 0.6, { at: [0, 16, -14.7], col: '#1c1512' }), cyl(1.5, 1.8, 12, 9, { at: [3.6, 18, 9], col: dark }), cyl(1.1, 1.4, 9, 9, { at: [-3.6, 17, 11], col: dark }), chunk(16, 5, 7, 1, { at: [0, 4, -23], rot: [0.35, 0, 0], col: dark })];
  for (const s of [-1, 1]) { l.push(chunk(4.5, 7, 34, 2.2, { at: [s * 10.5, 3.5, 1], col: '#332a26' })); for (let i = 0; i < 6; i++) l.push(box(5, 0.7, 1.4, { at: [s * 10.5, 7.2, -13 + i * 5.6], col: steel })); for (let i = 0; i < 5; i++) l.push(box(0.6, 7, 1, { at: [s * 7.2, 9, -14 + i * 7], col: dark })); }
  return glue(l);
}
function city() { // a wall of a city, cut from one block
  const l = [], r = rng(8); const slab = (x, z, w, h, d, t = 0.12) => { const g = new T.CylinderGeometry(0.7071 * (1 - t), 0.7071, 1, 4, 1); g.rotateY(Math.PI / 4); l.push(put(g, { at: [x, h / 2 - 6, z], size: [w, h, d], flat: true, col: '#fff' })); };
  slab(0, 0, 80, 62, 40); slab(-62, 6, 52, 40, 36); slab(66, 4, 58, 47, 38); slab(-24, 10, 22, 84, 24, 0.2); slab(30, 14, 16, 74, 20, 0.2); slab(0, 24, 30, 24, 14, 0.08);
  for (let i = 0; i < 46; i++) { const x = -84 + r() * 172; l.push(box(0.8, 3 + r() * 9, 1.4, { at: [x, 8 + r() * 26, 22.5 + r()], col: '#2a1712' })); } l.push(box(9, 17, 3, { at: [0, 2, 31.4], col: '#1d0f0c' })); return glue(l);
}
function ribs() { const l = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const h = 15 + 9 * Math.sin((i + 1) / 10 * Math.PI), p = []; for (let k = 0; k <= 8; k++) { const t = k / 8; p.push([s * (Math.sin(t * 2.5) * h * 0.55 + 1), -4 + t * h * 1.15 - t * t * t * h * 0.16, i * 7 + t * t * 3]); } const g = new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), 14, 1, 7), P = g.attributes.position; for (let v = 0; v < P.count; v++) { const ring = Math.floor(v / 8), t = ring / 14, q = new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))).getPointAt(t), w = 1.15 - t * 0.95; P.setXYZ(v, q.x + (P.getX(v) - q.x) * w, q.y + (P.getY(v) - q.y) * w, q.z + (P.getZ(v) - q.z) * w); } g.computeVertexNormals(); l.push(put(g, { col: '#fff' })); } return glue(l); }
function thopter() { return glue([put(new T.SphereGeometry(1, 12, 9), { size: [1.1, 1, 2.6], col: '#4b4540' }), put(new T.SphereGeometry(0.8, 10, 8), { at: [0, 0.3, -1.9], size: [0.95, 0.8, 1.1], col: '#241f22' }), cyl(0.42, 0.14, 5.4, 8, { at: [0, 0.35, 4.6], rot: [Math.PI / 2, 0, 0], col: '#4b4540' }), box(2.4, 0.12, 0.8, { at: [0, 0.5, 7], col: '#5c534b' }), ...[-1, 1].map(s => tube([[s * 0.7, -0.6, -0.7], [s * 1.2, -1.5, -0.9], [s * 1.3, -1.7, -1.8]], 0.1, { col: '#332c28' }, 6))]); }

export class World {
  constructor(gfx) { this.g = gfx; this.root = null; this.sky = new T.Mesh(new T.SphereGeometry(900, 32, 20), skyMat()); this.sky.renderOrder = -9; this.sky.frustumCulled = false; gfx.scene.add(this.sky); this.sandM = sand(); this.rockM = rockMat(); this.fm = fenceMat(); this.hi = 0; this.pm = new T.PMREMGenerator(gfx.r); this.kind = -1; }
  look(k) {
    const L = this.L = LOOK[k], g = this.g, s = new T.Vector3(...L.sun).normalize(); U.uSun.value.copy(s); U.uSunC.value.set(...L.sunC).multiplyScalar(k === 3 ? 0.5 : 1); U.uHaze.value.copy(c(L.haze)); U.uMid.value.copy(c(L.mid)); U.uTop.value.copy(c(L.top)); U.uFog.value = L.fog; U.uGlow.value = L.glow; U.uDust.value = L.blow; U.uSandA.value.copy(c(L.sandA)); U.uSandB.value.copy(c(L.sandB)); U.uRockA.value.copy(c(L.rockA)); U.uRockB.value.copy(c(L.rockB)); U.uWind.value.set(0.92, 0.39);
    g.sun.color.setRGB(...L.sunC); g.sun.intensity = L.sunI; g.sun.position.copy(s).multiplyScalar(60); g.hemi.color.set(L.sky); g.hemi.groundColor.set(L.gnd); g.hemi.intensity = L.hemi; g.fin.uniforms.uHeat.value = L.heat; g.fin.uniforms.uTint.value.set(...L.tint); this.sky.material.uniforms.uKind.value = L.kind; this.dust = c(L.dust);
    if (this.kind !== k) { this.kind = k; const sc = new T.Scene(), m = this.sky.clone(); sc.add(m); this.env?.dispose(); this.env = this.pm.fromScene(sc, 0.03, 0.1, 1000); this.onEnv?.(this.env.texture); }
  }
  build(sim, k) {
    this.look(k); const g = this.g, R = sim.R, root = new T.Group(), L = this.L; if (this.root) { g.scene.remove(this.root); this.root.traverse(o => o.geometry?.dispose()); } this.root = root; g.scene.add(root); this.R = R; g.wipe();
    const cam = g.sun.shadow.camera, e = R + 2.5; cam.left = -e; cam.right = e; cam.top = e; cam.bottom = -e; cam.near = 5; cam.far = 130; cam.updateProjectionMatrix();
    // ground: rings that grow with the distance
    const N = 144, rs = [0.01]; while (rs.at(-1) < R + 2) rs.push(rs.at(-1) + 0.36); while (rs.at(-1) < 900) rs.push(rs.at(-1) * 1.045 + 0.1); const pos = new Float32Array(rs.length * N * 3), ix = []; let q = 0;
    rs.forEach((r, j) => { for (let i = 0; i < N; i++) { const a = i / N * TAU + (j % 2) * 0.5 / N * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; pos[q++] = x; pos[q++] = land(x, z, R, k); pos[q++] = z; if (j) { const a0 = (j - 1) * N + i, a1 = (j - 1) * N + (i + 1) % N, b0 = j * N + i, b1 = j * N + (i + 1) % N; if (j % 2) ix.push(a0, a1, b0, a1, b1, b0); else ix.push(a0, b1, b0, a0, a1, b1); } } });
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setIndex(ix); G.computeVertexNormals(); const sm = new T.Mesh(G, this.sandM); sm.receiveShadow = true; sm.frustumCulled = false; root.add(sm);
    // rocks
    const rk = [], rnd = rng(sim.level.index * 31 + 7 >>> 0), near = [];
    for (const o of sim.rocks) { const s = rnd() * 1e6; if (o.tall) near.push(rock(o.r * 1.04, o.h, o.r * 1.04, s, { at: [o.x, 0, o.z], taper: 0.12, rows: 12, sides: 10, sink: 1 })); else near.push(rock(o.r * 1.06, o.h + 0.03, o.r * 1.06, s, { at: [o.x, 0, o.z], top: 0, taper: 0.06, rows: 2, sides: 13, sink: 1.2, steps: 0.03 })); }
    if (k === 1) { for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, sun = Math.abs(Math.atan2(Math.sin(a - 0.0), Math.cos(a - 0.0))), front = Math.abs(Math.atan2(Math.sin(a + 1.5708), Math.cos(a + 1.5708))); if (front < 0.42) continue; const d = R + 13 + rnd() * 9, h = 20 + rnd() * 24 + (sun > 2 ? 10 : 0); rk.push(rock(5 + rnd() * 3.5, h, 5 + rnd() * 3.5, rnd() * 1e6, { at: [Math.cos(a) * d, 0, Math.sin(a) * d], rot: rnd() * 6, rows: 13, taper: 0.14 })); } }
    else for (let i = 0; i < 13; i++) { const a = rnd() * TAU, d = R + 6 + rnd() * 30, h = 2 + rnd() * rnd() * 9; rk.push(rock(1.5 + rnd() * 3, h, 1.5 + rnd() * 3, rnd() * 1e6, { at: [Math.cos(a) * d, land(Math.cos(a) * d, Math.sin(a) * d, R, k), Math.sin(a) * d], rot: rnd() * 6, taper: 0.4 })); }
    for (let i = 0; i < 16; i++) { const a = rnd() * TAU, d = 230 + rnd() * 380, h = 45 + rnd() * rnd() * 130; rk.push(rock(30 + rnd() * 55, h, 26 + rnd() * 40, rnd() * 1e6, { at: [Math.cos(a) * d, 0, Math.sin(a) * d], rot: rnd() * 6, taper: 0.25, top: 0.5, sink: 20, rows: 10 })); }
    const add = (g, m, x, z, y = 0, ry = 0, rz = 0, rx = 0) => { const o = new T.Mesh(g, m); o.position.set(x, land(x, z, R, k) + y, z); o.rotation.set(rx, ry, rz); root.add(o); return o; };
    const r1 = new T.Mesh(glue(near.length ? near : [rock(1, 1, 1, 1, { at: [0, -30, 0] })]), this.rockM); r1.castShadow = r1.receiveShadow = true; root.add(r1); root.add(new T.Mesh(glue(rk), this.rockM));
    if (k === 0) add(crawler(), this.rockM, -52, -64, -5, 0.9, 0.2, -0.08); if (k === 1) add(city(), this.rockM, 6, -132, 0, 0.06); if (k === 2) add(crawler(), this.rockM, 34, -44, -6, -0.7, -0.24, 0.1); if (k === 3) add(ribs(), this.rockM, 30, -96, -2, -0.5);
    // the fence of the arena
    const f = this.fence = new T.Mesh(new T.CylinderGeometry(R + 0.1, R + 0.1, 11, 72, 1, true), this.fm); f.position.y = 5; f.renderOrder = 4; root.add(f); const P = 12, py = new T.InstancedMesh(glue([put(new T.CylinderGeometry(0.1, 0.24, 3.4, 4), { at: [0, 1.4, 0], flat: true, col: '#5a4a42' }), box(0.5, 0.5, 0.5, { at: [0, 0.1, 0], col: '#3d322e' }), put(new T.OctahedronGeometry(0.17), { at: [0, 3.35, 0], flat: true, col: '#d8f0ff' })]), this.rockM, P), m = new T.Matrix4();
    for (let i = 0; i < P; i++) { const a = (i + 0.5) / P * TAU, x = Math.cos(a) * (R + 0.35), z = Math.sin(a) * (R + 0.35); m.makeRotationY(-a).setPosition(x, land(x, z, R, k), z); py.setMatrixAt(i, m); } py.castShadow = true; root.add(py);
    this.fly = null; if (k < 2) { const t = this.fly = new T.Group(), M = mat(T.MeshLambertMaterial, { vertexColors: true }, { key: 'plain' }), w = mat(T.MeshLambertMaterial, { color: '#8d7f73', side: T.DoubleSide, transparent: true, opacity: 0.55 }, { key: 'plain' }); t.add(new T.Mesh(thopter(), M)); t.wings = []; for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, g = new T.PlaneGeometry(7, 0.75, 4, 1); g.rotateX(-Math.PI / 2); g.translate(s * 4.2, 0, 0); const o = new T.Mesh(g, w); o.position.set(0, 0.8, -1.2 + Math.floor(i / 2) * 1.1); o.rotation.y = s * (0.35 - Math.floor(i / 2) * 0.35); o.s = s; t.wings.push(o); t.add(o); } root.add(t); }
    this.flashT = 4;
  }
  touch(x, y, z) { this.fm.uniforms.uHits.value[this.hi = (this.hi + 1) % 6].set(x, y, z, 0); }
  // dt runs with the world, t is the clock of the picture
  update(dt, t, cam) {
    U.uTime.value = t; this.sky.position.copy(cam.position); for (const h of this.fm.uniforms.uHits.value) h.w += dt; this.fm.uniforms.uMe.value.copy(cam.position); const f = this.sky.material.uniforms.uFlash; f.value *= Math.exp(-dt * 7); let bolt = false;
    if (this.kind === 2 && (this.flashT -= dt) < 0) { this.flashT = this.twice ? 5 + Math.random() * 9 : 0.13; this.twice = !this.twice; f.value = 0.6 + Math.random() * 0.6; bolt = this.twice; }
    if (this.fly) { const a = t * 0.075 + 2.4, o = this.fly, r = 74; o.position.set(Math.cos(a) * r, 26 + Math.sin(t * 0.4) * 3, Math.sin(a) * r - 24); o.rotation.set(0.05, -a + Math.PI, 0.18, 'YXZ'); for (const w of o.wings) w.rotation.z = w.s * Math.sin(t * 46 + w.position.z * 3) * 0.42; }
    return bolt;
  }
}
