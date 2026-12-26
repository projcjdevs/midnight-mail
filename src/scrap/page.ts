/**
 * The rooftop as a scrapbook page: brown paper, a torn night sky, cut-outs held down with tape. Flat, no 3D.
 * Each letter becomes a paper firework that stays on the page, sewn to the mailbox with thread. By the end of the show, the page is your year.
 * Units: the screen is 200 tall at zoom 1, x is 0 in the middle, y grows downwards.
 */
import type gsap from 'gsap';
import { bodyColor, canvas, drawBack, drawFront, hash, loadFonts, rng, type G } from '../lib/draw'; import { cutWord as word } from '../lib/pages';
import type { Bang, Shot, Stage, View } from '../lib/stage'; import type { EnvelopeStyle, Letter, Shell } from '../lib/types';
import { Burst, papers } from './burst'; import { cut, fromCanvas, make, put, type Cut, type Pic } from './cut'; import { BOX, clock, flags, ground, jeepney, kwitis, mailbox, parol, star, tag, twine, type BoxPics } from './props'; import { nudge, Shutter } from './stop';
const H = 200, SKY_TOP = -98, SKY_LOW = 112, ENV = 27, TOP = -160, LOW = 292;
/** This many envelopes fly out by themselves. With more, every other letter still gets its own firework. */
const FLY = 12, breath = () => new Promise<void>((ok) => setTimeout(ok));
const VIEWS: Record<View | 'whole', [number, number, number]> = { mailbox: [0, 100, 1], setup: [0, 163, 1], close: [0, 92, 1.22], sky: [0, 8, 1], stack: [0, 147, 1.8], whole: [0, 48, 0.5] };
interface Item { letter: Letter; c: Cut; home: { x: number; y: number; r: number }; rocket?: Pic }
interface Bit { c: Cut; vx: number; vy: number; vr: number; at: number }
const SPOTS = [[-27, 149, -0.13], [24, 151, 0.12], [-5, 158, 0.05], [37, 141, -0.2], [-39, 141, 0.18], [11, 144, -0.07]];
const plain = (l: Pick<Letter, 'style'>) => { const s = l.style; return s.color + s.pattern + s.stamp + s.stampColor; };
export class ScrapPage implements Stage {
  whenReady: Promise<void>; active = true; onBang?: Bang; onLand?: () => void; onPiece?: () => void; onFrame?: (c: HTMLCanvasElement) => void;
  private g: G; private sh = new Shutter(); private W = 92; private k = 4; private raf = 0; private last = 0; private gone = false; private ready = false; private reduced: boolean; private ro: ResizeObserver; private dirty = true;
  private cam = { x: 0, y: 100, z: 1 }; private camLine?: gsap.core.Timeline; private at: View | 'whole' = 'mailbox';
  private base?: HTMLCanvasElement; private X = 100; private pins?: HTMLCanvasElement; private pinG?: G; private pinX = 60;
  private name = ''; private color = '#C8321F'; private box?: BoxPics; private hop = { y: 0, r: 0 }; private door = { k: 0 }; private flag = { k: 0 };
  private items: Item[] = []; private rest: Letter[] = []; private paint = 0; private fired: Burst[] = []; private kept: Letter[] = []; private stars: { x: number; y: number; r: number; p: Pic }[] = [];
  private tl?: gsap.core.Timeline; private bits: Bit[] = []; private tie = { k: 0, h: 0 }; private stack = false; private year: Cut[] = []; private digits: Cut[][] = []; private digitPics = new Map<string, Pic>();
  private things?: { clock: ReturnType<typeof clock>; parol: Cut; flags: Pic[]; jeep: ReturnType<typeof jeepney> }; private left = 0; private sleeps = ''; private tagCut = cut(null, { r: -0.07 }); private jeepAt = { x: 0, on: false, y: 0 }; private nextJeep = 1.6; private nextHop = 4; private amb = 0; private nextAmb = 0; private idle?: gsap.core.Timeline;
  static async make(c: HTMLCanvasElement, o: { name: string; color: string; letters: Letter[]; reduced?: boolean }, wanted: () => boolean) { await breath(); await loadFonts(); return wanted() ? new ScrapPage(c, o) : null; }
  constructor(private el: HTMLCanvasElement, o: { name: string; color: string; letters: Letter[]; reduced?: boolean }) {
    this.g = el.getContext('2d', { alpha: false })!; this.reduced = !!o.reduced; this.name = o.name; this.color = o.color; const ro = (this.ro = new ResizeObserver(() => this.resize())); this.size(); this.setLetters(o.letters);
    this.whenReady = (async () => { await breath(); this.lay(); await breath(); this.props(); await breath(); this.paintBox(); this.ready = true; if (this.gone) return; ro.observe(this.el.parentElement!); if (this.active) this.loop(performance.now()); })();
  }
  get time() { return this.sh.time; }
  /* ---------- paper that is painted once ---------- */
  private size() { const p = this.el.parentElement, w = p?.clientWidth || 1, h = p?.clientHeight || 1, d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.9e6 / (w * h))); this.el.width = Math.round(w * d); this.el.height = Math.round(h * d); this.k = this.el.height / H; this.W = (this.el.width / this.el.height) * H; this.dirty = true; }
  private resize() { const p = this.el.parentElement; if (!p || this.gone || !p.clientHeight) return; const k = this.k, W = this.W; this.size(); if (Math.abs(this.k - k) / k < 0.004 && Math.abs(W - this.W) < 0.5) return this.draw(); const bar = Math.abs(this.k - k) / k < 0.14 && this.W <= this.X && this.W * 1.12 > this.X - 4; /* only the phone's address bar moved */ if (!bar) { this.lay(); this.props(); this.paintBox(); void this.dress(this.items); } this.place(); this.repin(); this.draw(); }
  private lay() { this.X = this.W + 4; this.base = ground(this.X, TOP, LOW, Math.max(this.W * 0.5 + 5, Math.min(this.W * 0.72, this.W * 0.5 + 60)), Math.min(this.k * 0.8, 3000 / (this.X * 2))); this.pinX = Math.min(this.W / 2, 128) + 10; this.repin(); }
  private props() { const k = this.k * 1.25; this.things = { clock: clock(k), parol: cut(parol(k), { py: 0, y: 49, x: -Math.min(31, this.W * 0.34) }), flags: flags(k), jeep: jeepney(k, this.items.length ? this.items.map((i) => bodyColor(i.letter.style)) : ['#F3B73B', '#7FC4AE', '#E4476F', '#5B7FC4']) }; this.sleeps = ''; this.clock(this.left); this.digitPics.clear(); }
  private paintBox() { this.box = mailbox(this.color, this.name, this.k * 1.35); this.dirty = true; }
  /** Paints envelopes one at a time, so a slow phone stays awake. */
  private async dress(list: Item[]) { const run = ++this.paint, k = this.k * 1.5; await loadFonts(); for (const i of list) { await breath(); if (this.gone || run !== this.paint) return; const l = i.letter; i.c.pic = fromCanvas(drawFront(l.style, l.to, l.from, false, l.hand, l.ink), ENV, k); this.dirty = true; } }
  setName(n: string) { if (n === this.name) return; this.name = n; if (this.ready) this.paintBox(); } setColor(c: string) { if (c === this.color) return; this.color = c; if (this.ready) this.paintBox(); }
  setLetters(ls: Letter[]) {
    const show = ls.slice(0, FLY), old = this.items, same = show.length === old.length && show.every((l, i) => { const a = old[i].letter; return a.id === l.id && a.from === l.from && a.to === l.to && plain(a) === plain(l); }); this.rest = ls.slice(FLY);
    if (same) old.forEach((i, k) => { i.letter = show[k]; }); else { this.items = show.map((letter, i) => { const [x, y, r] = SPOTS[i % 6], j = i > 5 ? 1 : 0; const home = { x: x + j * Math.sin(i * 12.9) * 7, y: y + j * (3 + Math.sin(i * 7.7) * 3), r: r + j * Math.sin(i * 4.1) * 0.2 }; return { letter, home, c: cut(old.find((o) => o.letter.id === letter.id && o.letter.from === letter.from && plain(o.letter) === plain(letter))?.c.pic ?? null, home) }; }); void this.dress(this.items.filter((i) => !i.c.pic)); }
    this.restore(); this.pinStars();
  }
  private get all() { return [...this.items.map((i) => i.letter), ...this.rest]; }
  /* ---------- the sky, and what stays on it ---------- */
  /** The stickers come off when the show starts. */ private starry = true;
  /** Spreads the fireworks out, always the same way for the same letters. */
  private spots(n: number) {
    const half = Math.min(this.W / 2, 118), low = 46, high = n > 14 ? -82 : -68, area = half * 2 * (low - high), R = Math.max(5.2, Math.min(24, half * 0.52, Math.sqrt((area * (n > 14 ? 0.86 : 0.66)) / (n * Math.PI)))), r = rng(n * 131 + 7), out: { x: number; y: number; R: number }[] = [];
    if (n === 1) return [{ x: 0, y: -14, R: Math.min(27, half * 0.6) }]; for (let i = 0; i < n; i++) { let best = { x: 0, y: 0 }, far = -1e9; for (let t = 0; t < 60; t++) { const x = (r() * 2 - 1) * Math.max(2, half - R * 1.02), y = high + R * 0.5 + r() * (low - high - R * 0.7); let d = 1e3; for (const o of out) d = Math.min(d, Math.hypot(o.x - x, o.y - y)); if (d > far) { far = d; best = { x, y }; } } out.push({ ...best, R: R * (0.9 + r() * 0.22) }); } return out;
  }
  private made(ls: Letter[], stays = true) { return this.spots(ls.length).map((s, i) => new Burst(s.x, s.y, s.R, ls[i].style, ls[i].shell, hash(ls[i].id) % 9973, stays)); }
  /** A star sticker for every letter that's waiting. */
  private pinStars() { if (!this.ready && !this.base) { this.dirty = true; return; } this.repin(); }
  private repin() {
    if (!this.base) return; const k = Math.min(this.k, 2400 / (this.pinX * 2)); if (!this.pins || this.pins.width !== Math.round(this.pinX * 2 * k) || this.pins.height !== Math.round((SKY_LOW - SKY_TOP) * k)) { const [c, g] = canvas(this.pinX * 2 * k, (SKY_LOW - SKY_TOP) * k); this.pins = c; this.pinG = g; }
    const g = this.pinG!, c = this.pins; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, this.pinX * k, -SKY_TOP * k); const done = this.fired.filter((b) => b.stays && b.k >= 1);
    this.stars = []; if (this.starry && !this.fired.some((b) => b.stays)) { const ls = this.all.slice(0, 70), r = rng(23), half = Math.min(this.W / 2 - 4, 110); ls.forEach((l, i) => { let x = 0, y = 0; for (let t = 0; t < 40; t++) { x = (r() * 2 - 1) * half; y = i < 8 ? 55 + r() * 36 : -80 + r() * 172; if (Math.hypot(x - 27, y - 68) > 19 && !(Math.abs(x) < 24 && y > 74) && !(Math.abs(x + 31) < 13 && y > 46 && y < 86) && !this.stars.some((s) => Math.hypot(s.x - x, s.y - y) < 6.5)) break; } this.stars.push({ x, y, r: (r() - 0.5) * 0.9, p: star(l.style.color, this.k * 1.2) }); }); for (const s of this.stars) put(g, cut(s.p, { x: s.x, y: s.y, r: s.r }), 0, true); }
    for (const b of done) b.sew(g, { x: BOX.mx, y: BOX.my }); for (const b of done) b.draw(g, this.k * 1.1, 0, true); this.dirty = true;
  }
  /** Glues one down for good. */
  private glue(b: Burst) { b.k = b.thread = 1; if (this.pinG) { b.draw(this.pinG, this.k * 1.1, 0, true); } this.dirty = true; }
  keepsake(ls: Letter[]) { this.salute(ls); this.amb = 0; this.view(ls.length ? 'whole' : 'sky', 0); }
  salute(ls: Letter[]) { this.fired = this.made(ls); for (const b of this.fired) b.k = b.thread = 1; this.kept = ls; this.repin(); }
  /* ---------- where we look ---------- */
  view(v: View | 'whole', dur = 1.6) { this.at = v; const [x, y, z] = this.frame(v), c = this.cam; this.sh.drop(this.camLine); if (this.reduced || !dur) { Object.assign(c, { x, y, z }); this.dirty = true; return; } this.camLine = this.sh.line().to(c, { x, y, z, duration: dur, ease: 'power2.inOut' }); }
  private frame(v: View | 'whole') { const [x, y, z] = VIEWS[v]; return v === 'setup' && this.W > 150 ? [0, 118, 1] : [x, y, z]; }
  private place() { const [x, y, z] = this.frame(this.at); if (!this.camLine || !this.sh.busy) Object.assign(this.cam, { x, y, z }); }
  ambient(rate: number) { this.amb = this.kept.length ? 0 : rate; this.nextAmb = this.sh.time + 0.8; }
  /** Numbers for the clock's hands, and how many sleeps are left. */
  clock(left: number) { if (left !== this.left) { this.left = left; this.dirty = true; } const d = Math.floor(left / 86400), t = left <= 0 ? '' : d ? `${d} more ${d === 1 ? 'sleep' : 'sleeps'}` : 'tonight!'; if (t === this.sleeps || !this.ready && !this.things) return; this.sleeps = t; this.tagCut.pic = t ? tag(t, this.k * 1.2) : null; }
  /* ---------- small events ---------- */
  private pop(b: Burst, o: { loud?: number; dur?: number } = {}) { this.fired.push(b); if (o.loud) this.onBang?.('burst', o.loud, b.x / 60, b.shell); const tl = this.sh.line(); tl.to(b, { k: 1, duration: o.dur ?? 0.9, ease: 'none' }); if (b.stays) tl.call(() => this.glue(b)); else tl.to(b, { fall: 1, duration: 1.4, ease: 'none' }, '+=1.7').call(() => { this.fired = this.fired.filter((x) => x !== b); }); return tl; }
  volley(hex: string, shell: Shell, n = 3) { if (this.reduced) return; const st: EnvelopeStyle = { color: hex, pattern: 'gingham', stamp: 'firework', stampColor: '#1F3FA8' }, half = Math.min(this.W / 2, 90); for (let i = 0; i < n; i++) this.sh.after(0.2 + i * 0.6, () => this.pop(new Burst((nudge(i, 3) * 0.7) * half, -46 + ((i * 37) % 90), 13 + nudge(i, 9) * 3, st, i % 2 ? 'peony' : shell, i * 7 + 1, false), { loud: 0.7 })); }
  private drift() { // now and then, someone nearby can't wait
    const l = this.all[Math.floor(Math.random() * this.all.length)], high = this.at === 'sky', half = this.W / 2 - 8, u = Math.random(), side = Math.random() < 0.5 ? -1 : 1, [x, y] = high ? [(u * 2 - 1) * half, -70 + Math.random() * 120] : half > 62 ? [side * (54 + u * (half - 54)), 40 + Math.random() * 40] : Math.random() < 0.5 ? [-15 + u * 18, 63 + Math.random() * 5] : [-half + u * 6, 97 + Math.random() * 6], /* never on top of the clock or the lantern */ b = new Burst(x, y, high ? 9 + Math.random() * 6 : 6 + Math.random() * 2.5, l?.style ?? { color: '#F3B73B', pattern: 'gingham', stamp: 'firework', stampColor: '#C8321F' }, l?.shell ?? 'peony', Math.floor(Math.random() * 999), false); this.pop(b, { loud: high ? 0.4 : 0.22 });
  }
  private drive() { const go = this.jeepAt, far = this.W / 2 / this.cam.z + 22; go.on = true; go.x = -far; this.sh.line().to(go, { x: far, duration: Math.max(4.5, far / 11), ease: 'none' }).call(() => { go.on = false; }); }
  private jump() { if (this.idle && this.sh.busy) this.sh.drop(this.idle); const h = this.hop; this.idle = this.sh.line().to(h, { y: 1.6, duration: 0.1 }).to(h, { y: -4.5, r: -0.045, duration: 0.2, ease: 'power2.out' }).to(h, { y: 0, r: 0.03, duration: 0.2, ease: 'power2.in' }).to(h, { r: 0, duration: 0.1 }).to(this.flag, { k: 0.35, duration: 0.1 }, 0.1).to(this.flag, { k: 0, duration: 0.2 }, 0.4); }
  /** A big cut-out number, slapped on top of the last one. */
  write(text: string | null) {
    if (this.reduced) this.digits = [];
    for (const old of this.digits) for (const c of old) { if (c.live && c.sy !== 1) continue; c.live = true; this.sh.line().to(c, { y: `+=${H * 0.75}`, r: `+=${nudge(c.id, 2) * 0.8}`, duration: 0.5, ease: 'power2.in' }).call(() => { c.on = false; }); } this.digits = this.digits.filter((d) => d.some((c) => c.on)).slice(-1); if (text === null || !text) return;
    const l = this.all[(Number(text) || 0) % Math.max(1, this.all.length)]?.style ?? { color: '#D9574A', pattern: 'gingham', stamp: '2026', stampColor: '#1F3FA8' }, tall = Math.min(78, this.W * 0.72), chars = [...text], ps = chars.map((c, i) => { const id = c + i + plain({ style: l }); let p = this.digitPics.get(id); if (!p) { const q = word(c, l, 0, 0.7, 9, i + 1)[0].c; p = fromCanvas(q, (tall * q.width) / q.height, this.k); this.digitPics.set(id, p); } return p; }), wide = ps.reduce((a, p) => a + p.w * 0.84, 0); let x = -wide / 2;
    this.digits.push(ps.map((p, i) => { const c = cut(p, { x: x + p.w * 0.42, y: 96 + nudge(i, Number(text)) * 3, r: nudge(i + 5, Number(text)) * 0.12, lift: 1, live: true }); x += p.w * 0.84; if (this.reduced) { c.lift = 0; c.live = false; return c; } c.sx = c.sy = 1.5; this.sh.line().to(c, { sx: 1.12, sy: 1.12, lift: 0.6, duration: 0.1 }).to(c, { sx: 1, sy: 1, lift: 0, duration: 0.1 }).call(() => { c.live = false; this.onPiece?.(); }); return c; }));
  }
  /** 2027, one numeral at a time, on the empty half of the page. */
  private newYear() { const st: EnvelopeStyle = { color: '#C8321F', pattern: 'gingham', stamp: '2026', stampColor: '#1F3FA8' }, tall = Math.min(56, this.W * 0.62), ps = [...'2027'].map((c, i) => { const q = word(c, st, 0, 0.7, 9, i + 2)[0].c; return fromCanvas(q, (tall * q.width) / q.height, this.k * 0.8); }), wide = ps.reduce((a, p) => a + p.w * 0.88, 0); let x = -wide / 2; this.year = ps.map((p, i) => { const c = cut(p, { x: x + p.w * 0.44, y: 186 + nudge(i, 2) * 3, r: nudge(i, 5) * 0.1, on: false, live: true, lift: 1, sx: 1.5, sy: 1.5 }); x += p.w * 0.88; this.sh.line().set(c, { on: true }, 0.1 + i * 0.3).to(c, { sx: 1, sy: 1, lift: 0, duration: 0.2 }, 0.1 + i * 0.3).call(() => { c.live = false; this.onPiece?.(); }); return c; }); }
  private confetti(n: number, from: Letter[]) { if (this.reduced || !from.length) return; const half = this.W / 2 / this.cam.z, top = this.cam.y - H / 2 / this.cam.z; for (let i = 0; i < n; i++) { const st = from[i % from.length].style, p = papers(st, this.k * 1.1).get((['strip', 'dot', 'star', 'petal'] as const)[i % 4], (i % 3) as 0 | 1 | 2, 3 / this.cam.z, (i % 4 ? 2.4 : 1.2) / this.cam.z); this.bits.push({ c: cut(p, { x: nudge(i, 1) * half, y: top - 6, r: i, live: true, lift: 0.5 }), vx: nudge(i, 2) * 5, vy: (17 + nudge(i, 3) * 6) / this.cam.z, vr: nudge(i, 4) * 4, at: this.sh.time + (i / n) * 3.4 }); } }
  /* ---------- the show ---------- */
  private pace() { const n = this.items.length, r = this.rest.length, all = n + r, gap = all <= 4 ? 1.15 : all <= 8 ? 0.8 : all < 15 ? 0.6 : 0.4, first = 2.7, own = first + Math.max(0, n - 1) * gap + 2, more = Math.min(9, r * 0.17), end = own + more; return { gap, first, own, more, end }; }
  get showSeconds() { return this.pace().end + 5; }
  playShow(cb: { headline: () => void; done: () => void }) {
    this.stop(); const ls = this.all; this.kept = ls; this.fired = []; this.bits = []; this.year = []; this.restore(); this.write(null); const plan = this.made(ls); this.starry = false; this.repin(); this.jeepAt.on = false;
    if (this.reduced) { this.fired = plan; for (const b of plan) b.k = b.thread = 1; this.items.forEach((i) => { i.c.on = false; }); this.door.k = 1; this.repin(); this.view('whole', 0); cb.headline(); cb.done(); return; }
    const { gap, first, own, more, end } = this.pace(), tl = (this.tl = this.sh.line()), n = this.items.length; this.view('close', 0.5); tl.to(this.flag, { k: 1, duration: 0.3 }, 0.1).to(this.door, { k: 1, duration: 0.5, ease: 'power2.in' }, 0.4).call(() => this.onLand?.(), [], 0.9);
    this.items.forEach((it, i) => { // every envelope hops off the page and into the box…
      const c = it.c, t = 0.8 + (i * 0.9) / Math.max(4, n); tl.set(c, { live: true, lift: 0.8 }, t).to(c, { x: BOX.mx, y: BOX.my - 20, r: 0, sx: 0.8, sy: 0.8, duration: 0.3, ease: 'power1.out' }, t).to(c, { y: BOX.my + 4, sx: 0.5, sy: 0.4, duration: 0.2, ease: 'power1.in' }, t + 0.3).set(c, { on: false }, t + 0.5); if (i % 2 === 0) tl.call(() => this.onPiece?.(), [], t);
    }); tl.call(() => this.view('sky', 1.1), [], 1.9);
    this.items.forEach((it, i) => { // …then comes out folding itself into a kwitis
      const c = it.c, b = plan[i], t = first + i * gap, side = i % 2 ? 1 : -1, hx = Math.max(-this.W * 0.3, Math.min(this.W * 0.3, b.x * 0.4 + side * 8)), fly = { u: 0 }, a = Math.atan2(b.y - 50, b.x - hx) + 1.5708, flat = c.pic; it.rocket ??= kwitis(this.rocketFill(it.letter.style), this.k * 1.2);
      tl.set(c, { on: true, x: BOX.mx, y: BOX.my, r: side * 0.4, sx: 0.4, sy: 0.4, lift: 0.8 }, t).call(() => this.jumpNow(), [], t).to(c, { x: hx, y: 50, r: -side * 0.15, sx: 0.95, sy: 0.95, duration: 0.5, ease: 'power2.out' }, t).to(c, { sy: 0.5, r: 0, duration: 0.2, ease: 'none' }, t + 0.6).to(c, { sx: 0.3, sy: 0.42, duration: 0.1 }, t + 0.8);
      tl.call(() => { c.pic = it.rocket!; c.sx = c.sy = 1; c.r = a * 0.4; this.onPiece?.(); }, [], t + 0.9).set(c, { r: a }, t + 1.0).call(() => this.onBang?.('launch', 1, hx / 60), [], t + 1.0).to(fly, { u: 1, duration: 0.6, ease: 'power1.in', onUpdate: () => { c.x = hx + (b.x - hx) * fly.u; c.y = 50 + (b.y - 50) * fly.u; } }, t + 1.0).call(() => this.fired.push(b), [], t + 0.2).to(b, { thread: 1, duration: 1.4, ease: 'power1.in' }, t + 0.2);
      tl.call(() => { c.on = false; c.pic = flat; this.boom(b, i); }, [], t + 1.6);
    });
    this.rest.forEach((_, i) => { const b = plan[n + i], t = own - 0.3 + (i / Math.max(1, this.rest.length)) * more; tl.call(() => this.fired.push(b), [], t).to(b, { thread: 1, duration: 0.4, ease: 'none' }, t).call(() => this.boom(b, i, 0.5), [], t + 0.4); });
    tl.call(() => { this.view('whole', 1.3); this.confetti(46, ls); }, [], end + 0.5).call(() => this.newYear(), [], end + 1.7).call(cb.headline, [], end + 1.6).call(cb.done, [], end + 5);
  }
  private rocketFill(st: EnvelopeStyle) { const [c, g] = canvas(128, 128); g.drawImage(drawBack(st), 0, 0, 500, 340, 0, 0, 128, 128); const p = g.createPattern(c, 'repeat')!; p.setTransform(new DOMMatrix().scale(12 / 128, 12 / 128)); return p; }
  private jumpNow() { const h = this.hop; h.y = -3.4; h.r = nudge(this.sh.pose, 5) * 0.05; this.sh.line().to(h, { y: 0, r: 0, duration: 0.2 }); }
  /** Louder for the first few, so a full mailbox isn't a wall of noise. */
  private boom(b: Burst, i: number, loud = 1) { if (loud === 1 || i % 3 === 0) this.onBang?.('burst', loud, b.x / 60, b.shell); const tl = this.sh.line(); tl.to(b, { k: 1, duration: 0.8, ease: 'none' }).call(() => this.glueLater(b)); }
  /** Threads lie under every firework, so gluing one down repaints the sky, but never twice in one picture. */
  private due = false; private glueLater(b: Burst) { b.k = b.thread = 1; if (this.due) return; this.due = true; this.sh.after(0.1, () => { this.due = false; this.repin(); }); }
  /** The envelopes come back down, one by one, into a stack, oldest on top. */
  gather(done: () => void) {
    this.stop(); this.year = []; const n = this.items.length, X = 0, Y = 150, rest = (i: number) => { const lv = n - 1 - i; return { x: X + nudge(i, 7) * 1.1 - lv * 0.12, y: Y + lv * 0.75 - (n - 1) * 0.4, r: -0.05 + nudge(i, 8) * 0.07 }; }; this.stack = true; this.tie.k = 0; this.tie.h = n;
    if (this.reduced) { this.items.forEach((it, i) => Object.assign(it.c, rest(i), { on: true, sx: 1, sy: 1, lift: 0, live: false })); this.tie.k = 1; this.view('stack', 0); return done(); }
    this.view('stack', 1.5); const tl = (this.tl = this.sh.line()), gap = n > 8 ? 0.18 : 0.32; this.items.forEach((it, i) => { const lv = n - 1 - i, c = it.c, e = rest(i), t = 0.7 + lv * gap; tl.set(c, { on: true, live: true, x: e.x + nudge(i, 1) * 34, y: 60, r: nudge(i, 2) * 0.9, sx: 1, sy: 1, lift: 1 }, t).to(c, { x: e.x - nudge(i, 1) * 9, y: 112, r: -nudge(i, 2) * 0.5, duration: 0.5, ease: 'none' }, t).to(c, { x: e.x, y: e.y, r: e.r, duration: 0.4, ease: 'power1.in' }, t + 0.5).set(c, { lift: 0, live: false }, t + 0.9).call(() => this.onLand?.(), [], t + 0.9); });
    tl.to(this.tie, { k: 1, duration: 0.7, ease: 'none' }, '+=0.2').call(() => this.onPiece?.(), [], '<').call(done, [], '+=0.2');
  }
  untieAndOpen(done: () => void) { const c = this.items[0]?.c; if (this.reduced || !c) return done(); const tl = (this.tl = this.sh.line()); tl.to(this.tie, { k: 0, duration: 0.4, ease: 'none' }, 0).set(c, { live: true, lift: 1 }, 0.4).to(c, { y: 140, sx: 1.5, sy: 1.5, r: 0, duration: 0.4, ease: 'power1.inOut' }, 0.4).call(done, [], 0.9); }
  tuck(done: () => void) {
    if (this.reduced) { this.items.forEach((i) => { i.c.on = false; }); this.tie.k = 0; this.stack = false; this.door.k = 0; this.view('whole', 0); return done(); } const tl = (this.tl = this.sh.line()), o = { x: 0, y: 0, s: 1 }, from = this.items.map((i) => ({ x: i.c.x, y: i.c.y })), all = () => this.items.forEach((i, k) => { i.c.x = from[k].x * o.s + o.x; i.c.y = 150 + (from[k].y - 150) * o.s + o.y; i.c.sx = i.c.sy = o.s; }); this.view('close', 0.9); this.items.forEach((i) => { i.c.live = true; i.c.lift = 0.8; });
    tl.to(this.tie, { k: 0, duration: 0.2 }, 0).to(o, { y: -76, s: 0.8, duration: 0.5, ease: 'power1.out', onUpdate: all }, 0.3).to(o, { y: -48, s: 0.4, duration: 0.3, ease: 'power1.in', onUpdate: all }, 0.8).call(() => { this.items.forEach((i) => { i.c.on = false; }); this.stack = false; this.onLand?.(); this.jumpNow(); }, [], 1.1).to(this.door, { k: 0, duration: 0.4, ease: 'none' }, 1.2).to(this.flag, { k: 0, duration: 0.2 }, 1.6).call(() => { this.view('whole', 1.2); done(); }, [], 1.9);
  }
  private restore() { this.stack = false; this.tie.k = 0; for (const i of this.items) Object.assign(i.c, i.home, { on: true, sx: 1, sy: 1, lift: 0, live: false }); this.door.k = this.flag.k = 0; this.hop.y = this.hop.r = 0; this.dirty = true; }
  beforeShow() { this.stop(); this.fired = []; this.kept = []; this.bits = []; this.year = []; this.digits = []; this.restore(); this.amb = 0; this.starry = true; this.repin(); this.view('mailbox', 0); }
  afterShow() { this.stop(); this.fired = []; this.kept = []; this.bits = []; this.year = []; this.items.forEach((i) => { i.c.on = false; }); this.stack = false; this.tie.k = 0; this.door.k = 1; this.starry = false; this.repin(); this.view('sky', 0); }
  stop() { this.sh.clear(); this.due = false; this.tl = this.camLine = this.idle = undefined; this.jeepAt.on = false; this.hop.y = this.hop.r = 0; this.fired = this.fired.filter((b) => b.stays); for (const b of this.fired) b.k = b.thread = 1; this.place(); this.dirty = true; }
  move(host: HTMLElement, o: { name: string; color: string; letters: Letter[] }) { this.ro.disconnect(); host.append(this.el); this.ro.observe(host); this.onFrame = undefined; this.setName(o.name); this.setColor(o.color); this.beforeShow(); this.setLetters(o.letters); this.nextJeep = this.sh.time + 2; this.resize(); this.setActive(true); }
  setActive(on: boolean) { if (on === this.active) return; this.active = on; if (on) { this.last = performance.now(); this.dirty = true; if (this.ready) this.loop(this.last); } else cancelAnimationFrame(this.raf); }
  private loop = (now: number) => { if (!this.active || !this.ready || this.gone) return; this.raf = requestAnimationFrame(this.loop); const dt = Math.min((now - this.last) / 1000, 0.25); this.last = now; if (this.sh.tick(dt)) { this.live(); this.draw(); } else if (this.dirty) this.draw(); };
  /** What the page does when nobody asks it for anything. */
  private live() {
    const t = this.sh.time, calm = !this.tl && !this.digits.length; for (const b of this.bits) if (t >= b.at) { b.c.y += b.vy / 10; b.c.x += (b.vx + Math.sin(t * 3 + b.vr) * 7) / 10; b.c.r += b.vr / 10; b.c.sy = Math.cos(t * 5 + b.vr * 9); } const low = this.cam.y + H / 2 / this.cam.z + 8; this.bits = this.bits.filter((b) => b.c.y < low);
    if (this.reduced) return; if (calm && this.at !== 'sky' && this.at !== 'setup' && t > this.nextJeep) { this.nextJeep = t + 17; this.drive(); } if (calm && this.items.length && this.door.k === 0 && this.at === 'mailbox' && t > this.nextHop) { this.nextHop = t + 6.5; this.jump(); } if (this.amb && t > this.nextAmb) { this.nextAmb = t + (2.2 + Math.random() * 2) / this.amb; this.drift(); }
  }
  private draw() { this.dirty = false; this.scene(this.g, this.el.width, this.el.height, this.cam); this.onFrame?.(this.el); }
  /** One picture of the page. */
  private scene(g: G, pw: number, ph: number, cam: { x: number; y: number; z: number }, o: { still?: boolean; mail?: (Pic | null)[]; box?: boolean } = {}) {
    if (!this.base) return; const p = o.still ? 0 : this.sh.pose, z = (ph / H) * cam.z, still = !!o.still, W = pw / (ph / H); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'medium'; g.fillStyle = '#C29C70'; g.fillRect(0, 0, pw, ph); g.setTransform(z, 0, 0, z, pw / 2 - cam.x * z, ph / 2 - cam.y * z); g.drawImage(this.base, -this.X, TOP, this.X * 2, LOW - TOP);
    const T = this.things, tick = Math.floor(p / 5), wide = W / 2 + 6; if (T) { // bunting, clock, lantern
      const sag = (x: number) => 45 + 9 * (1 - (x / wide) ** 2); g.strokeStyle = '#F4E7C6'; g.lineWidth = 0.4; g.beginPath(); for (let x = -wide; x <= wide; x += 3) x === -wide ? g.moveTo(x, sag(x)) : g.lineTo(x, sag(x)); g.stroke(); let i = 0; for (let x = -wide + 4; x < wide; x += 8.2, i++) put(g, { ...cut(T.flags[i % 6]), id: i + 40, x, y: sag(x), py: 0, r: (-2 * 9 * x) / wide / wide + nudge(i, Math.floor((p + i) / 6)) * 0.12 * (still ? 0 : 1) }, p, true);
    }
    if (this.pins) g.drawImage(this.pins, -this.pinX, SKY_TOP, this.pinX * 2, SKY_LOW - SKY_TOP);
    if (T) { T.parol.r = still ? 0.04 : Math.sin(p * 0.21) * 0.11; g.strokeStyle = '#F4E7C6'; g.lineWidth = 0.4; put(g, T.parol, p, still);
      const cx = 27, cy = 68, f = cut(T.clock.face, { x: cx, y: cy, r: 0.05 }); f.id = 31; put(g, f, p, still); const m = this.left > 0 ? (this.left % 43200) / 60 : 0, hr = -m / 720, mi = -m / 60; for (const [pic, a] of [[T.clock.hour, hr], [T.clock.minute, mi]] as const) put(g, cut(pic, { x: cx, y: cy, px: 0.12, r: a * 6.28319 - 1.5708 + 0.05 + (still ? 0 : nudge(tick, 3) * 0.012), lift: 0.12 }), p, true); put(g, cut(T.clock.pin, { x: cx, y: cy }), p, true); }
    if (!still && this.stars.length) { const s = this.stars[Math.floor(p / 4) % this.stars.length]; put(g, cut(s.p, { x: s.x, y: s.y, r: s.r + 0.3, sx: p % 4 < 2 ? 1.5 : 1.2, sy: p % 4 < 2 ? 1.5 : 1.2, lift: 0.4 }), p, true); }
    if (!still) { const now = this.fired.filter((b) => !b.stays || b.k < 1); for (const b of now) if (b.stays) b.sew(g, { x: BOX.mx, y: BOX.my }); for (const b of now) if (b.k > 0) b.draw(g, this.k * 1.1, p); }
    if (T && this.jeepAt.on && !still) { const q = this.jeepAt, up = [0, -0.9, -0.2, -1.2][p % 4]; for (const s of [6.6, 26.4]) put(g, cut(T.jeep.wheel, { x: q.x - 17 + s, y: 133.4, r: p * 0.7 }), p, true); put(g, cut(T.jeep.body, { x: q.x, y: 127 + up, r: nudge(p, 6) * 0.02, lift: 0.15 }), p, true); for (const s of [6.6, 26.4]) put(g, cut(T.jeep.wheel, { x: q.x - 17 + s, y: 133.4, r: p * 0.7 }), p, true); }
    const B = this.box; if (B && o.box !== false) { const h = still ? { y: 0, r: 0 } : this.hop, x = BOX.x, y = BOX.y; put(g, { ...cut(B.post, { x: x + 1, y: y - 3, py: 0 }), id: 11 }, p, true); g.save(); g.translate(x, y + h.y); g.rotate(h.r); put(g, { ...cut(B.body, { px: BOX.w / 2 / B.body.w + 0.012, py: 1 }), id: 12 }, p, true); const d = still ? 0 : this.door.k, s = Math.cos(d * 2.45), low = -1.4; const f = still ? 0 : this.flag.k; put(g, { ...cut(B.flag, { x: BOX.w / 2 + 4.6, y: -12, py: 0.94, px: 0.3, r: f * 1.5 }), id: 13 }, p, true); if (d < 0.98 || s < 0) put(g, { ...cut(s >= 0 ? B.door : B.inner, { y: low, py: 1, sy: s, lift: d > 0 ? 0.35 : 0.02 }), id: 14 }, p, true); g.restore(); if (this.tagCut.pic && this.left > 0 && !still && !this.tl && !this.digits.length) { this.tagCut.x = Math.min(29, this.W / 2 - this.tagCut.pic.w / 2 - 1.5); this.tagCut.y = 86.5; put(g, this.tagCut, p); } }
    if (o.mail) o.mail.forEach((pic, i) => { const it = this.items[i]; if (it && pic) put(g, cut(pic, it.home), 0, true); }); else if (!still) { for (const it of this.stack ? [...this.items].reverse() : this.items) put(g, it.c, p, !it.c.live && this.stack); if (this.stack && this.tie.k > 0) { const t = this.items[0]?.c; if (t) twine(g, t.x, t.y, ENV + 1.4, 19.6, t.r, this.tie.k); } }
    if (!still) for (const c of this.year) put(g, c, p); if (!still) { for (const b of this.bits) if (this.sh.time >= b.at) put(g, b.c, p); g.setTransform(ph / H, 0, 0, ph / H, pw / 2, 0); for (const d of this.digits) for (const c of d) put(g, c, p); }
  }
  /* ---------- pictures to post ---------- */
  private async snap(W: number, H2: number, cam: { x: number; y: number; z: number }, f: Burst[], mail: number, stars: boolean) {
    await this.whenReady; if (this.gone) return null; const pics: Pic[] = []; for (const { letter: l } of this.items.slice(0, mail)) { await breath(); pics.push(fromCanvas(drawFront(l.style, l.to, '', false, l.hand, l.ink), ENV, 12)); } if (this.gone) return null;
    const [c, g] = canvas(W, H2), was = this.fired, lit = this.starry; try { this.fired = f; this.starry = stars; this.repin(); this.scene(g, W, H2, cam, { still: true, mail: pics, box: mail >= 0 }); g.setTransform(1, 0, 0, 1, 0, 0); } finally { this.fired = was; this.starry = lit; this.repin(); } return c;
  }
  async photo(W: number, H2: number, o: Shot) {
    const sky = o.t[1] > 2, all = this.all; if (sky) { const b = o.bursts[0], st = all.find((l) => l.style.color === b.color && l.shell === b.shell)?.style ?? { color: b.color, pattern: 'gingham', stamp: 'firework', stampColor: '#C8321F' }, x = new Burst(0, -37, 29, st, b.shell, 5); x.k = 1; return this.snap(W, H2, { x: 0, y: 14, z: 1 }, [x], -1, false); }
    if (o.bursts.length > 1 && all.length) { const f = this.made(all); for (const b of f) b.k = b.thread = 1; return this.snap(W, H2, { x: 0, y: 60, z: 0.64 }, f, o.mail, false); } return this.snap(W, H2, { x: 0, y: 92, z: 0.98 }, [], o.mail, true);
  }
  async whole(W: number, H2: number, ls: Letter[]) { const f = this.made(ls); for (const b of f) b.k = b.thread = 1; return this.snap(W, H2, { x: 0, y: 17, z: 0.78 }, f, Math.min(12, ls.length), false); }
  dispose() { this.gone = true; this.active = false; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.sh.clear(); this.fired = []; this.el.width = this.el.height = 1; for (const c of [this.base, this.pins]) if (c) c.width = c.height = 1; this.base = this.pins = undefined; }
}
