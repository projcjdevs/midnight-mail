/**
 * Fireworks as real shells: every star follows the exact solution of motion with air drag and gravity,
 * evaluated on the GPU. Tails are the same star drawn at earlier times, so they bend and fall correctly.
 */
import * as THREE from 'three';
import type { Shell } from '../lib/types';

const MOTION = /* glsl */ `
  uniform float uTime; uniform float uPx; uniform vec3 uWind;
  attribute vec3 aVel; attribute vec3 aCol; attribute vec3 aEnd; attribute vec4 aA; attribute vec4 aB;
  varying vec3 vCol;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.71)))*43758.5453); }
  vec3 at(float t){ float k=aA.z, e=1.-exp(-k*t); return position + aVel*e/k - vec3(0.,aA.w,0.)*(t/k - e/(k*k)) + uWind*(t-e/k); }
  float glow(float head, float f){
    float seed=h(aVel+position); float i=aB.w*(1.-smoothstep(.5,1.,f+(seed-.5)*.18))*(1.+1.1*exp(-head*9.));
    float kind=aB.z;
    if(kind>.5&&kind<1.5){ float tw=step(.62,h(aVel+floor(uTime*22.+seed*9.))); i*=mix(1.,tw*3.4,smoothstep(.35,.6,f)); }
    if(kind>1.5){ i*=.35+1.5*step(.55,h(aVel*3.+floor(uTime*30.+aB.x*40.))); }
    return i; }
  vec3 tint(float f){ vec3 c=mix(vec3(1.,.86,.66),aCol,smoothstep(0.,.07,f)); return mix(c,aEnd,smoothstep(.55,1.,f)); }`;
const POINT_VS = MOTION + /* glsl */ `
  void main(){ float head=uTime-aA.x, f=head/aA.y, t=head-aB.x; vCol=vec3(0.); gl_PointSize=0.; gl_Position=vec4(2.,2.,2.,1.);
    if(head<0.||f>1.||t<0.) return; vec4 mv=modelViewMatrix*vec4(at(t),1.); gl_Position=projectionMatrix*mv;
    float s=aB.y*uPx/-mv.z; float c=clamp(s/2.2,0.,1.); float cap=uPx*.011; float near=min(1.,cap/max(s,.001)); gl_PointSize=clamp(s,2.2,cap); vCol=tint(f)*glow(head,f)*c*c*near; }`;
const POINT_FS = /* glsl */ `varying vec3 vCol; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*4.5)-.011; if(a<=0.) discard; gl_FragColor=vec4(vCol*a*2.2,1.); }`;
const LINE_VS = MOTION + /* glsl */ `
  void main(){ float head=uTime-aA.x, f=head/aA.y, t=max(head-aB.x,0.); vCol=vec3(0.); gl_Position=vec4(2.,2.,2.,1.);
    if(head<0.||f>1.) return; gl_Position=projectionMatrix*modelViewMatrix*vec4(at(t),1.); vCol=tint(f)*glow(head,f)*1.25; }`;
const LINE_FS = /* glsl */ `varying vec3 vCol; void main(){ gl_FragColor=vec4(vCol,1.); }`;

