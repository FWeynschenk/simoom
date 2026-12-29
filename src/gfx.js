// Renderer, shared uniforms, sky, sand memory (craters, steps, spice) and the last pass over the picture.
import * as T from '../vendor/three.module.min.js';
import { clamp } from './util.js';
export { T };
export const SPAN = 22; // half the size of the area where the sand remembers

const v3 = () => ({ value: new T.Vector3() });
export const U = {
  uTime: { value: 0 }, uSun: v3(), uSunC: v3(), uHaze: v3(), uMid: v3(), uTop: v3(), uFog: { value: 0.006 }, uGlow: { value: 1 }, uSee: { value: 0 },
  uNoise: { value: null }, uStamp: { value: null }, uWind: { value: new T.Vector2(1, 0) }, uPit: { value: new T.Vector4(0, 0, 4, 0) }, uRidge: { value: new T.Vector4() }, uRidgeA: { value: 0 },
  uSandA: v3(), uSandB: v3(), uRockA: v3(), uRockB: v3(), uDust: { value: 0 },
};
export const SKY = `uniform vec3 uSun,uSunC,uHaze,uMid,uTop;
vec3 skyCol(vec3 d){float h=max(d.y,0.);vec3 c=mix(uHaze,uMid,1.-exp(-h*5.));c=mix(c,uTop,smoothstep(.12,.85,h));float s=max(dot(d,uSun),0.);return c+uSunC*(pow(s,5.)*.07+pow(s,40.)*.16);}`;
// All haze takes the colour of the sky behind it, so far things sink into the light
T.ShaderChunk.fog_pars_vertex = 'varying vec3 vRay;';
T.ShaderChunk.fog_vertex = 'vRay=transpose(mat3(viewMatrix))*mvPosition.xyz;';
T.ShaderChunk.fog_pars_fragment = `varying vec3 vRay;uniform float uFog,uTime,uGlow,uSee;uniform sampler2D uNoise;${SKY}`;
T.ShaderChunk.fog_fragment = `{float fd=length(vRay);vec3 fr=vRay/fd;float ff=1.-exp(-pow(fd*uFog,1.4));ff*=1.-.5*clamp(fr.y*2.5,0.,1.);gl_FragColor.rgb=mix(gl_FragColor.rgb,skyCol(normalize(vec3(fr.x,max(fr.y,.015),fr.z))),ff);}`;

// a normal three.js material with the haze and a piece of own shader in it
export function mat(Kind, params, { vp = '', v = '', fp = '', f = '', end = '', key = '' } = {}) {
  const m = new Kind(params);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vp).replace('#include <fog_vertex>', '#include <fog_vertex>\n' + end);
    if (v) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + v);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + fp).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + f);
  };
  m.customProgramCacheKey = () => key + v.length + f.length + end.length; return m;
}

