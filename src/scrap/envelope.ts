/** One paper envelope, moved by hand: it's turned over, the wax is peeled off, the flap folds up and a folded letter comes out. Flat, no 3D. */
import type gsap from 'gsap';
import { bodyColor, canvas, drawBack, drawFront, drawLetter, drawLiner, drawPaper, drawWax, ENV_H, ENV_W, waxColor, type G } from '../lib/draw';
import type { EnvelopeShow, Who } from '../lib/stage'; import type { EnvelopeStyle, Letter } from '../lib/types'; import { fromCanvas, make, put, cut, type Pic } from './cut'; import { nudge, Shutter } from './stop';
const W = 160, H = (W * ENV_H) / ENV_W, FLAP = H * 0.6;
export class ScrapEnvelope implements EnvelopeShow {
  onSound?: (s: 'paper' | 'wax' | 'page') => void; private g: G; private sh = new Shutter(); private raf = 0; private last = performance.now(); private gone = false; private ro: ResizeObserver; private dirty = true; private tl?: gsap.core.Timeline;
  private pics!: { front: Pic; inside: Pic; pocket: Pic; flap: Pic; lining: Pic; wax: Pic }; private paper?: { face: HTMLCanvasElement; back: HTMLCanvasElement; w: number; h: number }; private d = 1; private z = 1; private cw = 1; private ch = 1;
  /** turn: 0 front, 1 back. flap: 0 shut, 1 open. */ private e = { x: 0, y: 0, r: 0, turn: 0, flap: 0, wx: 0, wy: 0, wr: 0, wax: 1, s: 1 }; private l = { on: false, out: false, x: 0, y: 0, s: 1, r: 0, top: 0, bot: 0 };
  constructor(private el: HTMLCanvasElement, private style: EnvelopeStyle, private who: Who, private o: { cancelled?: boolean; reduced?: boolean } = {}) { this.g = el.getContext('2d')!; this.size(); this.cutOut(); this.ro = new ResizeObserver(() => { this.size(); this.dirty = true; }); this.ro.observe(el.parentElement!); this.loop(this.last); }
  private size() { const p = this.el.parentElement, w = (this.cw = p?.clientWidth || 1), h = (this.ch = p?.clientHeight || 1); this.d = Math.min(devicePixelRatio || 1, 2); this.el.width = Math.round(w * this.d); this.el.height = Math.round(h * this.d); if (!this.tl) this.z = Math.min((w * 0.86) / W, (h * 0.76) / H, 3.4); }
  private cutOut() {
    const s = this.style, k = Math.min(6.4, this.z * this.d * 1.1), w = this.who, back = drawBack(s), liner = drawLiner(s, 1024, 700), body = bodyColor(s), tip = (g: G, i: number) => { g.beginPath(); g.moveTo(i, i * 0.4); g.lineTo(W - i, i * 0.4); g.bezierCurveTo(W * 0.66, FLAP * 0.62, W * 0.57, FLAP - i, W / 2, FLAP - i); g.bezierCurveTo(W * 0.43, FLAP - i, W * 0.34, FLAP * 0.62, i, i * 0.4); g.closePath(); };
    this.pics = { front: fromCanvas(drawFront(s, w.to, w.from, !!this.o.cancelled, w.hand, w.ink), W, k), inside: make(W, H, k, (g) => { g.fillStyle = body; g.fillRect(0, 0, W, H); g.drawImage(liner, 1.4, 1.4, W - 2.8, H - 2.8); g.fillStyle = 'rgba(20,8,0,.2)'; g.fillRect(0, 0, W, H); }, 0),
      pocket: make(W, H, k, (g) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.46, H * 0.5); g.quadraticCurveTo(W / 2, H * 0.55, W * 0.54, H * 0.5); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.save(); g.clip(); g.drawImage(back, 0, 0, W, H); g.restore(); for (const [o, c] of [[0, 'rgba(0,0,0,.28)'], [0.7, 'rgba(255,255,255,.4)']] as const) { g.strokeStyle = c; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, H + o); g.lineTo(W / 2, H * 0.46 + o); g.lineTo(W, H + o); g.stroke(); } }, 0),
      flap: make(W, FLAP, k, (g) => { tip(g, 0); g.save(); g.clip(); g.drawImage(back, 0, 0, W, H); g.restore(); g.strokeStyle = 'rgba(255,252,243,.75)'; g.lineWidth = 1; tip(g, 0.5); g.stroke(); }, 0), lining: make(W, FLAP, k, (g) => { tip(g, 0); g.fillStyle = body; g.fill(); tip(g, 5); g.clip(); g.drawImage(liner, 0, 0, W, W * 0.684); }, 0), wax: fromCanvas(drawWax(s.stamp, waxColor(s), 80), 31, k) }; this.dirty = true;
  }
  restyle(s: EnvelopeStyle, w: Who) { this.style = s; this.who = w; this.cutOut(); }
  private run() { this.sh.drop(this.tl); return this.sh.line(); }
  nudge() { if (this.o.reduced || this.tl) return; this.sh.line().to(this.e, { r: 0.07, y: -5, duration: 0.1 }).to(this.e, { r: -0.04, y: 0, duration: 0.1 }).to(this.e, { r: 0, duration: 0.1 }); }
  flip(v: boolean) { if (this.o.reduced) { this.e.turn = v ? 1 : 0; this.dirty = true; return; } this.sh.line().to(this.e, { turn: v ? 1 : 0, duration: 0.6, ease: 'none' }); }
  open(l: Letter, rect: { x: number; y: number; w: number; h: number }, done: () => void) {
    if (this.o.reduced) return done(); const k = this.d, full = drawLetter(l, rect.w, rect.h, Math.min(3, k)), w = W * 0.9, h = (w * rect.h) / rect.w; this.paper = { face: full, back: drawPaper('#F1EADB'), w, h }; const P = this.l, E = this.e, ph = h / 3; Object.assign(P, { on: true, out: false, x: 0, y: H / 2 - ph / 2 - 3, s: 1, r: 0, top: 0, bot: 0 });
    const cx = (rect.x + rect.w / 2 - this.cw / 2) / this.z, cy = (rect.y + rect.h / 2 - this.ch / 2) / this.z, big = rect.w / w / this.z, tl = (this.tl = this.run()); tl.call(() => this.onSound?.('paper'), [], 0.1).to(E, { turn: 1, duration: 0.6, ease: 'none' }, 0.1).to(E, { y: 26, duration: 0.6 }, 0.1);
    tl.to(E, { wr: 0.3, wy: -3, duration: 0.1 }, 0.9).to(E, { wr: -0.2, wy: -7, duration: 0.1 }, 1.0).call(() => this.onSound?.('wax'), [], 1.1).to(E, { wx: 46, wy: 30, wr: 1.4, duration: 0.3, ease: 'power1.in' }, 1.1).to(E, { wx: 64, wy: 190, wr: 2.4, duration: 0.3, ease: 'power1.in' }, 1.4);
    tl.to(E, { flap: 1, duration: 0.6, ease: 'none' }, 1.4).call(() => this.onSound?.('paper'), [], 2.0).to(P, { y: -H * 0.66, duration: 0.6, ease: 'power1.out' }, 2.1).set(P, { out: true, y: -H * 0.66 + 26 }, 2.7).set(E, { y: 26 }, 2.7);
    tl.to(E, { y: 380, r: 0.4, duration: 0.6, ease: 'power1.in' }, 2.8).to(P, { x: cx, y: cy, s: big, duration: 0.7, ease: 'power1.inOut' }, 2.8).call(() => this.onSound?.('page'), [], 3.2).to(P, { top: 1, duration: 0.5, ease: 'none' }, 3.1).to(P, { bot: 1, duration: 0.5, ease: 'none' }, 3.5).call(done, [], 4.1);
  }
  hurry() { this.sh.hurry(this.tl, 4); }
  send(done: () => void) { if (this.o.reduced) return done(); this.onSound?.('paper'); const tl = (this.tl = this.run()); tl.to(this.e, { y: 12, r: -0.05, duration: 0.2 }).to(this.e, { y: -(this.ch / this.z) * 0.8 - H, r: 0.5, s: 0.7, duration: 0.6, ease: 'power1.in' }).call(done, [], '+=0.1'); }
  private loop = (n: number) => { if (this.gone) return; this.raf = requestAnimationFrame(this.loop); const dt = Math.min((n - this.last) / 1000, 0.2); this.last = n; if (this.sh.tick(document.hidden ? 0 : Math.max(0, dt)) || this.dirty) this.draw(); };
  private draw() {
    this.dirty = false; const g = this.g, E = this.e, p = this.sh.pose, z = this.z * this.d, still = !!this.o.reduced, P = this.pics, boil = still ? 0 : this.tl ? p : Math.floor(p / 4); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.el.width, this.el.height); g.setTransform(z, 0, 0, z, this.el.width / 2, this.el.height / 2); g.imageSmoothingQuality = 'high';
    g.save(); g.translate(E.x + nudge(1, boil) * 0.5, E.y + nudge(2, boil) * 0.5); g.rotate(E.r + nudge(3, boil) * 0.006); g.scale(E.s, E.s); const c = Math.cos(E.turn * Math.PI), lift = this.tl ? 0.9 : 0.55, one = (pic: Pic, o: object = {}) => put(g, cut(pic, { lift, ...o }), 0, true);
    if (c > 0) { g.scale(Math.max(0.04, c), 1); one(P.front); } else { g.scale(Math.max(0.04, -c), 1); const f = Math.cos(E.flap * Math.PI); if (f < 0) one(P.lining, { y: -H / 2, py: 0, sy: f, lift: 0.2 }); one(P.inside); if (this.l.on && !this.l.out) this.sheet(g); one(P.pocket, { lift: 0.06 }); if (f >= 0) one(P.flap, { y: -H / 2, py: 0, sy: Math.max(0.05, f), lift: 0.1 + (1 - f) * 0.5 }); if (E.flap < 0.9 || E.wy > 20) one(P.wax, { x: E.wx, y: -H / 2 + FLAP - 7 + E.wy, r: E.wr, lift: Math.min(1, 0.1 + Math.abs(E.wy) / 40) }); }
    g.restore(); if (this.l.on && this.l.out) this.sheet(g);
  }
  /** The letter, folded in three. */
  private sheet(g: G) {
    const s = this.paper; if (!s) return; const L = this.l, { w, h } = s, ph = h / 3, F = s.face, side = (i: number) => g.drawImage(F, 0, (F.height * i) / 3, F.width, F.height / 3, -w / 2, 0, w, ph + 0.15), blank = () => g.drawImage(s.back, -w / 2, 0, w, ph); g.save(); g.translate(L.x + (this.tl && L.top < 1 ? nudge(5, this.sh.pose) * 0.5 : 0), L.y); g.scale(L.s, L.s); g.rotate(L.r);
    const top = -Math.cos(L.top * Math.PI), bot = -Math.cos(L.bot * Math.PI), y0 = -ph / 2; g.save(); g.shadowColor = 'rgba(20,8,0,.4)'; g.shadowBlur = 9 * this.d; g.shadowOffsetX = 2 * this.d; g.shadowOffsetY = 5 * this.d; g.fillStyle = '#FBF8EF'; g.fillRect(-w / 2, y0 - Math.max(0, top) * ph, w, ph * (1 + Math.max(0, top) + Math.max(0, bot))); g.restore();
    g.save(); g.translate(0, y0); side(1); g.restore(); const fold = (k: number, up: boolean) => { g.save(); g.translate(0, up ? y0 : y0 + ph); g.scale(1, Math.abs(k) < 0.04 ? 0.04 : Math.abs(k)); if (k > 0) { g.translate(0, up ? -ph : 0); side(up ? 0 : 2); } else { g.translate(0, up ? 0 : -ph); blank(); } g.fillStyle = `rgba(40,20,0,${0.16 * (1 - Math.abs(k))})`; g.fillRect(-w / 2, 0, w, ph); g.restore(); };
    fold(bot, false); fold(top, true); g.restore();
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.sh.clear(); this.ro.disconnect(); }
}