class Pool {
  geo = new THREE.BufferGeometry(); obj: THREE.Points | THREE.LineSegments; private n = 0; private attrs: Record<string, THREE.BufferAttribute> = {};
  constructor(public cap: number, lines: boolean, uniforms: Record<string, THREE.IUniform>) {
    for (const [k, s] of [['position', 3], ['aVel', 3], ['aCol', 3], ['aEnd', 3], ['aA', 4], ['aB', 4]] as const) { const a = new THREE.BufferAttribute(new Float32Array(cap * s), s); a.setUsage(THREE.DynamicDrawUsage); this.attrs[k] = a; this.geo.setAttribute(k, a); }
    (this.attrs.aA.array as Float32Array).fill(-1e4);
    const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: lines ? LINE_VS : POINT_VS, fragmentShader: lines ? LINE_FS : POINT_FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.obj = lines ? new THREE.LineSegments(this.geo, mat) : new THREE.Points(this.geo, mat); this.obj.frustumCulled = false; this.obj.renderOrder = 6;
  }
  reserve(count: number) { if (this.n + count > this.cap) this.n = 0; const s = this.n; this.n += count; for (const a of Object.values(this.attrs)) { a.addUpdateRange(s * a.itemSize, count * a.itemSize); a.needsUpdate = true; } return s; }
  put(i: number, p: THREE.Vector3, v: THREE.Vector3, c: THREE.Color, e: THREE.Color, birth: number, life: number, drag: number, grav: number, lag: number, size: number, kind: number, fade: number) {
    const A = this.attrs; A.position.setXYZ(i, p.x, p.y, p.z); A.aVel.setXYZ(i, v.x, v.y, v.z); A.aCol.setXYZ(i, c.r, c.g, c.b); A.aEnd.setXYZ(i, e.r, e.g, e.b); A.aA.setXYZW(i, birth, life, drag, grav); A.aB.setXYZW(i, lag, size, kind, fade);
  }
  clear() { (this.attrs.aA.array as Float32Array).fill(-1e4); this.attrs.aA.clearUpdateRanges(); this.attrs.aA.needsUpdate = true; }
}
export interface Flash { pos: THREE.Vector3; color: THREE.Color; born: number; power: number; tau: number }
interface Puff { s: THREE.Sprite; born: number; life: number; vel: THREE.Vector3; r: number; on: boolean }

/** Pure, fully saturated burn colour for an envelope colour: paper is dull, burning metal salts are not. */
export function burn(hex: string) { const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); if (h.s < 0.45 && h.l > 0.75) return new THREE.Color(1, 0.86, 0.66); return new THREE.Color().setHSL(h.h, 1, 0.5); }
const EMBER = new THREE.Color(1, 0.34, 0.07), GOLD = new THREE.Color(1, 0.6, 0.2);

