/** A firework made of a letter: petals cut from its envelope, around the stamp its writer picked. */
import { drawStamp, rng, type G } from '../lib/draw'; import type { EnvelopeStyle, Shell } from '../lib/types';
import { make, paperFill, path, type Pic, type Shape } from './cut'; import { nudge } from './stop';
interface Bit { x: number; y: number; r: number; l: number; w: number; t: 0 | 1 | 2 | 3; s: Shape; o: number }
/** A point on a heart, evenly spaced: the usual formula bunches up at the tip and the dip. */
let line: number[][] = []; const onHeart = (t: number) => { if (!line.length) { let L = 0, px = 0, py = 0; for (let i = 0; i <= 400; i++) { const u = (i / 400) * 6.2832, x = (16 * Math.sin(u) ** 3) / 16.5, y = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16.5; if (i) L += Math.hypot(x - px, y - py); line.push([x, y, L]); px = x; py = y; } } const want = t * line[400][2]; return line.find((p) => p[2] >= want)!; };
/** Where every piece goes, for a firework of radius 1. `o` is when it's put down, 0 to 1. */
function plan(shell: Shell, seed: number): Bit[] {
  const r = rng(seed), out: Bit[] = [], ring = (n: number, from: number, l: number, w: number, t: Bit['t'], s: Shape, o: number, off = 0) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * 6.2832 + (r() - 0.5) * 0.1, d = from * (0.95 + r() * 0.1); out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: a, l: l * (0.92 + r() * 0.16), w, t, s, o: o + r() * 0.08 }); } };
  /** A trail of pieces that bends over and falls. */
  const falls = (n: number, bend: number, w: number, s: Shape, ts: Bit['t'][]) => { for (let i = 0; i < n; i++) { const a = -1.5708 + ((i + 0.5) / n - 0.5) * 5.6, reach = 0.86 + r() * 0.18, at = (u: number) => [Math.cos(a) * u * reach, Math.sin(a) * u * reach * 0.92 + bend * u * u]; for (let k = 0; k < 4; k++) { const [x, y] = at(0.2 + k * 0.2), [q, z] = at(0.4 + k * 0.2); out.push({ x, y, r: Math.atan2(z - y, q - x), l: Math.hypot(q - x, z - y) * 1.12, w: w * (1 - k * 0.13), t: ts[(i + (k > 2 ? 1 : 0)) % ts.length], s, o: 0.1 + k * 0.2 }); } } };
  if (shell === 'chrysanthemum') { ring(15, 0.2, 0.78, 0.085, 0, 'strip', 0.3); ring(15, 0.2, 0.56, 0.07, 2, 'strip', 0.5, 0.5); ring(15, 1.0, 0.12, 0.12, 1, 'dot', 0.78); }
  else if (shell === 'willow') falls(13, 0.5, 0.1, 'strip', [0, 2, 0, 1]); else if (shell === 'palm') falls(8, 0.34, 0.26, 'leaf', [0, 1]);
  else if (shell === 'ring') { ring(18, 0.8, 0.24, 0.24, 0, 'star', 0.4); ring(11, 0.5, 0.13, 0.13, 1, 'dot', 0.15); ring(18, 1.08, 0.08, 0.08, 2, 'dot', 0.75, 0.5); }
  else if (shell === 'crackle') for (let i = 0; i < 44; i++) { const a = i * 2.39996, d = 0.32 + 0.74 * Math.sqrt((i + 0.5) / 44), k = 0.11 + r() * 0.11; out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: r() * 6, l: k, w: k, t: (i % 4) as Bit['t'], s: 'star', o: r() * 0.8 }); }
  else if (shell === 'heart') for (const [k, n, t, o] of [[1, 24, 0, 0.5], [0.7, 16, 2, 0.25]] as const) for (let i = 0; i < n; i++) { const [x, y] = onHeart(i / n); out.push({ x: x * k, y: y * k - 0.02, r: 0, l: 0.2, w: 0.19, t, s: 'heart', o: o + r() * 0.25 }); }
  else { ring(8, 0.2, 0.36, 0.25, 1, 'petal', 0.12); ring(12, 0.44, 0.38, 0.25, 0, 'petal', 0.38, 0.5); ring(17, 0.74, 0.3, 0.19, 2, 'petal', 0.62); ring(17, 1.08, 0.09, 0.09, 1, 'dot', 0.86, 0.5); }
  return out.sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y));
}
export interface Papers { get(s: Shape, t: Bit['t'], l: number, w: number): Pic; stamp: Pic }
const shelf = new Map<string, Papers>();
/** The cut pieces for one envelope design. Every size is cut once and used again. */
export function papers(st: EnvelopeStyle, k: number): Papers {
  const key = `${st.color}${st.pattern}${st.stamp}${st.stampColor}${k.toFixed(1)}`, had = shelf.get(key); if (had) return had; const fills = new Map<number, CanvasPattern>(), pics = new Map<string, Pic>(); if (shelf.size > 60) shelf.clear();
  const p: Papers = { stamp: make(10, 12.2, k, (g, w, h) => g.drawImage(drawStamp(st.stamp, st.stampColor, 150), 0, 0, w, h), 0), get: (s, t, l, w) => { const L = Math.max(1, Math.round(l * 2) / 2), W = Math.max(0.8, Math.round(w * 2) / 2), id = `${s}${t}${L}${W}`; let c = pics.get(id); if (!c) { let f = fills.get(t); if (!f) fills.set(t, (f = paperFill(st, t, k))); c = make(L, W, k, (g) => { path[s](g, L, W); g.fillStyle = f; g.fill(); if (s === 'petal' || s === 'leaf') { g.strokeStyle = 'rgba(30,12,4,.2)'; g.lineWidth = 0.16; g.beginPath(); g.moveTo(L * 0.08, W / 2); g.lineTo(L * 0.82, W * 0.47); g.stroke(); } }, Math.min(0.42, W * 0.16)); pics.set(id, c); } return c; } };
  shelf.set(key, p); return p;
}
export class Burst {
  /** 0 not there yet, 1 all glued down */ k = 0; /** how much of the thread is sewn */ thread = 0; /** 0 on the page, 1 fallen off */ fall = 0; private bits: Bit[]; private id = Math.random() * 999;
  constructor(public x: number, public y: number, public R: number, public st: EnvelopeStyle, public shell: Shell, private seed: number, public stays = true) { this.bits = plan(shell, seed + 3); }
  draw(g: G, k: number, pose: number, calm = false) {
    const P = papers(this.st, k), R = this.R, r = rng(this.seed + 11); if (this.k > 0 && this.k < 0.3 && !calm) { g.save(); g.translate(this.x, this.y); g.rotate(nudge(this.id, pose) * 0.6); g.fillStyle = '#FFFCF3'; const z = R * (0.5 + this.k); g.translate(-z / 2, -z / 2); path.star(g, z, z); g.fill(); g.restore(); }
    this.bits.forEach((b, i) => {
      const drop = r(), spin = r() - 0.5; if (this.k < b.o) return; const u = Math.min(1, (this.k - b.o) / 0.16), reach = 0.62 + 0.38 * u, pic = P.get(b.s, b.t, b.l * R, b.w * R), f = Math.max(0, this.fall * 1.6 - drop * 0.6), w = this.k < 1 && !calm ? 0.22 : 0;
      g.save(); g.globalAlpha *= 1 - Math.max(0, f - 0.75) * 4 > 0 ? Math.min(1, 1 - Math.max(0, f - 0.75) * 4) : 0; g.translate(this.x + b.x * R * reach + nudge(i, pose) * w + spin * f * R, this.y + b.y * R * reach + nudge(i + 0.4, pose) * w + f * f * (26 + drop * 22)); g.rotate(b.r + spin * f * 5 + nudge(i + 0.8, pose) * w * 0.3); const sh = 1.12, q = 0.7 + 0.3 * u; g.scale(q, q);
      const cx = b.s === 'dot' || b.s === 'star' || b.s === 'heart' ? pic.w / 2 : 0, a = g.globalAlpha; g.globalAlpha = a * 0.3; g.drawImage(pic.s, -cx - pic.w * 0.08 + 0.2, -pic.h / 2 - pic.h * 0.05 + 0.35, pic.w * sh, pic.h * sh); g.globalAlpha = a; g.drawImage(pic.c, -cx, -pic.h / 2, pic.w, pic.h); g.restore();
    });
    if (this.k > 0.08 && this.fall < 0.7) { const s = (R * 0.44) / P.stamp.w, z = this.k < 0.2 ? 1.35 : 1; g.save(); g.translate(this.x, this.y + this.fall * 14); g.rotate((r() - 0.5) * 0.3 + this.fall); g.scale(s * z, s * z); const p = P.stamp, a = g.globalAlpha; g.globalAlpha = a * 0.4; g.drawImage(p.s, -p.w * 0.6 + 0.5, -p.h * 0.6 + 1, p.w * 1.2, p.h * 1.2); g.globalAlpha = a; g.drawImage(p.c, -p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
  }
  /** The thread that ties it to the mailbox: a running stitch. */
  sew(g: G, from: { x: number; y: number }) { if (!this.thread) return; const n = 26, mx = from.x + (this.x - from.x) * 0.16, my = from.y + (this.y - from.y) * 0.62, at = (t: number) => { const a = 1 - t; return [a * a * from.x + 2 * a * t * mx + t * t * this.x, a * a * from.y + 2 * a * t * my + t * t * this.y]; }; g.save(); g.lineCap = 'round'; for (const [o, c, w] of [[0.3, 'rgba(6,8,24,.4)', 0.5], [0, '#F4E7C6', 0.44]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < n * this.thread; i++) { const [x, y] = at(i / n), [q, z] = at((i + 0.62) / n); g.moveTo(x + o, y + o); g.lineTo(q + o, z + o); } g.stroke(); } g.restore(); }
}
