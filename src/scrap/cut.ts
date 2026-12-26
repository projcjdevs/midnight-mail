/** Things cut out with scissors: a rim of white paper, and a shadow that grows when the piece is lifted. */
import { canvas, grain, mix, pattern, rng, type G } from '../lib/draw'; import type { EnvelopeStyle, StampArt } from '../lib/types'; import { nudge } from './stop';
export interface Pic { c: HTMLCanvasElement; /** its shadow, small and soft */ s: HTMLCanvasElement; /** size on the page, rim included */ w: number; h: number }
export interface Cut { pic: Pic | null; x: number; y: number; r: number; sx: number; sy: number; /** 0 glued down, 1 held above the page */ lift: number; on: boolean; /** where it turns: 0.5, 0.5 is the middle */ px: number; py: number; id: number; /** moving right now, so every picture catches it a little differently */ live: boolean }
let ids = 1;
export const cut = (pic: Pic | null, o: Partial<Cut> = {}): Cut => ({ pic, x: 0, y: 0, r: 0, sx: 1, sy: 1, lift: 0, on: true, px: 0.5, py: 0.5, id: ids++, live: false, ...o });
const SOFT = 0.25, ROOM = 14;
function shade(c: HTMLCanvasElement) { const w = Math.ceil(c.width * SOFT), h = Math.ceil(c.height * SOFT), [s, g] = canvas(w + ROOM * 2, h + ROOM * 2); g.shadowColor = 'rgba(24,12,4,.95)'; g.shadowBlur = 5; g.shadowOffsetX = 4000; g.drawImage(c, ROOM - 4000, ROOM, w, h); return s; }
/** Paints a piece at `k` pixels per unit. `rim` is how much white paper shows around it. */
export function make(w: number, h: number, k: number, draw: (g: G, w: number, h: number) => void, rim = 0.5): Pic {
  const p = Math.ceil(rim * k) + 1, [a, g] = canvas(w * k + p * 2, h * k + p * 2); g.translate(p, p); g.scale(k, k); draw(g, w, h); let c = a;
  if (rim) { const [m, q] = canvas(a.width, a.height); q.drawImage(a, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#FFFCF3'; q.fillRect(0, 0, a.width, a.height); const [o, z] = canvas(a.width, a.height); for (let i = 0; i < 20; i++) { const t = (i / 20) * 6.2832, R = rim * k * (0.82 + 0.18 * Math.sin(i * 2.7 + w)); z.drawImage(m, Math.cos(t) * R, Math.sin(t) * R); } z.drawImage(a, 0, 0); c = o; }
  return { c, s: shade(c), w: c.width / k, h: c.height / k };
}
export const fromCanvas = (c: HTMLCanvasElement, w: number, k: number): Pic => make(w, (w * c.height) / c.width, k, (g, a, b) => { g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, a, b); }, 0);
/** Puts a piece on the page. Lying still, it only shifts now and then; being moved, it never sits the same twice. */
export function put(g: G, q: Cut, pose: number, calm = false) {
  const p = q.pic; if (!q.on || !p || Math.abs(q.sx) < 0.01 || Math.abs(q.sy) < 0.01) return; const t = q.live ? pose : Math.floor((pose + q.id * 5) / 13), k = calm ? 0 : q.live ? 1 : 0.45, x = q.x + nudge(q.id, t) * 0.28 * k, y = q.y + nudge(q.id + 0.3, t) * 0.24 * k, r = q.r + nudge(q.id + 0.7, t) * 0.013 * k;
  const far = 0.35 + q.lift * 3.4, m = ROOM / SOFT, sw = p.w * (1 + (2 * m) / p.c.width), sh = p.h * (1 + (2 * m) / p.c.height);
  g.save(); g.globalAlpha *= 0.42 - q.lift * 0.17; g.translate(x + far * 0.75, y + far); g.rotate(r); g.scale(q.sx, q.sy); g.drawImage(p.s, -q.px * p.w - (sw - p.w) / 2, -q.py * p.h - (sh - p.h) / 2, sw, sh); g.restore();
  g.save(); g.translate(x, y); g.rotate(r); g.scale(q.sx * (1 + q.lift * 0.05), q.sy * (1 + q.lift * 0.05)); g.drawImage(p.c, -q.px * p.w, -q.py * p.h, p.w, p.h); g.restore();
}
/** Fills the current drawing with one of the sender's papers. */
export function paperFill(st: EnvelopeStyle, which: 0 | 1 | 2 | 3, k: number) {
  const n = 256, [c, g] = canvas(n, n), base = which === 0 ? st.color : which === 1 ? st.stampColor : which === 2 ? mix(st.color, '#FFF6E2', 0.62) : '#F3B73B'; g.fillStyle = base; g.fillRect(0, 0, n, n);
  if (which === 0 && ['banig', 'gingham', 'airmail', 'night'].includes(st.pattern)) { g.save(); g.scale(0.62, 0.62); if (st.pattern === 'airmail') { for (let i = -10; i < 20; i++) { g.fillStyle = i % 3 === 0 ? st.color : i % 3 === 1 ? '#F6F1E3' : '#22397E'; g.beginPath(); g.moveTo(i * 44, 0); g.lineTo(i * 44 + 46, 0); g.lineTo(i * 44 - 254, 420); g.lineTo(i * 44 - 300, 420); g.fill(); } } else if (st.pattern === 'night') { g.fillStyle = '#F6DE9A'; const r = rng(9); for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(r() * 420, r() * 420, 2 + r() * 6, 0, 7); g.fill(); } } else pattern(g, st, 420, 420, 'back'); g.restore(); }
  grain(g, 0, 0, n, n, 0.8, which * 7); const p = g.createPattern(c, 'repeat')!; p.setTransform(new DOMMatrix().scale(26 / n / Math.max(1, 1), 26 / n)); void k; return p;
}
export const path = {
  petal: (g: G, w: number, h: number) => { g.beginPath(); g.moveTo(0, h / 2); g.bezierCurveTo(w * 0.22, h * 0.02, w * 0.72, -h * 0.12, w, h * 0.42); g.bezierCurveTo(w * 0.98, h * 0.98, w * 0.34, h * 1.08, 0, h / 2); g.closePath(); },
  strip: (g: G, w: number, h: number) => { g.beginPath(); g.moveTo(0, h * 0.3); g.lineTo(w * 0.97, 0); g.lineTo(w, h); g.lineTo(0, h * 0.7); g.closePath(); },
  leaf: (g: G, w: number, h: number) => { g.beginPath(); g.moveTo(0, h / 2); g.quadraticCurveTo(w * 0.4, -h * 0.35, w, h * 0.4); g.quadraticCurveTo(w * 0.5, h * 1.3, 0, h / 2); g.closePath(); },
  dot: (g: G, w: number, h: number) => { g.beginPath(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, k = i % 2 ? 0.47 : 0.5; g.lineTo(w * (0.5 + Math.cos(a) * k), h * (0.5 + Math.sin(a) * k)); } g.closePath(); },
  star: (g: G, w: number, h: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -1.5708 + (i / 10) * 6.283, k = i % 2 ? 0.22 : 0.5; g.lineTo(w * (0.5 + Math.cos(a) * k), h * (0.5 + Math.sin(a) * k)); } g.closePath(); },
  heart: (g: G, w: number, h: number) => { g.beginPath(); g.moveTo(w * 0.5, h); g.bezierCurveTo(-w * 0.35, h * 0.42, w * 0.08, -h * 0.24, w * 0.5, h * 0.24); g.bezierCurveTo(w * 0.92, -h * 0.24, w * 1.35, h * 0.42, w * 0.5, h); g.closePath(); },
};
export type Shape = keyof typeof path;
export type { StampArt };