// tiles in both directions. r: soft, g: finer, b: cracks, a: grain
function noiseTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), lat = {}, r = (p, i, j, s) => { const k = lat[p + s] ??= Float32Array.from({ length: p * p }, () => Math.random()); return k[(j % p + p) % p * p + (i % p + p) % p]; };
  const val = (x, y, p, s) => { x *= p; y *= p; const i = Math.floor(x), j = Math.floor(y); let u = x - i, w = y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); return (r(p, i, j, s) * (1 - u) + r(p, i + 1, j, s) * u) * (1 - w) + (r(p, i, j + 1, s) * (1 - u) + r(p, i + 1, j + 1, s) * u) * w; };
  const cell = (x, y, p) => { x *= p; y *= p; const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let w = -1; w < 2; w++) { const e = Math.hypot(i + q + r(p, i + q, j + w, 'cx') - x, j + w + r(p, i + q, j + w, 'cy') - y); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return b - a; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, k = (j * N + i) * 4; d[k] = 255 * (val(x, y, 4, 0) * 0.5 + val(x, y, 8, 0) * 0.27 + val(x, y, 16, 0) * 0.15 + val(x, y, 32, 0) * 0.08); d[k + 1] = 255 * (val(x, y, 16, 1) * 0.45 + val(x, y, 32, 1) * 0.3 + val(x, y, 64, 1) * 0.25); d[k + 2] = 255 * Math.min(1, cell(x, y, 9) * 1.6); d[k + 3] = Math.random() * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const FULL = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (f, u = {}, o = {}) => new T.ShaderMaterial({ vertexShader: FULL, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.Camera(); quad.frustumCulled = false; qs.add(quad);

export class Gfx {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); r.autoClear = false; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(70, 1, 0.08, 1400); this.cam.rotation.order = 'YXZ'; this.scene.add(this.cam);
    U.uNoise.value = noiseTexture();
    const sun = this.sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3; this.scene.add(sun, sun.target); this.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1); this.scene.add(this.hemi);
    const half = { type: T.HalfFloatType, depthBuffer: false };
    this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); this.b = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, half));
    // sand memory
    this.st = new T.WebGLRenderTarget(512, 512, half); U.uStamp.value = this.st.texture; this.stN = 0; this.stFresh = true; const M = 48, g = this.stG = new T.InstancedBufferGeometry(); g.index = quad.geometry.index; g.attributes.position = quad.geometry.attributes.position; g.setAttribute('a', this.stA = new T.InstancedBufferAttribute(new Float32Array(M * 4), 4)); g.setAttribute('b', this.stB = new T.InstancedBufferAttribute(new Float32Array(M * 3), 3));
    const sm = new T.ShaderMaterial({ depthTest: false, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { uNoise: U.uNoise },
      vertexShader: `attribute vec4 a;attribute vec3 b;varying vec2 q;varying vec3 k;varying vec2 w;void main(){q=position.xy;k=b;float c=cos(a.w),s=sin(a.w);vec2 p=vec2(q.x*(b.x>.5&&b.x<1.5?.42:1.),q.y)*a.z;p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)+a.xy;w=p;gl_Position=vec4(p/${SPAN.toFixed(1)},0.,1.);}`,
      fragmentShader: `uniform sampler2D uNoise;varying vec2 q;varying vec3 k;varying vec2 w;void main(){float d=length(q),h=0.,s=0.,n=texture2D(uNoise,w*.23).g;if(k.x<.5){float e=d+(n-.5)*.35;h=(-smoothstep(.62,.0,e)*.8+exp(-pow((e-.7)*6.,2.))*.5)*smoothstep(1.,.85,d);}else if(k.x<1.5)h=-smoothstep(1.,.45,d);else s=smoothstep(1.,.1,d+(n-.5)*1.1);gl_FragColor=vec4(h*k.y,s*k.z,0.,1.);}` });
    this.stS = new T.Scene(); const sMesh = new T.Mesh(g, sm); sMesh.frustumCulled = false; this.stS.add(sMesh);
    this.fade = pass('void main(){gl_FragColor=vec4(0.,0.,0.,1.);}', {}, { blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.ConstantAlphaFactor, blendAlpha: 0.985, transparent: true });
    // bloom and the last pass
    this.down = pass('uniform sampler2D t;uniform vec2 px;uniform float cut;varying vec2 vUv;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 s=texture2D(t,vUv+px*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.)).rgb;float l=max(s.r,max(s.g,s.b));c+=min(s,vec3(12.))*(cut>0.?smoothstep(cut,cut*2.6,l):1.);}gl_FragColor=vec4(c*.25,1.);}', { t: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } });
    this.up = pass('uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 o=vec2(cos(a),sin(a));c+=texture2D(t,vUv+px*o*1.4).rgb*2.+texture2D(t,vUv+px*(o+vec2(-o.y,o.x))).rgb;}gl_FragColor=vec4(c/16.,1.);}', { t: this.down.uniforms.t, px: this.down.uniforms.px }, { blending: T.AdditiveBlending, transparent: true });
    this.fin = pass(`uniform sampler2D t,b,uNoise;uniform float uTime,uSee,uHurt,uHeat,uHor,uAsp,uDim,uLow;uniform vec3 uTint;varying vec2 vUv;
vec3 film(vec3 x){x*=.62;return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv,c=u-.5;float r=length(c*vec2(min(uAsp,1.),min(1./uAsp,1.)))*1.55;
float m=exp(-pow((u.y-uHor)*11.,2.))*uHeat;u+=(texture2D(uNoise,vec2(u.x*uAsp*1.6,u.y*3.-uTime*.32)).rg-.5)*m*.011;u+=c*uSee*-.05*r*r;
vec3 s;if(uSee>.01||uHurt>.01){float k=(uSee*.006+uHurt*.014)*r;s=vec3(texture2D(t,u+c*k).r,texture2D(t,u).g,texture2D(t,u-c*k).b);}else s=texture2D(t,u).rgb;
s+=texture2D(b,u).rgb*mix(.13,.24,uSee);float l=dot(s,vec3(.3,.55,.15));
float hi=max(s.r,max(s.g,s.b)),lo=min(s.r,min(s.g,s.b)),keep=(hi-lo)/(hi+.001)*smoothstep(.7,1.35,hi);s=mix(s,mix(vec3(.08,.3,.95),vec3(.62,.95,1.5),smoothstep(0.,1.1,l))*(l*1.3+.012),uSee*.8*(1.-keep));
s*=mix(vec3(1.),uTint,smoothstep(.9,.0,l)*.6);s*=1.-.5*smoothstep(.45,1.25,r);s=mix(s,vec3(l*.5+.04,.012,.004),clamp(uHurt*smoothstep(.15,1.,r)+uLow*smoothstep(.55,1.15,r)*.7,0.,.9));s*=uDim;
s=film(s);s=mix(s*12.92,1.055*pow(max(s,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,s));s+=(texture2D(uNoise,gl_FragCoord.xy/256.+fract(uTime*7.)).a-.5)*.022;gl_FragColor=vec4(s,1.);}`,
      { t: { value: this.rt.texture }, b: { value: this.b[0].texture }, uNoise: U.uNoise, uTime: U.uTime, uSee: U.uSee, uHurt: { value: 0 }, uHeat: { value: 0 }, uHor: { value: 0.5 }, uAsp: { value: 1 }, uDim: { value: 1 }, uLow: { value: 0 }, uTint: { value: new T.Vector3(1, 1, 1) } });
    this.q = 1; this.slow = 0; this.size();
  }
  size() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); this.r.setPixelRatio(d); this.r.setSize(w, h, false); const W = Math.max(2, Math.round(w * d * this.q)), H = Math.max(2, Math.round(h * d * this.q)); this.rt.setSize(W, H); this.b.forEach((b, i) => b.setSize(Math.max(2, W >> i + 2), Math.max(2, H >> i + 2)));
    const c = this.cam, a = c.aspect = w / h; this.fov = clamp(2 * Math.atan(Math.tan(0.52) / a) * 57.3, 62, 82); c.fov = this.fov; c.updateProjectionMatrix(); this.fin.uniforms.uAsp.value = a;
  }
  // phones differ a lot: fewer pixels when a frame takes too long
  watch(dt) { if (dt > 0.09) return; this.slow = this.slow * 0.97 + dt * 0.03; this.wait = (this.wait || 0) + dt; if (this.wait > 2.5 && this.slow > 0.0215 && this.q > 0.55 && !this.fixed) { this.q = Math.max(0.55, this.q - 0.13); this.wait = 0; this.size(); if (this.q < 0.7 && this.rt.samples > 2) { this.rt.dispose(); this.rt.samples = 2; } } }
  // kind 0 crater, 1 step, 2 spice
  stamp(kind, x, z, r, rot, h, s = 0) { if (this.stN >= 48) return; const i = this.stN++; this.stA.setXYZW(i, x, -z, r, rot); this.stB.setXYZ(i, kind, h, s); }
  wipe() { this.stFresh = true; }
  blit(m, to) { quad.material = m; this.r.setRenderTarget(to); this.r.render(qs, qc); }
  render(dt) {
    const r = this.r; if (this.stFresh) { r.setRenderTarget(this.st); r.setClearColor(0, 1); r.clear(); this.stFresh = false; }
    this.fadeT = (this.fadeT || 0) + dt; if (this.fadeT > 0.4) { this.fadeT = 0; this.blit(this.fade, this.st); }
    if (this.stN) { this.stG.instanceCount = this.stN; this.stA.needsUpdate = this.stB.needsUpdate = true; r.setRenderTarget(this.st); r.render(this.stS, qc); this.stN = 0; }
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam);
    const u = this.down.uniforms; let from = this.rt; this.b.forEach((b, i) => { u.t.value = from.texture; u.px.value.set(1 / from.width, 1 / from.height); u.cut.value = i ? 0 : 1.05; this.blit(this.down, b); from = b; });
    for (let i = 3; i > 0; i--) { u.t.value = this.b[i].texture; u.px.value.set(1 / this.b[i].width, 1 / this.b[i].height); this.blit(this.up, this.b[i - 1]); }
    const p = this.cam.rotation.x, f = Math.tan(this.cam.fov / 114.6); this.fin.uniforms.uHor.value = 0.5 - Math.tan(clamp(p, -1.4, 1.4)) / f / 2; this.blit(this.fin, null);
  }
}
