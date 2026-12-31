/** Our own letter: a dark, restless envelope in the night sky. It goes off like a firework, tumbles round, and hangs there until somebody asks who sent it. */
import * as THREE from 'three'; import gsap from 'gsap';
import { Fireworks } from './fireworks'; import { Stationery } from './stationery'; import type { EnvelopeStyle, Letter, Shell } from '../lib/types'; import type { Bang, Surprise, Who } from '../lib/stage';
const SMALL = 0.36; // the fireworks are built for a whole sky; here they go off round one envelope
export class SurpriseMail implements Surprise {
  private mail: Stationery; private fw = new Fireworks(0.8); private tl?: gsap.core.Timeline; private t = 0; private at: 'dark' | 'going' | 'air' | 'open' = 'dark'; private o = { shade: 0, y: 0, tip: 0, size: 1, wide: 1 }; private next = 0; onBang?: Bang; onPop?: () => void;
  constructor(private canvas: HTMLCanvasElement, s: EnvelopeStyle, w: Who, private how: { reduced?: boolean } = {}) {
    this.mail = new Stationery(canvas, s, w, { cancelled: true, reduced: how.reduced }); this.mail.table.visible = false; this.mail.shade(0); this.fw.group.scale.setScalar(SMALL); this.fw.group.position.z = -0.9; this.mail.scene.add(this.fw.group);
    this.fw.group.traverse((x) => { const m = (x as THREE.Mesh).material as THREE.ShaderMaterial; if (m?.isShaderMaterial) { m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; } }); // the page shows through this picture: a spent spark must leave nothing behind, not a black dot
    this.fw.onBang = (k, p, x, sh) => this.onBang?.(k, p, x, sh);
    this.mail.tick = (dt) => this.tick(dt); if (!how.reduced) gsap.fromTo(this.o, { size: 0.55 }, { size: 1, duration: 0.7, ease: 'elastic.out(1,.55)' });
  }
  set onSound(f: Stationery['onSound']) { this.mail.onSound = f; }
  private tick(dt: number) {
    this.t += dt; this.fw.uniforms.uPx.value = (this.canvas.height / (2 * Math.tan(Math.PI / 12))) * SMALL * 1.25; this.fw.update(dt); if (this.at === 'open') return; const e = this.mail.env, o = this.o;
    const [size, x, y] = this.spot(); let wob = 0, hop = 0, fat = 1; // restless: three quick shakes and a hop, then a breath, and again
    if (this.at === 'dark' && !this.how.reduced) { const c = (this.t % 1.5) / 1.5, k = c < 0.62 ? Math.sin((c / 0.62) * Math.PI) : 0; wob = Math.sin(this.t * 25) * 0.085 * k; hop = Math.abs(Math.sin((c / 0.62) * Math.PI * 2)) * 0.13 * k; fat = 1 + Math.sin(this.t * 19) * 0.045 * k; }
    if (this.at === 'air' && !this.how.reduced) { hop = Math.sin(this.t * 1.5) * 0.055; wob = Math.sin(this.t * 1.1) * 0.03; if (this.t > this.next) { this.next = this.t + 1.5 + Math.random() * 1.3; const [w, h] = this.half(); this.up = !this.up; this.bang((['peony', 'ring', 'chrysanthemum'] as const)[Math.floor(Math.random() * 3)], ['#F3B73B', '#E4476F', '#2B7FD0', '#2F9C8C'][Math.floor(Math.random() * 4)], (Math.random() - 0.5) * 1.3 * w, (this.up ? 0.42 + Math.random() * 0.2 : -0.42 - Math.random() * 0.16) * h, 1.5 + Math.random() * 0.6, 0.4); } }
    e.position.x = x; e.position.y = y + o.y + hop; e.rotation.z = o.tip + wob; e.scale.set(size * o.size * o.wide * fat, (size * o.size) / (o.wide * fat), size * o.size); this.mail.shade(o.shade);
  }
  /** How big, and where: clear of the note above it, or beside it when the phone lies on its side. */
  private spot() { const p = this.canvas.parentElement, w = p?.clientWidth || 1, h = p?.clientHeight || 1, v = 14 * Math.tan(Math.PI / 12), a = w / h, k = Math.min((v * a * 0.86) / 1.6, (v * 0.76) / 1.0875); return a < 0.75 ? [k, 0, h < 620 ? -0.2 : -0.06] : h < 520 ? [k * 0.8, v * a * 0.17, 0] : [Math.min(k, a < 1 ? 1.6 : 1.5), 0, -0.26]; }
  private up = false;
  /** From the middle to the right edge, and to the top. */
  private half() { const h = 7.9 * Math.tan(Math.PI / 12); return [(h * this.canvas.width) / Math.max(1, this.canvas.height), h] as const; }
  private bang(shell: Shell, hex: string, x: number, y: number, r: number, power = 1) { this.fw.burst(new THREE.Vector3(x, y, 0).divideScalar(SMALL), shell, hex, r, 0, power); }
  burst(done: () => void) {
    if (this.how.reduced) { this.o.shade = 1; this.at = 'air'; this.onPop?.(); return done(); } this.at = 'going'; const { o, mail } = this; gsap.killTweensOf(o); const tl = (this.tl = gsap.timeline());
    tl.to(o, { size: 0.8, wide: 1.16, y: -0.12, duration: 0.3, ease: 'power2.in' }, 0); for (let i = 0; i < 6; i++) tl.to(o, { tip: i % 2 ? 0.07 : -0.07, duration: 0.05, ease: 'none' }, i * 0.05); // draws itself in…
    tl.call(() => { this.onPop?.(); const [w] = this.half(); const [, x, y] = this.spot(); this.bang('chrysanthemum', '#F3B73B', x, y, 4.4, 0.7); this.bang('heart', '#E4476F', x, y + 0.2, Math.min(4.6, Math.max(3.2, (w * 1.15) / SMALL))); }, [], 0.3); // …and goes
    tl.to(o, { shade: 1, duration: 0.45, ease: 'power2.out' }, 0.32); tl.to(o, { y: 0.62, duration: 0.42, ease: 'power3.out' }, 0.3); tl.to(o, { y: 0, duration: 1.05, ease: 'bounce.out' }, 0.72); tl.to(o, { wide: 1, size: 1.12, duration: 0.35, ease: 'power2.out' }, 0.3); tl.to(o, { size: 1, duration: 1.1, ease: 'elastic.out(1.1,.4)' }, 0.75);
    tl.to(mail, { side: Math.PI * 5, duration: 1.45, ease: 'power3.out' }, 0.3); tl.fromTo(o, { tip: 0.4 }, { tip: 0, duration: 1.5, ease: 'elastic.out(1,.35)' }, 0.34); tl.call(() => { const [w, h] = this.half(); this.bang('crackle', '#F3B73B', Math.max(-1.5, -0.6 * w), 0.5 * h, 2.6, 0.5); }, [], 0.75); tl.call(() => { const [w, h] = this.half(); this.bang('peony', '#2B7FD0', Math.min(1.6, 0.62 * w), 0.62 * h, 2.8, 0.5); }, [], 1.05);
    tl.call(() => { mail.side = Math.PI; this.at = 'air'; this.t = 0; this.next = 1.2; done(); }, [], 1.95);
  }
  name(front: HTMLCanvasElement, done: () => void) {
    if (this.how.reduced) { this.mail.face(front); return done(); } const { o, mail } = this; mail.onSound?.('paper'); const tl = (this.tl = gsap.timeline());
    tl.to(o, { size: 0.9, duration: 0.14, ease: 'power2.in' }, 0); tl.to(mail, { side: Math.PI * 3, duration: 1.05, ease: 'power2.inOut' }, 0.05); tl.call(() => mail.face(front), [], 0.52); /* while its back is turned */ tl.to(o, { size: 1.1, duration: 0.4, ease: 'power2.out' }, 0.3); tl.to(o, { size: 1, duration: 0.8, ease: 'elastic.out(1.1,.4)' }, 0.8); tl.call(() => this.bang('heart', '#E4476F', 0, -0.52 * this.half()[1], 1.9, 0.7), [], 0.95); tl.call(() => { mail.side = Math.PI; done(); }, [], 1.2);
  }
  open(l: Letter, rect: { x: number; y: number; w: number; h: number }, done: () => void) { this.tl?.kill(); gsap.killTweensOf(this.o); this.at = 'open'; this.mail.shade(1); this.mail.side = Math.PI; const e = this.mail.env; e.scale.setScalar(this.spot()[0]); e.rotation.z = 0; if (!this.how.reduced) gsap.to(e.position, { x: 0, duration: 0.8, ease: 'power3.inOut' }); this.mail.open(l, rect, done); }
  hurry() { this.mail.hurry(); }
  dispose() { this.tl?.kill(); gsap.killTweensOf([this.o, this.mail, this.mail.env.position]); this.mail.tick = undefined; this.fw.group.traverse((x) => { const m = x as THREE.Mesh; if ((x as THREE.Sprite).isSprite) { (x as THREE.Sprite).material.map?.dispose(); (x as THREE.Sprite).material.dispose(); return; } m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); this.mail.dispose(); }
}