export class Fireworks {
  group = new THREE.Group(); uniforms = { uTime: { value: 0 }, uPx: { value: 1000 }, uWind: { value: new THREE.Vector3(0.35, 0, 0) } };
  flashes: Flash[] = []; private pts: Pool; private lines: Pool; private puffs: Puff[] = []; onBang?: (kind: 'launch' | 'burst', power: number, x: number, shell?: Shell) => void;
  /** Off in the paper look, which has no smoke. */ smoky = true; /** Something else that goes off with every shell. */ onShell?: (pos: THREE.Vector3, shell: Shell | null, hex: string, radius: number, delay: number) => void;
  constructor(public detail = 1) {
    this.pts = new Pool(26000, false, this.uniforms); this.lines = new Pool(64000, true, this.uniforms); this.group.add(this.lines.obj, this.pts.obj);
    const map = smokeTexture(); for (let i = 0; i < 34; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = 4; s.visible = false; this.group.add(s); this.puffs.push({ s, born: 0, life: 1, vel: new THREE.Vector3(), r: 1, on: false }); }
  }
  get time() { return this.uniforms.uTime.value; }
  private stars(origin: THREE.Vector3, dirs: THREE.Vector3[], o: { color: THREE.Color; end: THREE.Color; birth: number; life: number; drag: number; grav: number; tail: number; step: number; size: number; kind?: number; glitter?: number; spread?: number }) {
    const { tail, step, kind = 0, glitter = 0, spread = 0.12 } = o, sp = this.pts.reserve(dirs.length * (1 + glitter)), sl = this.lines.reserve(dirs.length * tail * 2); let ip = sp, il = sl; const v = new THREE.Vector3(), g = new THREE.Vector3();
    for (const d of dirs) {
      v.copy(d).multiplyScalar(o.drag); const life = o.life * (1 - spread / 2 + Math.random() * spread);
      this.pts.put(ip++, origin, v, o.color, o.end, o.birth, life, o.drag, o.grav, 0, o.size, kind, 1);
      for (let j = 0; j < glitter; j++) { g.copy(v).multiplyScalar(0.94 + Math.random() * 0.1); g.x += (Math.random() - 0.5) * 0.5; this.pts.put(ip++, origin, g, GOLD, EMBER, o.birth, life * 1.08, o.drag, o.grav * 1.12, Math.random() * tail * step, o.size * 0.55, 2, 0.75); }
      for (let j = 0; j < tail; j++) for (const q of [j, j + 1]) this.lines.put(il++, origin, v, o.color, o.end, o.birth, life, o.drag, o.grav, q * step, 1, kind === 1 ? 0 : kind, Math.pow(1 - q / tail, 1.5));
    }
  }
  burst(pos: THREE.Vector3, shell: Shell, hex: string, radius = 3.6, delay = 0, glow = 1) {
    const c = burn(hex), t = this.time + delay, n = (k: number) => Math.round(k * this.detail), sphere = (k: number, r: number, jitter = 0.07) => fib(k).map((d) => d.multiplyScalar(r * (1 - jitter + Math.random() * jitter * 2)));
    const base = { color: c, end: EMBER, birth: t, life: 2, drag: 1.7, grav: 1.5, tail: 7, step: 0.03, size: 0.13 };
    if (shell === 'peony') { this.stars(pos, sphere(n(150), radius), base); this.stars(pos, sphere(n(50), radius * 0.5), { ...base, color: new THREE.Color(1, 0.85, 0.62), life: 1.5 }); }
    if (shell === 'chrysanthemum') this.stars(pos, sphere(n(130), radius * 1.05, 0.05), { ...base, tail: 18, step: 0.036, life: 2.5, size: 0.12 });
    if (shell === 'willow') this.stars(pos, sphere(n(92), radius * 1.05, 0.12), { ...base, color: GOLD.clone().lerp(c, 0.25), end: EMBER, tail: 30, step: 0.05, life: 4, drag: 1.5, grav: 1.75, size: 0.1, glitter: 5 });
    if (shell === 'palm') { this.stars(pos, sphere(n(20), radius * 1.15, 0.12), { ...base, tail: 34, step: 0.036, life: 2.9, drag: 1.5, grav: 1.7, size: 0.24, glitter: 16 }); this.stars(pos, sphere(n(60), radius * 0.4), { ...base, color: GOLD, life: 1.3 }); }
    if (shell === 'ring') { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.05, 0.2, 0.35)); this.stars(pos, Array.from({ length: n(70) }, (_, i) => { const a = (i / n(70)) * 6.2832; return new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyMatrix4(m).multiplyScalar(radius * 1.15); }), { ...base, tail: 9, life: 2.1, size: 0.17, spread: 0.02 }); this.stars(pos, sphere(n(90), radius * 0.62), { ...base, color: GOLD, life: 1.8 }); }
    if (shell === 'heart') this.stars(pos, Array.from({ length: n(110) }, (_, i) => { const a = (i / n(110)) * 6.2832, x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return new THREE.Vector3(x / 15, (y + 2) / 15, (Math.random() - 0.5) * 0.12).multiplyScalar(radius); }), { ...base, tail: 8, life: 2.7, size: 0.17, grav: 0.9, spread: 0.04 });
    if (shell === 'crackle') { this.stars(pos, sphere(n(130), radius), { ...base, kind: 1, life: 2.7, end: new THREE.Color(1, 0.9, 0.7), size: 0.14, tail: 9 }); const ds = sphere(n(150), radius * 1.02, 0.2); const s = this.pts.reserve(ds.length); ds.forEach((d, i) => this.pts.put(s + i, pos, d.multiplyScalar(1.7), GOLD, new THREE.Color(1, 0.9, 0.7), t, 2.9 + Math.random() * 0.4, 1.7, 1.5, Math.random() * 0.5, 0.11, 1, 1)); }
    this.flash(pos, c, (shell === 'willow' ? 0.8 : 1) * glow, t); if (this.smoky) this.smoke(pos, radius, delay); this.onShell?.(pos, shell, hex, radius, delay); this.onBang?.('burst', radius / 3.6, pos.x / 8, shell);
  }
  /** A small one, for when hundreds go off together: one letter, one spark of its own colour. */
  pop(pos: THREE.Vector3, hex: string, radius: number, loud: boolean, glow = 0.45) { const c = burn(hex); this.stars(pos, fib(Math.round(64 * this.detail)).map((d) => d.multiplyScalar(radius * (0.93 + Math.random() * 0.14))), { color: c, end: EMBER, birth: this.time, life: 1.9, drag: 1.7, grav: 1.5, tail: 6, step: 0.03, size: 0.13 }); if (glow) this.flash(pos, c, glow); this.onShell?.(pos, null, hex, radius, 0); if (loud) this.onBang?.('burst', 0.62, pos.x / 8); }
  /** Rising kwitis: a dense shower of embers shed along the climb. Returns the path so the paper tube can ride it. */
  rocket(from: THREE.Vector3, to: THREE.Vector3, dur: number) {
    const t0 = this.time, seed = Math.random() * 9, path = (u: number, out = new THREE.Vector3()) => { const e = 1 - Math.pow(1 - u, 1.65); out.lerpVectors(from, to, e); out.x += Math.sin(u * 13 + seed) * 0.1 * u; return out; };
    const N = Math.round(520 * this.detail), s = this.pts.reserve(N), p = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const u = i / N, big = i % 5 === 0; path(u, p); v.set((Math.random() - 0.5) * 1.1, -1.1 - Math.random() * 1.8, (Math.random() - 0.5) * 1.1); this.pts.put(s + i, p, v, GOLD, EMBER, t0 + u * dur, big ? 0.1 : 0.35 + Math.random() * 0.75, 2.4, 2.4, 0, big ? 0.16 : 0.06 + Math.random() * 0.07, big ? 0 : 2, big ? 0.55 : 0.55); }
    this.onBang?.('launch', 1, to.x / 8); return path;
  }
  flash(pos: THREE.Vector3, color: THREE.Color, power: number, born = this.time) { this.flashes.push({ pos: pos.clone(), color: color.clone().lerp(new THREE.Color(1, 0.9, 0.8), 0.25), born, power, tau: 0.75 }); if (this.flashes.length > 6) this.flashes.shift(); }
  private smoke(pos: THREE.Vector3, r: number, delay: number) { for (let i = 0; i < 3; i++) { const p = this.puffs.find((q) => !q.on); if (!p) return; p.on = true; p.born = this.time + delay + 0.15; p.life = 7 + Math.random() * 4; p.r = r * (0.7 + Math.random() * 0.5); p.vel.set(0.35 + Math.random() * 0.3, -0.05, 0); p.s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * r * 0.9, (Math.random() - 0.5) * r * 0.9, -0.5)); p.s.material.rotation = Math.random() * 6; } }
  intensity(f: Flash) { const a = this.time - f.born; return a < 0 ? 0 : f.power * (Math.min(a / 0.03, 1)) * Math.exp(-a / f.tau); }
  update(dt: number) {
    this.uniforms.uTime.value += dt; this.flashes = this.flashes.filter((f) => this.time - f.born < 5);
    for (const p of this.puffs) { if (!p.on) continue; const a = this.time - p.born; if (a < 0) { p.s.visible = false; continue; } const f = a / p.life; if (f >= 1) { p.on = false; p.s.visible = false; continue; }
      p.s.visible = true; p.s.position.addScaledVector(p.vel, dt); p.s.scale.setScalar(p.r * (1 + f * 1.5)); let r = 0.02, g = 0.017, b = 0.016;
      for (const q of this.flashes) { const w = (this.intensity(q) * 0.5) / (1 + p.s.position.distanceToSquared(q.pos) * 0.09); r += q.color.r * w; g += q.color.g * w; b += q.color.b * w; }
      p.s.material.color.setRGB(r, g, b); p.s.material.opacity = 0.5 * Math.min(a / 0.8, 1) * (1 - f) * (1 - f); }
  }
  clear() { this.pts.clear(); this.lines.clear(); this.flashes = []; for (const p of this.puffs) { p.on = false; p.s.visible = false; } }
}
function fib(n: number) { const o = Math.random() * 6, tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(o, o * 2, o * 3)); return Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(tilt).add(new THREE.Vector3((Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1)); }); }
function smokeTexture() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!;
  for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, d = Math.pow(Math.random(), 0.7) * S * 0.3, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, r = S * (0.05 + Math.random() * 0.14), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); }
  return new THREE.CanvasTexture(c);
}

