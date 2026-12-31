import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { Fireworks, SparkText } from './fireworks';
import { CRATE, makeCrate, makeMailbox, makeParol, makeSky, BOX } from './world'; import { makePlace, type Spot } from './places'; import { makeExtra, type Thing } from './extras'; import { scrap } from './kit'; import type { Extra, Look, Place } from '../lib/mailbox';
import { makeSheet, SHEET_H, SHEET_W, type Sheet } from './sheet';
import { canvas, drawBack, drawFront, drawLocked } from '../lib/draw'; import { OURS } from '../lib/ours';
import type { Letter, Shell } from '../lib/types'; import type { Bang, Stage, Vault, View } from '../lib/stage'; import type { Capsule } from './capsule';
/** What this phone turned out to manage. Kept for the tab, so the next screen doesn't stutter while finding out again. */
const FIT = 'midnight-mail-fit', fit = (): { dpr?: number; plain?: boolean } => { try { return JSON.parse(sessionStorage.getItem(FIT) ?? '{}'); } catch { return {}; } }, keepFit = (f: object) => { try { sessionStorage.setItem(FIT, JSON.stringify(f)); } catch { /* it will find out again */ } };
/** Lets the page answer a tap before the next piece of work. */
const breath = () => new Promise<void>((ok) => setTimeout(ok));
const VIEWS: Record<View, { p: [number, number, number]; t: [number, number, number] }> = {
  mailbox: { p: [0.7, 1.86, 5.0], t: [0.02, 0.98, 0] }, setup: { p: [0.75, 1.55, 3.7], t: [0, 1.1, 0] }, close: { p: [0.45, 1.42, 2.75], t: [0, 1.38, 0] }, sky: { p: [0.2, 1.15, 6.6], t: [0, 3.55, 0] }, stack: { p: [0.62, 1.3, 2.5], t: [CRATE.x, 0.19, CRATE.z - 0.05] },
};
/** This many envelopes fly, oldest first. With more, every other letter still goes off in its own colour. */
const FLY = 12;
/** From this many letters on, they go off two and more at a time, so a full mailbox doesn't mean a long wait. */
const CROWD = 15;
interface Item { sheet: Sheet; letter: Letter; home: THREE.Vector3; rot: THREE.Euler }
export class Night implements Stage {
  /** Resolves when the first picture can be drawn. */
  whenReady: Promise<void>; private pivot?: THREE.Group;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(42, 1, 0.05, 400); fw: Fireworks; sparks = new SparkText();
  private renderer: THREE.WebGLRenderer; private composer: EffectComposer; private bloom: UnrealBloomPass; private sky: ReturnType<typeof makeSky>; private place: Spot; private at: Place; private things = new Map<Extra, Thing>(); private rim = new THREE.PointLight(); private box: ReturnType<typeof makeMailbox>; private items: Item[] = []; private rest: string[] = []; private bundle = new THREE.Group(); private parol = makeParol(); onLand?: () => void; private burst = new THREE.DirectionalLight(0xffffff, 0);
  private look = new THREE.Vector3(...VIEWS.mailbox.t); private last = 0; private raf = 0; private tl?: gsap.core.Timeline; private amb = 0; private nextAmb = 0; private pace = 16; private settle = 0; private tock = 0; private street!: THREE.SpotLight; private dpr: number; private lowered = false; private ro: ResizeObserver; active = true; onFrame?: (c: HTMLCanvasElement) => void; private bulbs = new THREE.PointLight(0xffa45a, 2.6, 7, 1.8);
  /** Builds the rooftop a piece at a time, so a slow phone never freezes on it. */
  static async make(canvas: HTMLCanvasElement, o: { name: string; color: string; look: Look; letters: Letter[]; reduced?: boolean; low?: boolean }, wanted: () => boolean) { await breath(); const sky = makeSky(), place = makePlace(o.look.place, sky); await breath(); const box = makeMailbox(o.color, o.name); await breath(); return wanted() ? new Night(canvas, { ...o, sky, place, box }) : null; }
  constructor(private canvas: HTMLCanvasElement, o: { name: string; color: string; look: Look; letters: Letter[]; reduced?: boolean; low?: boolean; sky: ReturnType<typeof makeSky>; place: Spot; box: ReturnType<typeof makeMailbox> }) {
    this.reduced = !!o.reduced; this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); const phone = Math.min(innerWidth, innerHeight) < 600; const known = fit(); this.dpr = o.low ? 1 : Math.min(devicePixelRatio || 1, phone ? 2 : 1.75, known.dpr ?? 9); this.lowered = !!known.plain;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.fw = new Fireworks(o.low ? 0.6 : 1); this.box = o.box; this.sky = o.sky; this.place = o.place; this.at = o.look.place;
    const mail = this.box.group; mail.rotation.y = 0.42; this.scene.add(this.sky.mesh, this.place.group, mail, this.fw.group, makeCrate(), this.bundle); this.parol.position.set(0.74, 2.02, -1.05); this.scene.add(this.parol);
    this.scene.add(new THREE.HemisphereLight(0x5a6388, 0x2c1a10, 0.42)); this.bulbs.position.set(0.8, 2.1, 0.7); const street = new THREE.SpotLight(0xffb27a, 44, 14, 0.55, 0.9, 1.8); street.position.set(-3.4, 4.2, 3.2); street.target.position.set(0, 1, 0); street.castShadow = true; street.shadow.mapSize.set(1024, 1024); street.shadow.bias = -0.0008; street.shadow.normalBias = 0.02; street.shadow.camera.near = 1; street.shadow.radius = 4; street.shadow.autoUpdate = false; street.shadow.needsUpdate = true; this.street = street; this.scene.add(this.bulbs, street, street.target, this.rim); this.settleIn(); this.setLook(o.look);
    this.burst.castShadow = true; this.burst.shadow.mapSize.set(1024, 1024); const sc = this.burst.shadow.camera; sc.left = sc.bottom = -3.2; sc.right = sc.top = 3.2; sc.far = 30; this.burst.shadow.bias = -0.0006; this.burst.shadow.normalBias = 0.02; this.burst.shadow.autoUpdate = false; this.burst.shadow.needsUpdate = true; this.scene.add(this.burst, this.burst.target); this.burst.target.position.set(0, 0.9, 0);
    this.sparks.points.position.set(0, 9, -14); this.scene.add(this.sparks.points);
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: o.low ? 0 : 4 })); this.composer.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.7, 0.8); this.bloom.enabled = !this.lowered; this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
    this.camera.position.set(...VIEWS.mailbox.p); this.setLetters(o.letters); this.ro = new ResizeObserver(() => { this.resize(); if (this.ready && this.active) this.composer.render(0.001); }); this.ro.observe(canvas.parentElement!); this.resize();
    // Getting the shaders ready can take a weak phone seconds. Let it happen in the background, so the page keeps answering, and start drawing after.
    this.renderer.debug.checkShaderErrors = false; const warm = async () => {
      await breath(); if (this.gone) return; this.shine(); canvas.addEventListener('webglcontextrestored', () => { if (!this.gone) this.shine(); });
      await breath(); if (this.gone) return; this.renderer.setRenderTarget(this.composer.renderTarget1); const all = this.renderer.compileAsync(this.scene, this.camera); this.renderer.setRenderTarget(null); await all;
    };
    this.whenReady = Promise.race([warm(), new Promise((ok) => setTimeout(ok, 6000))]).catch(() => {}).then(() => { if (this.gone) return; this.ready = true; if (this.active) this.loop(performance.now()); });
  }
  /** The same rooftop, on the next page: hang it there, clean up after the last one, and put this mailbox on it. */
  move(host: HTMLElement, o: { name: string; color: string; look: Look; letters: Letter[] }) {
    this.vault?.dispose(); this.vault = undefined; this.sky.u.uClear.value = this.place.clear; const u = this.sparks.uniforms; this.ro.disconnect(); host.append(this.canvas); this.ro.observe(host); this.stop(); this.onFrame = undefined; gsap.killTweensOf([u.uMix, u.uAlpha, this.camera.position, this.look, this.box.door.rotation, this.box.flag.rotation, this.bundle.scale]); u.uAlpha.value = 0;
    this.setName(o.name); this.setColor(o.color); this.setLook(o.look); this.untie(); this.setLetters(o.letters); this.beforeShow(); this.resize(); this.setActive(true);
  }
  private reduced: boolean; private ready = false; private gone = false;
  resize() { const p = this.canvas.parentElement; if (!p) return; const w = p.clientWidth || 1, h = p.clientHeight || 1; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.dpr); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.fov = w / h < 0.5 ? 45 : 42; this.camera.updateProjectionMatrix(); this.lift(); const px = (h * this.dpr) / (2 * Math.tan((this.camera.fov * Math.PI) / 360)); this.fw.uniforms.uPx.value = px; this.sparks.uniforms.uPx.value = px; }
  /** What the enamel and chrome reflect. Drawn again if the phone took the graphics memory away while we were in the background. */
  private shine() { const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture; this.scene.environmentIntensity = 0.075; pm.dispose(); }
  setName(n: string) { this.box.paint(n || ' '); } setColor(c: string) { this.box.setColor(c); }
  /** Scenery on its way out. It's let go after the next picture, so what comes in can use the same shaders. */
  private old: THREE.Object3D[] = [];
  private leave(o: THREE.Object3D) { o.visible = false; this.old.push(o); }
  setLook(l: Look) {
    this.settle = 0; /* building takes a moment, and that says nothing about how fast this phone draws */
    this.box.setDoor(l.door); if (l.place !== this.at) { this.leave(this.place.group); this.at = l.place; this.place = makePlace(l.place, this.sky); this.scene.add(this.place.group); this.settleIn(); }
    for (const [k, t] of this.things) if (!l.extras.includes(k)) { this.leave(t.group); this.things.delete(k); }
    for (const k of l.extras) if (!this.things.has(k)) { const t = makeExtra(k); this.things.set(k, t); (t.onBox ? this.box.group : this.scene).add(t.group); if (this.ready && !this.reduced) { const s = t.group.scale.clone(); gsap.fromTo(t.group.scale, { x: s.x * 0.82, y: s.y * 0.82, z: s.z * 0.82 }, { x: s.x, y: s.y, z: s.z, duration: 0.32, ease: 'back.out(2)' }); } }
  }
  /** Each place has its own sky and its own lamp. */
  private settleIn() { const { p, color, power, far } = this.place.lamp; this.rim.position.set(...p); this.rim.color.set(color); this.rim.intensity = power; this.rim.distance = far; this.rim.decay = 1.8; this.sky.u.uClear.value = this.place.clear; }
  setLetters(all: Letter[]) {
    const own = all.length > FLY && all.at(-1)!.id === OURS, ls = own ? [...all.slice(0, FLY - 1), all.at(-1)!, ...all.slice(FLY - 1, -1)] : all; // ours always flies as an envelope, and always lies at the bottom of the pile
    // The same post as before (only read since): put it back where it lay instead of painting it all again.
    const same = ls.length === this.items.length + this.rest.length && this.items.length > 0 && this.items.every((i, k) => { const a = i.letter, b = ls[k]; return a.id === b.id && a.style === b.style && a.from === b.from && a.to === b.to; }); if (same) { this.items.forEach((i, k) => { i.letter = ls[k]; }); this.rest = ls.slice(FLY).map((l) => l.style.color); return this.restore(); }
    // One more on top of the same ones, or one less: only that one is painted, because this happens at midnight, too.
    const show = ls.slice(0, FLY); let keep = 0; while (keep < show.length && keep < this.items.length && ((a, b) => a.id === b.id && a.style === b.style && a.from === b.from && a.to === b.to)(this.items[keep].letter, show[keep])) keep++; this.untie();
    for (const i of this.items.slice(keep)) { this.scene.remove(i.sheet.mesh); i.sheet.mesh.geometry.dispose(); i.sheet.mat.map?.dispose(); i.sheet.mat.dispose(); } this.rest = ls.slice(FLY).map((l) => l.style.color); const were = this.items.slice(0, keep); were.forEach((i, k) => { i.letter = show[k]; });
    this.items = show.map((letter, i) => { if (were[i]) return were[i]; const mk = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; const sheet = makeSheet(mk(letter.id === OURS && letter.from === '???' ? drawLocked(letter.style, letter.to, true) : drawFront(letter.style, letter.to, letter.from, false, letter.hand, letter.ink)), mk(drawBack(letter.style))); this.scene.add(sheet.mesh);
      const k = Math.sin(i * 12.9) * 0.5 + 0.5, k2 = Math.sin(i * 7.7 + 2) * 0.5 + 0.5; // drifts of post around the foot of the box
      const spots = [[-0.46, 0.5, 0.35, 0], [0.34, 0.98, -0.22, 1], [-0.3, 1.0, 0.3, 0], [0.47, 1.05, 0.34, 1], [-0.62, 0.8, 0.9, 0], [0.42, 1.0, -0.06, 1]], s = spots[i % 6], home = new THREE.Vector3(s[0] + (i > 5 ? k - 0.5 : 0) * 0.3, (s[3] ? CRATE.y : 0) + 0.012 + Math.floor(i / 6) * 0.012 + i * 0.003, s[1] + (i > 5 ? k2 - 0.5 : 0) * 0.2), rot = new THREE.Euler(-Math.PI / 2, 0, s[2]); return { sheet, letter, home, rot }; }); this.restore();
  }
  private restore() { this.untie(); for (const i of this.items) { const m = i.sheet.mesh; m.visible = true; m.position.copy(i.home); m.rotation.copy(i.rot); m.scale.setScalar(1); i.sheet.u.uRoll.value = 0; i.sheet.u.uHeat.value = 0; i.sheet.u.uBend.value = 0.35; } this.box.door.rotation.x = 0; this.box.flag.rotation.x = 0; }
  view(v: View, dur = 1.6) { const q = VIEWS[v]; gsap.killTweensOf([this.camera.position, this.look]); if (this.reduced || !dur) { this.camera.position.set(...q.p); this.look.set(...q.t); return; } gsap.to(this.camera.position, { x: q.p[0], y: q.p[1], z: q.p[2], duration: dur, ease: 'power3.inOut' }); gsap.to(this.look, { x: q.t[0], y: q.t[1], z: q.t[2], duration: dur, ease: 'power3.inOut' }); }
  private under = { x: 0, y: 0, z: 1 };
  /** Draws the same view, only moved on the screen, and from closer by or further back. */
  private aim(x: number, y: number, z: number) { gsap.killTweensOf(this.under); if (this.reduced) { Object.assign(this.under, { x, y, z }); this.lift(); } else gsap.to(this.under, { x, y, z, duration: 0.55, ease: 'power3.out', onUpdate: () => this.lift() }); }
  private size() { const p = this.canvas.parentElement; return [p?.clientWidth || 1, p?.clientHeight || 1] as const; }
  /** Something covers the bottom of the screen, or its left side: the mailbox moves out from under it. Little space left: step back a bit, so whatever sits on the mailbox still fits. */
  room(px: number, side = 0) { const h = this.size()[1], free = px <= 0.5 && side <= 0.5; this.aim(-side / 2, free ? 0 : px / 2, free ? 1 : Math.min(1, Math.max(0.5, ((h - px) / h) * 1.72))); }
  /** Fits the mailbox and all the mail around it between two heights on the screen, to the right of `side`, `most` times as close at most. */
  between(top: number, bottom: number, most = 1, side = 0) {
    const [w, h] = this.size(), c = new THREE.PerspectiveCamera(this.camera.fov, w / h), at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(c).y; c.position.set(...VIEWS.mailbox.p); c.lookAt(...VIEWS.mailbox.t); c.updateMatrixWorld();
    const up = at(0, 1.72, 0), low = at(CRATE.x, 0, CRATE.z + 0.28), z = Math.max(0.66, Math.min(most, (bottom - top) / (((up - low) * h) / 2))), tall = (z * (up - low) * h) / 2;
    this.aim(-side / 2, h / 2 - (z * up * h) / 2 - (tall > bottom - top ? top : (top + bottom - tall) / 2), z); // no room for all of it: the mailbox comes first
  }
  private lift() { const [w, h] = this.size(), { x, y, z } = this.under; if (Math.abs(x) > 0.25 || Math.abs(y) > 0.25 || Math.abs(z - 1) > 0.002) { this.camera.zoom = z; this.camera.setViewOffset(w, h, x, y, w, h); } else if (this.camera.view?.enabled) { this.camera.zoom = 1; this.camera.clearViewOffset(); } }
  ambient(rate: number) { this.amb = rate; this.nextAmb = this.fw.time + 0.4; }
  /** Write in sparks. Pass null to let them go out. at: 0 top of the sky, 1 lower. */
  write(text: string | null, o: { height?: number; y?: number; dur?: number } = {}) {
    const u = this.sparks.uniforms; gsap.killTweensOf([u.uMix, u.uAlpha]); if (text === null) { gsap.to(u.uAlpha, { value: 0, duration: 0.5 }); return; }
    const dist = this.camera.position.distanceTo(this.sparks.points.position) || 20, vis = 2 * dist * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect; this.sparks.write(text, vis * 0.8, o.height ?? 5.4); if (o.y !== undefined) this.sparks.points.position.y = o.y;
    if (this.reduced) { u.uMix.value = 1; u.uAlpha.value = 1; } else { gsap.to(u.uMix, { value: 1, duration: o.dur ?? 0.75, ease: 'none' }); gsap.to(u.uAlpha, { value: 1, duration: 0.25 }); }
  }
  skyPoint(i: number, n: number) { const k = n < 2 ? 0 : (i * 0.618 + 0.15) % 1, half = 11 * Math.tan((this.camera.fov * Math.PI) / 360) * 2 * this.camera.aspect * 0.8; return new THREE.Vector3((k - 0.5) * 2 * Math.min(half * 0.62, 11), 11.4 + ((i * 0.41 + 0.3) % 1) * 5.4, -22 - ((i * 0.77) % 1) * 5); }
  volley(hex: string, shell: Shell, n = 3) { for (let i = 0; i < n; i++) gsap.delayedCall(i * 0.55, () => { const to = this.skyPoint(i * 3 + Math.floor(Math.random() * 7), 9); if (this.reduced) return; this.fw.rocket(new THREE.Vector3(to.x * 0.6, -4, to.z), to, 0.95); gsap.delayedCall(0.95, () => this.fw.burst(to, i % 2 ? 'peony' : shell, hex, 3.5)); }); }
  /** Door drops, letters rise and hang in the air, then each one rolls into a kwitis, lights and flies. */
  playShow(cb: { headline: () => void; done: () => void }) {
    this.stop(); this.restore(); this.fw.clear(); this.camera.position.set(...VIEWS.mailbox.p); this.look.set(...VIEWS.mailbox.t);
    if (this.reduced) { this.box.door.rotation.x = 1.9; this.items.forEach((i) => (i.sheet.mesh.visible = false)); this.view('sky', 0); cb.headline(); cb.done(); return; }
    const tl = (this.tl = gsap.timeline()), n = this.items.length, pace = this.showPace(); tl.call(() => this.view('close', 1.1), [], 0); tl.to(this.box.flag.rotation, { x: -Math.PI / 2, duration: 0.5, ease: 'power2.in' }, 0.35); tl.to(this.box.door.rotation, { x: 1.95, duration: 1.25, ease: 'bounce.out' }, 0.7);
    // Everything on the floor is swept inside the box first, so all of it can come out of the door.
    const mouth = new THREE.Vector3(0, BOX.h * 0.42, -0.3).applyMatrix4(this.box.group.matrixWorld), front = new THREE.Vector3(0, BOX.h * 0.5, 0.75).applyMatrix4(this.box.group.matrixWorld);
    this.items.forEach((it, i) => { const m = it.sheet.mesh; tl.set(m, { visible: false }, 0.02); tl.call(() => { m.position.copy(mouth); m.rotation.set(-1.2, 0.42, 0); m.scale.setScalar(0.82); m.visible = true; it.sheet.u.uBend.value = 2.4; }, [], 1.3 + i * 0.13); });
    tl.call(() => this.view('sky', 3.2), [], 2.1); const cols = Math.min(3, n);
    this.items.forEach((it, i) => {
      const m = it.sheet.mesh, u = it.sheet.u, t0 = 1.32 + i * 0.13, col = i % cols, row = Math.floor(i / cols), hang = new THREE.Vector3((col - (cols - 1) / 2) * 0.62 + (row % 2) * 0.14, 2.5 + (row % 3) * 0.5 + (col % 2) * 0.12, 1.35 - row * 0.12);
      const path = new THREE.CatmullRomCurve3([mouth, front, new THREE.Vector3(front.x * 0.6 + hang.x * 0.5, 2.0, 1.7), hang]), o = { k: 0 }; tl.to(o, { k: 1, duration: 1.55, ease: 'power2.out', onUpdate: () => { path.getPoint(o.k, m.position); } }, t0);
      tl.to(m.rotation, { x: 0.12 * Math.sin(i * 2), y: -6.283 + 0.25 * Math.sin(i * 1.7), z: 0.18 * Math.sin(i * 3.1), duration: 1.7, ease: 'power2.out' }, t0); tl.to(m.scale, { x: 1, y: 1, z: 1, duration: 0.8 }, t0); tl.to(u.uBend, { value: 0.8, duration: 1.4, ease: 'elastic.out(1,.45)' }, t0 + 0.4);
      const t1 = pace.at(i); tl.to(m.position, { y: `+=${0.05}`, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: Math.max(1, Math.floor((t1 - t0 - 1.6) / 0.9)) }, t0 + 1.56);
      tl.to(u.uRoll, { value: 1, duration: 0.72, ease: 'power2.inOut' }, t1); tl.to(u.uBend, { value: 0, duration: 0.3 }, t1); tl.to(m.rotation, { x: 0, z: 0, y: `-=${6.283}`, duration: 0.95, ease: 'power2.inOut' }, t1); tl.to(u.uHeat, { value: 1, duration: 0.3, ease: 'power2.in' }, t1 + 0.6);
      const to = pace.crowd ? this.pairPoint(i) : this.skyPoint(i, n), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), fly = 1.15; let ride: ((u: number, o?: THREE.Vector3) => THREE.Vector3) | null = null; const f = { u: 0 };
      tl.call(() => { gsap.killTweensOf(m.position); ride = this.fw.rocket(m.position.clone(), to, fly); }, [], t1 + 0.95);
      tl.to(f, { u: 1, duration: fly, ease: 'none', onUpdate: () => { if (!ride) return; ride(f.u, a); ride(Math.min(1, f.u + 0.02), b); m.position.copy(a); dir.subVectors(b, a); if (dir.lengthSq() > 1e-6) m.quaternion.setFromUnitVectors(up, dir.normalize()); }, onComplete: () => { m.visible = false; } }, t1 + 0.95);
      tl.call(() => this.fw.burst(to, it.letter.shell, it.letter.style.color, pace.crowd ? 3.4 : 3.9, 0, pace.crowd ? 0.55 : 1), [], t1 + 0.95 + fly);
    });
    const { own, all, beats, end } = pace, many = this.rest.length, every = Math.ceil(beats / Math.max(1, all * 5));
    this.rest.forEach((hex, i) => tl.call(() => { const beat = Math.floor((i * beats) / many), first = !i || Math.floor(((i - 1) * beats) / many) !== beat, p = pace.crowd && many <= 60 ? this.pairPoint(i + n) : this.skyPoint(i + n, 99); p.y += Math.sin(i * 4.3) * 1.4; this.fw.pop(p, hex, many > 60 ? 2 + (i % 3) * 0.3 : 2.7, first && beat % every === 0, first ? (pace.crowd ? 0.35 : 0.45) : 0); }, [], own - 0.2 + (Math.floor((i * beats) / many) / beats) * all));
    this.items.slice(0, 5).forEach((it, i) => tl.call(() => { const p = this.skyPoint(i * 2 + 1, 9); this.fw.burst(p, i % 3 === 2 ? 'willow' : it.letter.shell, it.letter.style.color, 3.1); }, [], end + 0.75 + i * 0.3));
    tl.call(cb.headline, [], end + 1.5); tl.call(() => { this.ambient(0.6); cb.done(); }, [], end + 5.2);
  }
  /** The same sky, shared by two: one on each side, so a pair never lands on top of each other. */
  private pairPoint(i: number) { const p = this.skyPoint(i >> 1, 99), half = 11 * Math.tan((this.camera.fov * Math.PI) / 360) * 2 * this.camera.aspect * 0.8, side = Math.min(half * 0.62, 11); p.x = (i % 2 ? 1 : -1) * side * (0.35 + ((i * 0.618) % 1) * 0.6); if (i % 2) p.y += 1.2 * Math.sin(i * 2.3); return p; }
  /** When everything happens: each envelope's launch, then the letters that don't fly as envelopes. Quick, but never a blur. */
  private showPace() {
    const n = this.items.length, r = this.rest.length, crowd = n + r >= CROWD, gap = crowd ? 0.42 : n > 8 ? 0.42 : 0.72, start = crowd ? 3.6 : 4, at = (i: number) => start + (crowd ? i >> 1 : i) * gap;
    const all = !r ? 0 : crowd ? Math.min(8, 0.6 + r * 0.11) : 1 + r * 0.3, beats = crowd ? Math.max(1, Math.min(Math.ceil(r / 2), Math.round(all / 0.24))) : Math.max(1, r), own = at(Math.max(0, n - 1)) + 2.3; return { crowd, at, own, all, beats, end: own + all };
  }
  /** How long playShow() takes. */
  get showSeconds() { return this.showPace().end + 5.2; }
  private untie() { for (const i of this.items) if (i.sheet.mesh.parent !== this.scene) this.scene.add(i.sheet.mesh); this.scene.add(this.bundle); this.pivot?.removeFromParent(); this.pivot = undefined; this.bundle.clear(); this.bundle.position.set(0, 0, 0); this.bundle.rotation.set(0, 0, 0); this.bundle.scale.setScalar(1); this.bundle.visible = true; }
  /** After the last firework: the spent kwitis drift down, unroll back into letters and settle in one pile, oldest on top. */
  gather(done: () => void) {
    this.stop(); this.untie(); const n = this.items.length, tl = (this.tl = gsap.timeline()), T = 0.011, top = CRATE.y + 0.006; this.ambient(0.35);
    const settle = (it: Item, i: number) => { const lv = n - 1 - i, m = it.sheet.mesh; m.visible = true; m.scale.setScalar(1); m.position.set(CRATE.x + Math.sin(i * 5.1) * 0.012, top + lv * T, CRATE.z + Math.cos(i * 3.7) * 0.01); m.rotation.set(-Math.PI / 2, 0, -0.16 + Math.sin(i * 7.3 + 1) * 0.1); it.sheet.u.uRoll.value = 0; it.sheet.u.uHeat.value = 0; it.sheet.u.uBend.value = 0.12; };
    if (this.reduced) { this.items.forEach(settle); this.twine(n * T); this.view('stack', 0); done(); return; }
    this.view('stack', 3.4); const gap = n + this.rest.length >= CROWD ? 0.12 : n > 8 ? 0.2 : 0.36;
    this.items.forEach((it, i) => { const lv = n - 1 - i, m = it.sheet.mesh, u = it.sheet.u, sx = Math.sin(i * 2.4 + 0.6) * 0.55, ph = i * 1.9, tx = CRATE.x + Math.sin(i * 5.1) * 0.012, tz = CRATE.z + Math.cos(i * 3.7) * 0.01, rz = -0.16 + Math.sin(i * 7.3 + 1) * 0.1, k = { v: 0 }, at = 0.5 + lv * gap;
      tl.call(() => { m.visible = true; m.scale.setScalar(1); u.uRoll.value = 1; u.uBend.value = 0; u.uHeat.value = 0.8; }, [], at); tl.to(u.uHeat, { value: 0, duration: 1.1 }, at + 0.1); tl.to(u.uRoll, { value: 0, duration: 1.05, ease: 'power2.inOut' }, at + 0.55); tl.to(u.uBend, { value: 1.7, duration: 0.6 }, at + 1.1); tl.to(u.uBend, { value: 0.12, duration: 0.7, ease: 'power2.out' }, at + 2.05);
      tl.to(k, { v: 1, duration: 2.7, ease: 'sine.inOut', onUpdate: () => { const v = k.v, q = 1 - v, sway = Math.sin(v * 10 + ph) * q; m.position.set(tx + sx * q * q + sway * 0.24, top + lv * T + 2.3 * q + Math.abs(sway) * 0.05, tz + 0.35 * q * Math.sin(ph) + Math.cos(v * 8 + ph) * q * 0.12); m.rotation.set(-Math.PI / 2 + q * (1.0 + 0.4 * Math.sin(ph)) + sway * 0.3, sway * 0.75, rz + q * 1.6 * Math.sin(ph + 1)); }, onComplete: () => { settle(it, i); this.onLand?.(); } }, at); });
    tl.call(() => this.twine(n * T), [], '+=0.15'); tl.call(done, [], '+=0.75');
  }
  private twine(h: number) {
    for (const i of this.items) this.bundle.attach(i.sheet.mesh); const mat = new THREE.MeshStandardMaterial({ color: '#d8402b', roughness: 0.9 }), y0 = CRATE.y + 0.002, y1 = CRATE.y + h + 0.012, g = new THREE.Group(), tube = (p: number[][], closed: boolean, r = 0.0042) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...(q as [number, number, number]))), closed, 'catmullrom', 0.2), 90, r, 7, closed), mat); m.castShadow = true; return m; }, a = SHEET_W / 2 + 0.012, b = SHEET_H / 2 + 0.012, my = (y0 + y1) / 2;
    g.add(tube([[-a, my, 0], [-a + 0.012, y1, 0], [0, y1 + 0.002, 0], [a - 0.012, y1, 0], [a, my, 0], [a - 0.012, y0, 0], [-a + 0.012, y0, 0]], true), tube([[0, my, -b], [0, y1 + 0.004, -b + 0.012], [0, y1 + 0.006, 0], [0, y1 + 0.004, b - 0.012], [0, my, b], [0, y0, b - 0.012], [0, y0, -b + 0.012]], true)); const Y = y1 + 0.012; for (const s of [1, -1]) { g.add(tube([[0, Y, 0], [s * 0.035, Y + 0.028, 0.02], [s * 0.085, Y + 0.026, 0.028], [s * 0.095, Y + 0.008, 0.004], [s * 0.05, Y + 0.006, -0.012]], true), tube([[0, Y, 0], [s * 0.03, Y + 0.006, 0.04], [s * 0.055, Y - 0.004, 0.085], [s * 0.09, Y - 0.006, 0.105]], false)); } const knot = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 12, 10), mat); knot.position.y = Y; g.add(knot);
    g.position.set(CRATE.x, 0, CRATE.z); g.rotation.y = -0.16; g.name = 'twine'; this.bundle.add(g); if (!this.reduced) { g.children.forEach((c, i) => gsap.from(c.scale, { x: 0.001, z: 0.001, duration: 0.5, delay: i * 0.05, ease: 'back.out(1.6)' })); gsap.fromTo(this.bundle.scale, { y: 1.5 }, { y: 1, duration: 0.5, ease: 'back.out(3)' }); }
  }
  /** Pull the string and hand the top letter to the reader. */
  untieAndOpen(done: () => void) { const tw = this.bundle.getObjectByName('twine'), m = this.items.find((i) => i.letter)?.sheet.mesh; if (this.reduced || !m) return done(); if (tw) tw.children.forEach((c, i) => gsap.to(c.scale, { x: 0.001, z: 0.001, duration: 0.3, delay: (5 - i) * 0.03, ease: 'power2.in' })); this.scene.attach(m); const f = this.camera.position.clone().lerp(this.look, 0.42); gsap.to(m.position, { x: f.x, y: f.y, z: f.z, duration: 0.75, delay: 0.25, ease: 'power2.inOut' }); gsap.to(m.rotation, { x: -0.72, y: 0.1, z: 0, duration: 0.75, delay: 0.25, ease: 'power2.inOut', onComplete: done }); }
  /** Keep them for later: the whole bundle goes back in the box and the door shuts. */
  tuck(done: () => void) {
    if (this.reduced) { this.bundle.visible = false; this.box.door.rotation.x = 0; this.view('sky', 0); return done(); } const o = new THREE.Vector3(CRATE.x, CRATE.y, CRATE.z), p = new THREE.Vector3(0, BOX.h * 0.14, -0.35).applyMatrix4(this.box.group.matrixWorld).sub(o), f = new THREE.Vector3(0, BOX.h * 0.4, 0.62).applyMatrix4(this.box.group.matrixWorld).sub(o), path = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(f.x * 0.3, 0.62, 0.25), f, p]), k = { v: 0 }; const pivot = (this.pivot = new THREE.Group()); pivot.position.copy(o); this.scene.add(pivot); pivot.attach(this.bundle);
    this.view('close', 1.3); this.tl = gsap.timeline(); this.tl.to(k, { v: 1, duration: 1.7, ease: 'power2.inOut', onUpdate: () => { pivot.position.copy(path.getPoint(k.v)).add(o); pivot.rotation.y = 0.58 * Math.min(1, k.v * 1.6); } }, 0.15).call(() => { this.onLand?.(); this.bundle.visible = false; this.scene.attach(this.bundle); this.scene.remove(pivot); }).to(this.box.door.rotation, { x: 0, duration: 0.55, ease: 'bounce.out' }).to(this.box.flag.rotation, { x: 0, duration: 0.4, ease: 'back.out(2)' }, '-=.15').call(() => { this.view('sky', 2.6); this.ambient(1); done(); }, [], '+=.35');
  }
  /** Leave the show: door open, letters gone, camera on the sky. */
  afterShow() { this.stop(); this.untie(); this.items.forEach((i) => (i.sheet.mesh.visible = false)); this.box.door.rotation.x = 1.95; this.box.flag.rotation.x = -Math.PI / 2; this.view('sky', 0); }
  beforeShow() { this.stop(); this.fw.clear(); this.restore(); this.ambient(0); this.view('mailbox', 0); }
  stop() { this.tl?.kill(); this.tl = undefined; for (const i of this.items) gsap.killTweensOf([i.sheet.mesh.position, i.sheet.mesh.rotation]); }
  setActive(on: boolean) { if (on === this.active) return; this.active = on; if (on) { this.settle = 0; this.last = performance.now(); this.loop(this.last); } else cancelAnimationFrame(this.raf); }
  private loop = (now: number) => { if (!this.active || !this.ready) return; this.raf = requestAnimationFrame(this.loop); if (now - this.last < 10) return; /* 120 Hz screens: 60 frames a second is plenty */ const raw = (now - this.last) / 1000; this.last = now; this.adapt(raw); /* before drawing: a new size wipes the canvas */ this.frame(Math.min(raw, 0.12)); };
  /** Drop resolution, then bloom, if a phone cannot keep up. */
  private adapt(dt: number) {
    if (document.hidden || dt > 0.25) return; if (++this.settle < 30) { this.pace = 16; return; } // the first frames are always slow
    this.pace += (dt * 1000 - this.pace) * 0.05; if (this.pace < 23 || this.settle < 75) return; this.settle = 0;
    if (this.dpr > 1.1) { this.dpr = Math.max(1, this.dpr * 0.78); this.resize(); } else if (!this.lowered) { this.lowered = true; this.bloom.enabled = false; } else return; keepFit({ dpr: this.dpr, plain: this.lowered });
  }
  frame(dt: number) {
    if (this.amb && !this.reduced && this.fw.time > this.nextAmb) { this.nextAmb = this.fw.time + (1.5 + Math.random() * 1.6) / this.amb; const L = this.items.length ? this.items[Math.floor(Math.random() * this.items.length)].letter : null, to = this.skyPoint(Math.floor(Math.random() * 9), 9); to.z -= 4; this.fw.rocket(new THREE.Vector3(to.x * 0.8, -5, to.z), to, 1.1); const col = L?.style.color ?? '#F3B73B', sh = L?.shell ?? 'peony'; gsap.delayedCall(1.1, () => this.active && this.fw.burst(to, Math.random() < 0.3 ? 'willow' : sh, col, 2.6 + Math.random() * 1.3)); }
    this.fw.update(dt); this.sparks.uniforms.uTime.value = this.fw.time; this.sky.update(this.fw); const c = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, 0); let sum = 0;
    for (const f of this.fw.flashes) { const k = this.fw.intensity(f); sum += k; c.x += f.color.r * k; c.y += f.color.g * k; c.z += f.color.b * k; dir.addScaledVector(f.pos, k); }
    this.place.flash?.(c); if (sum > 0.002) { this.burst.intensity = Math.min(sum, 2.2) * 2.3; this.burst.color.setRGB(c.x / sum, c.y / sum, c.z / sum); dir.divideScalar(sum); dir.z = Math.max(dir.z, -9); this.burst.position.copy(dir.normalize().multiplyScalar(14)).add(this.burst.target.position); if (this.burst.position.z < -9) this.burst.position.z = -9; } else this.burst.intensity = 0;
    const t = this.fw.time; if (!this.reduced) { this.place.tick?.(t); for (const x of this.things.values()) x.tick?.(t); } this.parol.rotation.y = Math.sin(t * 0.7) * 0.35; this.parol.rotation.z = Math.sin(t * 0.9 + 1) * 0.035; this.vault?.tick(dt); this.shake *= Math.exp(-dt * 7.5); const j = this.shake < 0.0004 ? 0 : this.shake; this.camera.lookAt(this.look.x + Math.sin(t * 0.31) * 0.012 + Math.sin(t * 71) * j, this.look.y + Math.sin(t * 0.43) * 0.01 + Math.sin(t * 83 + 1) * j, this.look.z); this.sparks.points.lookAt(this.camera.position);
    // Shadows are a second and third drawing of everything. So the street lamp and the fireworks take turns, and a firework only casts one while you'd notice it.
    this.tock ^= 1; if (this.tock) this.street.shadow.needsUpdate = true; else if (sum > 0.04) this.burst.shadow.needsUpdate = true; this.composer.render(dt); if (this.old.length) this.old.splice(0).forEach(scrap); this.onFrame?.(this.canvas);
  }
  private vault?: Capsule; /** Something heavy just landed. */ private shake = 0;
  async capsule(o: { ribbon: string; day: Date }): Promise<Vault | null> {
    const { Capsule } = await import('./capsule'); await this.whenReady; if (this.gone) return null; this.vault?.dispose(); this.stop(); this.fw.clear(); this.ambient(0); this.setLetters([]); this.sky.u.uClear.value = 1; this.box.group.updateMatrixWorld(true);
    const compile = async () => { this.renderer.setRenderTarget(this.composer.renderTarget1); const all = this.renderer.compileAsync(this.scene, this.camera); this.renderer.setRenderTarget(null); await Promise.race([all, new Promise((ok) => setTimeout(ok, 3000))]); };
    const mine = (this.vault = new Capsule({ scene: this.scene, camera: this.camera, look: this.look, box: this.box, parol: this.parol, bulbs: this.bulbs, reduced: this.reduced, jolt: (k) => { this.shake = Math.max(this.shake, k); }, px: () => this.fw.uniforms.uPx.value as number, compile }, o)); await mine.ready(); return this.vault === mine && !this.gone ? mine : null;
  }
  get time() { return this.fw.time; } set onBang(f: Bang | undefined) { this.fw.onBang = f; }
  salute(ls: Letter[]) { ls.slice(0, 5).forEach((l, i) => this.fw.burst(this.skyPoint(i * 2 + 1, 9), l.shell, l.style.color, 3.3, i * 0.16)); }
  /** One still picture, whatever size the phone's screen is. `mail` leaves that many envelopes lying around the box, with nobody's name on them. The rooftop goes on as it was. */
  async photo(W: number, H: number, o: { p: [number, number, number]; t: [number, number, number]; mail: number; bursts: { at: [number, number, number]; shell: Shell; color: string; r: number; age: number }[] }): Promise<HTMLCanvasElement | null> {
    await this.whenReady; const lying = this.items.slice(0, o.mail), blank: THREE.Texture[] = []; for (const { letter: l } of lying) { await breath(); const t = new THREE.CanvasTexture(drawFront(l.style, l.to, '', false, l.hand, l.ink)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; blank.push(t); }
    if (this.gone) { blank.forEach((t) => t.dispose()); return null; } const [out, g] = canvas(W, H);
    const pos = this.camera.position.clone(), look = this.look.clone(), alpha = this.sparks.uniforms.uAlpha.value, amb = this.amb, bang = this.fw.onBang, each = this.onFrame, tied = this.bundle.visible, door = this.box.door.rotation.x, flag = this.box.flag.rotation.x, bloom = this.bloom.enabled, items = this.items.map((i) => ({ i, seen: i.sheet.mesh.visible, map: i.sheet.mat.map }));
    try {
      items.forEach(({ i }, k) => { i.sheet.mesh.visible = k < lying.length; if (blank[k]) i.sheet.mat.map = blank[k]; }); if (!lying.length) this.bundle.visible = false; this.box.door.rotation.x = this.box.flag.rotation.x = 0; this.sparks.uniforms.uAlpha.value = 0; this.amb = 0; this.fw.onBang = this.onFrame = undefined; this.fw.clear();
      let left = Math.max(0, ...o.bursts.map((b) => b.age)); const all = left; o.bursts.forEach((b) => this.fw.burst(new THREE.Vector3(...b.at), b.shell, b.color, b.r, all - b.age)); while (left > 0) { this.fw.update(Math.min(left, 1 / 30)); left -= 1 / 30; }
      this.camera.position.set(...o.p); this.look.set(...o.t); this.bloom.enabled = true; this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.composer.setPixelRatio(1); this.composer.setSize(W, H); this.camera.zoom = 1; this.camera.clearViewOffset(); this.camera.aspect = W / H; this.camera.fov = 42; this.camera.updateProjectionMatrix(); this.fw.uniforms.uPx.value = H / (2 * Math.tan((42 * Math.PI) / 360));
      this.street.shadow.needsUpdate = this.burst.shadow.needsUpdate = true; this.frame(0.001); g.drawImage(this.canvas, 0, 0, W, H); // same task as the drawing, or the picture is already gone
    } finally {
      for (const { i, seen, map } of items) { i.sheet.mesh.visible = seen; i.sheet.mat.map = map; } blank.forEach((t) => t.dispose()); this.bundle.visible = tied; this.box.door.rotation.x = door; this.box.flag.rotation.x = flag; this.sparks.uniforms.uAlpha.value = alpha; this.amb = amb; this.nextAmb = this.fw.time + 0.4; this.fw.onBang = bang; this.onFrame = each; this.bloom.enabled = bloom; this.fw.clear(); this.camera.position.copy(pos); this.look.copy(look); this.street.shadow.needsUpdate = true; this.resize(); this.composer.render(0.001);
    }
    return out;
  }
  dispose() { this.vault?.dispose(); this.vault = undefined; this.gone = true; this.active = false; cancelAnimationFrame(this.raf); this.stop(); gsap.killTweensOf([this.camera.position, this.look, this.under]); this.ro.disconnect(); this.scene.traverse((x) => { const m = x as THREE.Mesh; m.geometry?.dispose(); for (const t of [m.material ?? []].flat()) { for (const v of Object.values(t)) if (v instanceof THREE.Texture) v.dispose(); t.dispose(); } }); this.scene.environment?.dispose(); this.composer.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); /* phones allow only a few of these at once */ }
}