/** Words written in sparks. Changing the text morphs every spark from its old place to its new one. */
export class SparkText {
  points: THREE.Points; uniforms = { uTime: { value: 0 }, uMix: { value: 1 }, uAlpha: { value: 0 }, uPx: { value: 1000 } }; private N: number; private from: THREE.BufferAttribute; private to: THREE.BufferAttribute;
  constructor(n = 2600) {
    this.N = n; const g = new THREE.BufferGeometry(); this.from = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.to = new THREE.BufferAttribute(new Float32Array(n * 3), 3); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = Math.random();
    g.setAttribute('position', this.from); g.setAttribute('aTo', this.to); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `uniform float uTime,uMix,uAlpha,uPx; attribute vec3 aTo; attribute float aS; varying vec3 vC;
        void main(){ float d=aS*.35, m=clamp((uMix-d)/.65,0.,1.); m=m*m*(3.-2.*m); vec3 p=mix(position,aTo,m); float mid=sin(m*3.14159);
          float a=aS*40.+uTime*2.; p+=vec3(cos(a),sin(a*1.3),sin(a))*mid*(.25+aS*.7); p.xy+=vec2(sin(uTime*3.+aS*90.),cos(uTime*2.6+aS*70.))*.008; p.y-=fract(uTime*.9+aS*7.)*step(.86,aS)*.5;
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float tw=.45+.9*step(.4,fract(sin(aS*431.+floor(uTime*16.+aS*9.))*917.)); float drip=step(.86,aS)*fract(uTime*.9+aS*7.);
          gl_PointSize=max(.075*(.6+aS*.7)*uPx/-mv.z,1.6); vC=mix(vec3(1.,.74,.38),vec3(1.,.4,.1),drip+mid*.4)*tw*uAlpha*(1.-drip)*.62; }`, fragmentShader: POINT_FS.replace('vCol;', 'vC;').replace('vCol*', 'vC*') }));
    this.points.frustumCulled = false; this.points.renderOrder = 8;
  }
  /** width is the space available, in scene units. Returns immediately; animate uMix 0 to 1 to morph. */
  write(text: string, width: number, maxHeight: number) {
    const F = 220, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, font = `700 ${F}px "Familjen Grotesk Variable", sans-serif`; g.font = font; const w = Math.ceil(g.measureText(text).width) + 20; c.width = w; c.height = F * 1.1; g.font = font; g.fillText(text, 10, F * 0.86);
    const d = g.getImageData(0, 0, w, c.height).data, px: number[] = []; for (let y = 0; y < c.height; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 120) px.push(x, y);
    const k = Math.min(width / w, maxHeight / (F * 0.72)), A = this.from.array as Float32Array, B = this.to.array as Float32Array; A.set(B);
    for (let i = 0; i < this.N; i++) { const j = ((Math.random() * px.length) / 2) | 0; B[i * 3] = (px[j * 2] - w / 2) * k; B[i * 3 + 1] = -(px[j * 2 + 1] - F * 0.5) * k; B[i * 3 + 2] = (Math.random() - 0.5) * 0.12; }
    if (this.uniforms.uAlpha.value < 0.02) for (let i = 0; i < this.N; i++) { const a = Math.random() * 6.28, r = Math.random() * 0.4; A[i * 3] = Math.cos(a) * r; A[i * 3 + 1] = -maxHeight - Math.random(); A[i * 3 + 2] = 0; }
    this.from.needsUpdate = this.to.needsUpdate = true; this.uniforms.uMix.value = 0;
  }
}
