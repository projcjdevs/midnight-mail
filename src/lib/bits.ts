/** The pieces of a QR page: everything an owner can put on it, painted on canvas. Sizes are in the page's own pixels, 1080 by 1920. */
import qrcode from 'qrcode-generator';
import type { EnvelopeStyle, Hand, StampArt } from './types';
import { blossom, canvas, clean, doodle, drawFront, drawStamp, drawWax, grain, handFont, hash, INK, leaf, luminance, mix, PAPER, pattern, sheet, sparkBurst, spray, tape, torn, wrap, type G } from './draw';
import { cutWord, ground, S as UNIT } from './pages';
export const PAGE_W = 1080, PAGE_H = 1920;
export const QR_SHAPES = [['round', 'Soft'], ['dots', 'Dots'], ['hearts', 'Hearts'], ['square', 'Classic']] as const, QR_MIDS = [['heart', 'Heart'], ['parol', 'Parol'], ['mail', 'Mail'], ['none', 'Nothing']] as const;
/** All dark enough on white for a camera. */
export const QR_INKS = [['#1C1B22', 'Black'], ['#2438A6', 'Blue'], ['#8A1F3D', 'Wine'], ['#1D5B45', 'Green'], ['#A3260F', 'Red'], ['#56308F', 'Ube']] as const;
export const NOTES = [['torn', 'Ripped paper'], ['yellow', 'Yellow pad'], ['kraft', 'Brown paper'], ['label', 'Label tape'], ['none', 'Just ink']] as const;
export const TAPES = ['#E3A92B', '#D9574A', '#3E8E7E', '#B8326E', '#6A4BA8', '#2F6FB5'] as const, TAPE_KINDS = [['stripe', 'Stripes'], ['dots', 'Dots'], ['check', 'Checks'], ['plain', 'Plain']] as const;
export const STICKERS = [['parol', 'Parol'], ['burst', 'Firework'], ['torotot', 'Torotot'], ['cat', 'Cat'], ['mailbox', 'Mailbox'], ['heart', 'Heart'], ['sampaguita', 'Sampaguita'], ['gumamela', 'Gumamela'], ['fruits', 'Round fruits'], ['envelope', 'Envelope'], ['stamp', 'Stamp'], ['wax', 'Wax seal'], ['star', 'Star'], ['arrow', 'Arrow']] as const;
export const SHAPES = [['print', 'Taped photo'], ['torn', 'Torn photo'], ['cut', 'Cutout']] as const;
export type Shape = (typeof SHAPES)[number][0]; export type Art = (typeof STICKERS)[number][0];
export type What =
  | { k: 'name'; text: string; color: string; color2: string }
  | { k: 'qr'; url: string; shape: (typeof QR_SHAPES)[number][0]; ink: string; mid: (typeof QR_MIDS)[number][0] }
  | { k: 'words'; text: string; paper: (typeof NOTES)[number][0]; hand: Hand; ink: string }
  | { k: 'photo'; pic: string; shape: Shape; tint: string; /** what the scissors followed, in thousandths of the photo */ path?: number[] }
  | { k: 'slot' }
  | { k: 'sticker'; art: Art; color: string }
  | { k: 'tape'; color: string; kind: (typeof TAPE_KINDS)[number][0] }
  | { k: 'link'; text: string }
  | { k: 'doodle'; d: string; ink: string };
/** x and y are the middle of the piece, s its size, r its turn in radians. */
export type Bit = What & { id: string; x: number; y: number; s: number; r: number };
export const GROUNDS = [['kraft', 'Brown paper'], ['black', 'Black album'], ['graph', 'Graph paper'], ['plain', 'Cream'], ['tint', 'Tinted'], ['gingham', 'Gingham'], ['banig', 'Banig'], ['night', 'Night sky'], ['cloth', 'Polka dots']] as const;
export type GroundKind = (typeof GROUNDS)[number][0];
export interface Painted { c: HTMLCanvasElement; w: number; h: number }
type Draw = (g: G, w: number, h: number) => void;
const PAD = 16;
/** Paints a piece at `q` pixels per page pixel, with room around it for its own shadow. */
function make(w: number, h: number, q: number, draw: Draw, shadow = true): Painted {
  const [t, g] = canvas(w * q, h * q); g.scale(q, q); draw(g, w, h); const [c, o] = canvas((w + PAD * 2) * q, (h + PAD * 2) * q);
  if (shadow) { o.shadowColor = 'rgba(30,12,0,.4)'; o.shadowBlur = 11 * q; o.shadowOffsetY = 4 * q; } o.drawImage(t, PAD * q, PAD * q); return { c, w: w + PAD * 2, h: h + PAD * 2 };
}
/** A white edge round whatever is on the canvas, the way a sticker or a scissor cut leaves one. */
function edged(c: HTMLCanvasElement, px: number): HTMLCanvasElement {
  const [e, g] = canvas(c.width, c.height); for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832; g.drawImage(c, Math.cos(a) * px, Math.sin(a) * px); }
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#FFFEFA'; g.fillRect(0, 0, e.width, e.height); g.globalCompositeOperation = 'source-over'; g.drawImage(c, 0, 0); return e;
}
const sticker = (w: number, h: number, q: number, draw: Draw, edge = 9) => make(w, h, q, (g) => { const [t, tg] = canvas(w * q, h * q); tg.scale(q, q); tg.lineCap = tg.lineJoin = 'round'; draw(tg, w, h); g.drawImage(edged(t, edge * q), 0, 0, w, h); });
const poly = (g: G, pts: number[][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
export function heartPath(g: G, x: number, y: number, s: number) { g.beginPath(); g.moveTo(x, y + s * 0.92); g.bezierCurveTo(x - s * 1.75, y - s * 0.12, x - s * 0.86, y - s * 1.3, x, y - s * 0.42); g.bezierCurveTo(x + s * 0.86, y - s * 1.3, x + s * 1.75, y - s * 0.12, x, y + s * 0.92); g.closePath(); }
/** The five-pointed lantern, paper stretched over bamboo. */
function parol(g: G, x: number, y: number, R: number, a: string, b: string) {
  const at = (i: number, k: number) => { const t = -1.5708 + (i / 10) * 6.2832; return [x + Math.cos(t) * R * k, y + Math.sin(t) * R * k]; };
  for (let i = 0; i < 5; i++) { const p = at(i * 2, 1), l = at(i * 2 - 1, 0.42), r = at(i * 2 + 1, 0.42); g.fillStyle = a; poly(g, [[x, y], l, p]); g.fill(); g.fillStyle = mix(a, '#FFFFFF', 0.24); poly(g, [[x, y], p, r]); g.fill(); g.strokeStyle = '#FFF3CF'; g.lineWidth = R * 0.03; poly(g, [l, p, r, [x, y]]); g.stroke(); }
  g.fillStyle = b; g.beginPath(); g.arc(x, y, R * 0.25, 0, 7); g.fill(); g.strokeStyle = '#FFF3CF'; g.lineWidth = R * 0.03; g.stroke(); for (let i = 0; i < 10; i++) { const t = (i / 10) * 6.2832; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * R * 0.25, y + Math.sin(t) * R * 0.25); g.stroke(); }
}
const STICK: Record<Art, (q: number, c: string) => Painted> = {
  parol: (q, c) => sticker(300, 400, q, (g) => { for (const [x, y, r] of [[92, 268, 0.12], [208, 268, -0.12]]) { g.save(); g.translate(x, y); g.rotate(r); for (let i = -3; i <= 3; i++) { g.strokeStyle = i % 2 ? '#FFF3CF' : '#E3A92B'; g.lineWidth = 9; g.beginPath(); g.moveTo(i * 3, 0); g.quadraticCurveTo(i * 9, 50, i * 7, 106 - Math.abs(i) * 6); g.stroke(); } g.fillStyle = c; g.beginPath(); g.arc(0, 0, 15, 0, 7); g.fill(); g.restore(); } parol(g, 150, 154, 138, c, '#E3A92B'); grain(g, 0, 0, 300, 400, 0); }),
  burst: (q, c) => sticker(340, 340, q, (g) => { sparkBurst(g, 170, 164, 142, c, 22, 6); sparkBurst(g, 170, 164, 78, '#E3A92B', 12, 9); }, 8),
  torotot: (q, c) => sticker(400, 230, q, (g) => { g.translate(200, 118); g.rotate(-0.24); const cols = [c, '#F3C13A', '#2F9C8C', '#F3C13A']; g.save(); poly(g, [[-150, -9], [120, -56], [120, 56], [-150, 9]]); g.clip(); for (let i = -7; i < 9; i++) { g.fillStyle = cols[(i + 8) % 4]; poly(g, [[i * 32, -90], [i * 32 + 33, -90], [i * 32 + 3, 90], [i * 32 - 30, 90]]); g.fill(); } g.restore(); g.fillStyle = mix(c, '#000000', 0.35); g.beginPath(); g.ellipse(120, 0, 15, 56, 0, 0, 7); g.fill(); g.fillStyle = '#FBF8EF'; g.beginPath(); g.roundRect(-182, -12, 40, 24, 6); g.fill(); g.strokeStyle = '#8b8792'; g.lineWidth = 3; g.stroke(); g.lineWidth = 7; for (const [i, k] of [[0, '#F3C13A'], [1, c], [2, '#2F9C8C']] as const) { g.strokeStyle = k; g.beginPath(); g.moveTo(132, -28 + i * 28); g.quadraticCurveTo(152, -44 + i * 30, 164, -32 + i * 32); g.stroke(); } }),
  cat: (q) => sticker(280, 300, q, (g) => { const o = '#E08A3C', d = '#B9632A'; g.strokeStyle = o; g.lineWidth = 27; g.beginPath(); g.moveTo(196, 252); g.bezierCurveTo(276, 250, 262, 168, 222, 172); g.stroke(); g.fillStyle = o; g.beginPath(); g.ellipse(134, 214, 76, 68, 0, 0, 7); g.fill(); poly(g, [[72, 96], [74, 26], [122, 62]]); g.fill(); poly(g, [[196, 96], [194, 26], [146, 62]]); g.fill(); g.beginPath(); g.ellipse(134, 108, 72, 60, 0, 0, 7); g.fill(); g.fillStyle = '#F6C9A8'; poly(g, [[82, 72], [84, 46], [104, 62]]); g.fill(); poly(g, [[186, 72], [184, 46], [164, 62]]); g.fill(); g.strokeStyle = d; g.lineWidth = 8; for (const [x, y, X, Y] of [[134, 54, 134, 74], [114, 58, 117, 74], [154, 58, 151, 74], [62, 196, 84, 204], [62, 222, 84, 226], [206, 196, 184, 204], [206, 222, 184, 226]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); } g.fillStyle = '#FFF6E6'; g.beginPath(); g.ellipse(134, 226, 40, 46, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(134, 128, 30, 21, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 6; for (const x of [104, 164]) { g.beginPath(); g.arc(x, 108, 12, Math.PI + 0.3, -0.3); g.stroke(); } g.fillStyle = '#C8574A'; poly(g, [[126, 120], [142, 120], [134, 129]]); g.fill(); g.lineWidth = 4; g.beginPath(); g.arc(126, 130, 8, 0.1, 2.6); g.stroke(); g.beginPath(); g.arc(142, 130, 8, 0.5, 3); g.stroke(); g.fillStyle = o; for (const x of [106, 162]) { g.beginPath(); g.ellipse(x, 276, 25, 14, 0, 0, 7); g.fill(); } }),
  mailbox: (q, c) => sticker(300, 330, q, (g) => { g.fillStyle = '#6B4A30'; g.fillRect(134, 196, 32, 118); g.fillStyle = mix(c, '#000000', 0.22); g.beginPath(); g.moveTo(108, 206); g.lineTo(108, 104); g.arc(158, 104, 50, Math.PI, 0); g.lineTo(272, 104); g.arc(222, 104, 50, 0, -Math.PI / 2, true); g.lineTo(158, 54); g.lineTo(272, 206); g.closePath(); g.fill(); g.beginPath(); g.moveTo(80, 206); g.lineTo(80, 110); g.arc(136, 110, 56, Math.PI, -Math.PI / 2); g.lineTo(220, 54); g.arc(220, 110, 56, -Math.PI / 2, 0); g.lineTo(276, 206); g.closePath(); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(26, 206); g.lineTo(26, 116); g.arc(88, 116, 62, Math.PI, 0); g.lineTo(150, 206); g.closePath(); g.fill(); g.strokeStyle = mix(c, '#FFFFFF', 0.35); g.lineWidth = 5; g.beginPath(); g.moveTo(40, 194); g.lineTo(40, 116); g.arc(88, 116, 48, Math.PI, 0); g.lineTo(136, 194); g.closePath(); g.stroke(); g.save(); g.translate(88, 142); g.rotate(-0.08); g.fillStyle = PAPER; g.fillRect(-35, -24, 70, 48); g.strokeStyle = '#8b8792'; g.lineWidth = 4; g.strokeRect(-35, -24, 70, 48); g.beginPath(); g.moveTo(-35, -24); g.lineTo(0, 6); g.lineTo(35, -24); g.stroke(); g.restore(); g.fillStyle = '#F3C13A'; g.fillRect(216, 24, 11, 84); g.fillRect(216, 24, 46, 28); }),
  heart: (q, c) => sticker(260, 240, q, (g, w, h) => { heartPath(g, 130, 118, 104); g.save(); g.clip(); sheet(g, w, h, c, 4, 0.8); pattern(g, { color: c, pattern: 'gingham', stamp: 'heart', stampColor: c }, w, h, 'back'); g.restore(); }, 10),
  sampaguita: (q) => sticker(420, 230, q, (g) => spray(g, 34, 130, 330, -0.06, 5), 7),
  gumamela: (q) => sticker(300, 300, q, (g) => { leaf(g, 150, 190, 128, 2.5, '#2F6B4F'); leaf(g, 160, 190, 122, 0.55, '#2F6B4F'); for (let i = 0; i < 5; i++) { g.save(); g.translate(150, 146); g.rotate(-1.2 + (i / 5) * 6.2832); const p = g.createRadialGradient(0, 0, 8, 0, 0, 122); p.addColorStop(0, '#7E0F2B'); p.addColorStop(0.35, '#D42A4C'); p.addColorStop(1, '#F0607A'); g.fillStyle = p; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(28, -76, 110, -64, 122, -14); g.bezierCurveTo(128, 30, 58, 46, 0, 0); g.fill(); g.strokeStyle = 'rgba(126,15,43,.45)'; g.lineWidth = 2.5; for (const y of [-24, -8, 10]) { g.beginPath(); g.moveTo(14, y * 0.2); g.quadraticCurveTo(60, y, 102, y * 1.3); g.stroke(); } g.restore(); } g.strokeStyle = '#F6B9A8'; g.lineWidth = 9; g.beginPath(); g.moveTo(150, 146); g.quadraticCurveTo(186, 116, 206, 74); g.stroke(); g.fillStyle = '#F3C13A'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(184 + i * 3.4 + (i % 2 ? 9 : -9), 112 - i * 6, 5, 0, 7); g.fill(); } }),
  fruits: (q) => sticker(320, 250, q, (g) => { const ball = (x: number, y: number, r: number, c: string) => { const p = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); p.addColorStop(0, mix(c, '#FFFFFF', 0.45)); p.addColorStop(0.5, c); p.addColorStop(1, mix(c, '#000000', 0.24)); g.fillStyle = p; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; ball(98, 112, 56, '#E8862B'); ball(214, 118, 60, '#5E9A3B'); g.strokeStyle = 'rgba(30,70,20,.5)'; g.lineWidth = 6; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(214, 118, Math.abs(k) * 80 + 4, 58, 0, k < 0 ? 1.6 : -1.5, k < 0 ? 4.7 : 1.5); g.stroke(); } for (const [x, y] of [[132, 176], [158, 182], [184, 178], [146, 156], [172, 158]]) ball(x, y, 19, '#7A2D68'); g.fillStyle = '#E9E3D3'; g.beginPath(); g.ellipse(158, 206, 134, 22, 0, 0, Math.PI); g.lineTo(24, 200); g.lineTo(292, 200); g.fill(); g.fillStyle = '#2F6FB5'; g.fillRect(28, 201, 260, 7); leaf(g, 96, 62, 44, -0.6, '#3E8E4E'); }),
  envelope: (q, c) => sticker(330, 236, q, (g) => { const st: EnvelopeStyle = { color: c, pattern: 'gingham', stamp: 'heart', stampColor: '#C8321F' }; g.drawImage(drawFront(st, 'you', '', false), 14, 14, 302, 206); }, 5),
  stamp: (q, c) => make(190, 232, q, (g) => g.drawImage(drawStamp('2026', c), 0, 0, 190, 232)),
  wax: (q, c) => make(200, 200, q, (g) => g.drawImage(drawWax('heart' as StampArt, c, 100), -18, -18, 236, 236)),
  star: (q) => sticker(230, 230, q, (g) => { const p: number[][] = []; for (let i = 0; i < 10; i++) { const a = -1.5708 + (i / 10) * 6.2832, k = i % 2 ? 48 : 100; p.push([115 + Math.cos(a) * k, 119 + Math.sin(a) * k]); } g.fillStyle = g.strokeStyle = '#F3C13A'; g.lineWidth = 12; poly(g, p); g.fill(); g.stroke(); g.globalCompositeOperation = 'source-atop'; grain(g, 0, 0, 230, 230, 0.7, 5); }, 8),
  arrow: (q, c) => make(240, 190, q, (g) => { g.strokeStyle = c; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D('M24 30C120 14 206 60 172 104C150 132 108 108 130 82C158 52 214 92 204 162M172 134L205 166L226 126')); }, false),
};
/* ---------- the QR code ---------- */
export function drawQr(b: { url: string; shape: string; ink: string; mid: string }, q: number): Painted {
  const code = qrcode(0, 'H'); code.addData(b.url); code.make(); const n = code.getModuleCount(), m = Math.floor(600 / (n + 8)), side = m * (n + 8), hole = b.mid === 'none' ? 0 : 9, from = (n - hole) / 2;
  // The small square near one corner is how a camera straightens the code, so it's drawn whole, like the three eyes.
  const v = (n - 17) / 4, spots = v < 2 ? [] : v < 7 ? [n - 7] : [6, (n - 1) / 2, n - 7], marks = spots.flatMap((r) => spots.map((k) => [r, k])).filter(([r, k]) => !(r === 6 && k === 6) && !(r === 6 && k === n - 7) && !(r === n - 7 && k === 6) && !(hole && Math.abs(r - (n - 1) / 2) < 7 && Math.abs(k - (n - 1) / 2) < 7)), mark = (r: number, k: number) => marks.some(([a, b]) => Math.abs(r - a) < 3 && Math.abs(k - b) < 3);
  const eye = (r: number, k: number) => mark(r, k) || (r < 7 && (k < 7 || k >= n - 7)) || (r >= n - 7 && k < 7), dark = (r: number, k: number) => r >= 0 && k >= 0 && r < n && k < n && code.isDark(r, k) && !eye(r, k) && !(hole && r >= from && r < from + hole && k >= from && k < from + hole);
  return make(side, side, q, (g) => {
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, side, side); g.translate(m * 4, m * 4); g.fillStyle = b.ink;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) { if (!dark(r, k)) continue; const x = k * m, y = r * m;
      if (b.shape === 'dots') { g.beginPath(); g.arc(x + m / 2, y + m / 2, m * 0.53, 0, 7); g.fill(); } else if (b.shape === 'hearts') { heartPath(g, x + m / 2, y + m * 0.54, m * 0.64); g.fill(); }
      else if (b.shape === 'round') { const u = dark(r - 1, k), d = dark(r + 1, k), l = dark(r, k - 1), e = dark(r, k + 1), R = m * 0.5; g.beginPath(); g.roundRect(x, y, m + (e ? 0.6 : 0), m + (d ? 0.6 : 0), [u || l ? 0 : R, u || e ? 0 : R, d || e ? 0 : R, d || l ? 0 : R]); g.fill(); } else g.fillRect(x, y, m + 0.4, m + 0.4); }
    const R = { square: 0, round: 2.1, dots: 2.6, hearts: 2.1 }[b.shape] ?? 0;
    for (const [r, k] of [[0, 0], [0, n - 7], [n - 7, 0]]) { const x = k * m, y = r * m; g.beginPath(); g.roundRect(x, y, 7 * m, 7 * m, R * m); g.roundRect(x + m, y + m, 5 * m, 5 * m, Math.max(0, R - 1) * m); g.fill('evenodd'); if (b.shape === 'hearts') heartPath(g, x + 3.5 * m, y + 3.6 * m, 1.95 * m); else { g.beginPath(); g.roundRect(x + 2 * m, y + 2 * m, 3 * m, 3 * m, Math.min(1.5, R) * m); } g.fill(); }
    for (const [r, k] of marks) { const x = (k - 2) * m, y = (r - 2) * m, z = Math.min(1.4, R); g.beginPath(); g.roundRect(x, y, 5 * m, 5 * m, z * m); g.roundRect(x + m, y + m, 3 * m, 3 * m, Math.max(0, z - 0.8) * m); g.fill('evenodd'); g.beginPath(); g.roundRect(x + 2 * m, y + 2 * m, m, m, Math.min(0.4, z) * m); g.fill(); }
    if (hole) { const c = (n * m) / 2, z = (hole * m) / 2; if (b.mid === 'heart') { heartPath(g, c, c + z * 0.08, z * 0.62); g.fillStyle = '#C8321F'; g.fill(); } if (b.mid === 'parol') parol(g, c, c + z * 0.05, z * 0.86, '#C8321F', '#E3A92B'); if (b.mid === 'mail') { const w = z * 1.5, h = z * 1.05; g.fillStyle = '#C8321F'; g.fillRect(c - w / 2, c - h / 2, w, h); g.strokeStyle = '#FFFFFF'; g.lineWidth = z * 0.12; g.beginPath(); g.moveTo(c - w / 2, c - h / 2); g.lineTo(c, c + h * 0.08); g.lineTo(c + w / 2, c - h / 2); g.stroke(); } }
  });
}
/* ---------- words ---------- */
const on = (c: string) => (luminance(c) > 0.238 ? INK : PAPER);
function words(b: Extract<What, { k: 'words' }>, q: number, dark: boolean): Painted {
  const [, m] = canvas(4, 4), text = clean(b.text.trim() || '…', b.hand), label = b.paper === 'label', font = (px: number) => (label ? `700 ${px}px "Familjen Grotesk Variable"` : handFont(b.hand, px)); let px = text.length < 14 ? 74 : text.length < 40 ? 58 : 48; const max = label ? 760 : text.length < 40 ? 420 : 480, lh = 1.24;
  let ls: string[]; do { m.font = font(px); ls = label ? [text.replace(/\n/g, ' ')] : wrap(m, text, max); px -= 2; } while (px > 20 && ls.some((l) => m.measureText(l).width > max)); px += 2; const inner = Math.max(...ls.map((l) => m.measureText(l).width)), side = label ? 34 : b.paper === 'none' ? 12 : 46, w = Math.max(120, inner + side * 2), top = label ? 22 : b.paper === 'none' ? 10 : 40, h = ls.length * px * lh + top * 2;
  return make(w, h, q, (g) => {
    if (b.paper === 'torn') torn(g, 6, 6, w - 12, h - 12, PAPER, hash(b.text) + 3, 'trbl', 9); if (b.paper === 'kraft') torn(g, 6, 6, w - 12, h - 12, '#CDAA7F', hash(b.text) + 3, 'trbl', 9);
    if (b.paper === 'yellow') { torn(g, 6, 6, w - 12, h - 12, '#FFE98F', hash(b.text) + 3, 'tb', 9); g.strokeStyle = 'rgba(47,111,181,.28)'; g.lineWidth = 2; for (let i = 0; i < ls.length; i++) { const y = top + (i + 1) * px * lh - px * 0.1; g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); } }
    if (label) { g.fillStyle = '#C8321F'; g.fillRect(0, 0, w, h); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(255,255,255,.24)'); s.addColorStop(0.15, 'rgba(255,255,255,0)'); s.addColorStop(0.82, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = s; g.fillRect(0, 0, w, h); }
    g.font = font(px); g.textAlign = 'center'; g.fillStyle = label ? '#FFFFFF' : b.paper === 'none' && dark ? PAPER : b.paper === 'kraft' ? mix(b.ink, '#140A06', 0.5) : b.ink; ls.forEach((l, i) => g.fillText(l, w / 2, top + i * px * lh + px * 0.93));
  }, b.paper !== 'none');
}
/* ---------- photos ---------- */
export type Pic = HTMLCanvasElement;
const LONG = 520;
/** Follows a finger's line round something, smoothed a little. */
export function trail(g: G, p: number[], w: number, h: number) { const X = (i: number) => (p[(i * 2) % p.length] / 1000) * w, Y = (i: number) => (p[(i * 2 + 1) % p.length] / 1000) * h, n = p.length / 2; g.beginPath(); g.moveTo((X(0) + X(n - 1)) / 2, (Y(0) + Y(n - 1)) / 2); for (let i = 0; i < n; i++) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2); g.closePath(); }
function photo(b: Extract<What, { k: 'photo' }>, img: Pic, q: number): Painted {
  const k = LONG / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
  if (b.shape === 'print') { const m = 20, W = w + m * 2, H = h + m + 72; return make(W, H + 22, q, (g) => { g.fillStyle = '#FFFEFA'; g.fillRect(0, 22, W, H); grain(g, 0, 22, W, H, 0.3, 2); g.drawImage(img, m, 22 + m, w, h); const s = g.createLinearGradient(0, 0, W, H); s.addColorStop(0, 'rgba(255,240,200,.18)'); s.addColorStop(0.5, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(40,20,60,.14)'); g.fillStyle = s; g.fillRect(m, 22 + m, w, h); tape(g, W / 2, 26, Math.min(190, W * 0.5), 46, -0.04, b.tint, 'stripe'); }); }
  if (b.shape === 'torn') return make(w + 28, h + 28, q, (g, W, H) => { torn(g, 6, 6, W - 12, H - 12, '#FFFEFA', 21, 'trbl', 12); const [t, tg] = canvas(W * q, H * q); tg.scale(q, q); torn(tg, 17, 17, W - 34, H - 34, '#FFFFFF', 35, 'trbl', 11); tg.globalCompositeOperation = 'source-in'; tg.drawImage(img, 14, 14, w, h); g.drawImage(t, 0, 0, W, H); });
  // Only what the scissors went round, on as small a piece as it needs.
  const p = b.path; let x0 = 0, y0 = 0, x1 = 1000, y1 = 1000; if (p) { x0 = y0 = 1000; x1 = y1 = 0; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } }
  const cw = ((x1 - x0) / 1000) * w, ch = ((y1 - y0) / 1000) * h, z = LONG / Math.max(cw, ch), e = 10; return make(cw * z + e * 2 + 4, ch * z + e * 2 + 4, q, (g, W, H) => { const [t, tg] = canvas(W * q, H * q); tg.scale(q, q); tg.translate(e + 2 - (x0 / 1000) * w * z, e + 2 - (y0 / 1000) * h * z); if (p) { trail(tg, p, w * z, h * z); tg.clip(); } tg.drawImage(img, 0, 0, w * z, h * z); g.drawImage(edged(t, e * q), 0, 0, W, H); });
}
/* ---------- all of it ---------- */
/** `dark` is a page too deep for dark ink. A photo that hasn't loaded gives null. */
export function paintBit(b: What, pics: Map<string, Pic>, dark: boolean, q = 1): Painted | null {
  switch (b.k) {
    case 'name': { const st: EnvelopeStyle = { color: b.color, stampColor: b.color2, pattern: 'banig', stamp: 'heart' }, ps = cutWord(b.text || 'Me', st, 0, 0.62, 2.05, 1), U = UNIT, x0 = Math.min(...ps.map((p) => p.x - p.w / 2)) - 0.05, x1 = Math.max(...ps.map((p) => p.x + p.w / 2)) + 0.05, h = Math.max(...ps.map((p) => p.h)) + 0.16; return make((x1 - x0) * U, h * U, q, (g) => { for (const p of ps) { g.save(); g.translate((p.x - x0) * U, (h / 2 - p.y) * U); g.rotate(-p.rot); g.shadowColor = 'rgba(30,12,0,.36)'; g.shadowBlur = 6 * q; g.shadowOffsetY = 3 * q; g.drawImage(p.c, (-p.w / 2) * U, (-p.h / 2) * U, p.w * U, p.h * U); g.restore(); } }, false); }
    case 'qr': return drawQr(b, q);
    case 'words': return words(b, q, dark);
    case 'photo': { const i = pics.get(b.pic); return i ? photo(b, i, q) : null; }
    case 'slot': return make(440, 500, q, (g) => { g.fillStyle = '#FFFEFA'; g.fillRect(0, 22, 440, 478); grain(g, 0, 22, 440, 478, 0.3, 2); g.fillStyle = '#E9DFC8'; g.fillRect(20, 42, 400, 386); g.strokeStyle = '#8a7a5c'; g.lineWidth = 4; g.setLineDash([14, 11]); g.strokeRect(36, 58, 368, 354); g.setLineDash([]); g.fillStyle = INK; g.textAlign = 'center'; g.font = '400 50px Kalam'; g.fillText('tap to add', 220, 232); g.fillText('your photo', 220, 292); tape(g, 220, 26, 190, 46, -0.04, '#E3A92B', 'stripe'); });
    case 'sticker': return STICK[b.art](q, b.art === 'arrow' && dark && luminance(b.color) < 0.2 ? PAPER : b.color);
    case 'tape': return make(300, 58, q, (g) => tape(g, 150, 29, 296, 50, 0, b.color, b.kind), false);
    case 'link': return words({ k: 'words', text: b.text, paper: 'label', hand: 'kalam', ink: INK }, q, dark);
    case 'doodle': return make(480, 250, q, (g) => doodle(g, b.d, 6, 6, 468, dark && luminance(b.ink) < 0.2 ? PAPER : b.ink), false);
  }
}
export const isDark = (k: GroundKind) => k === 'black' || k === 'night';
export function paintGround(kind: GroundKind, color: string): HTMLCanvasElement {
  const [c, g] = canvas(PAGE_W, PAGE_H);
  if (kind === 'kraft' || kind === 'black' || kind === 'graph' || kind === 'plain' || kind === 'tint') { const p = ground(kind, color, 5), k = PAGE_W / p.width; g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, (PAGE_H - p.height * k) / 2, PAGE_W, p.height * k); return c; }
  if (kind === 'cloth') { sheet(g, PAGE_W, PAGE_H, '#86AE9D', 3, 0.8); g.fillStyle = '#DCEBE1'; for (let j = 0; j < 22; j++) for (let i = 0; i < 13; i++) { g.beginPath(); g.arc(i * 92 + (j % 2 ? 46 : 0), j * 92, 17, 0, 7); g.fill(); } }
  else { const base = kind === 'night' ? mix(color, '#0B0F2A', 0.72) : mix(color, '#FFF7E8', kind === 'gingham' ? 0.05 : 0.2); sheet(g, PAGE_W, PAGE_H, base, 4, 0.7); if (kind === 'night') { g.save(); pattern(g, { color, pattern: 'night', stamp: '2026', stampColor: color }, PAGE_W, 1000, 'front'); g.restore(); g.fillStyle = '#F1D083'; for (let i = 0; i < 160; i++) { const r = (i * 7919) % 1000; g.globalAlpha = 0.25 + (r % 60) / 100; g.beginPath(); g.arc((i * 6151) % PAGE_W, 900 + ((i * 3571) % 1020), 1 + (r % 20) / 9, 0, 7); g.fill(); } g.globalAlpha = 1; } else pattern(g, { color, pattern: kind, stamp: '2026', stampColor: color }, PAGE_W, PAGE_H, 'back'); }
  const e = g.createRadialGradient(PAGE_W / 2, PAGE_H / 2, 700, PAGE_W / 2, PAGE_H / 2, 1200); e.addColorStop(0, 'rgba(30,12,0,0)'); e.addColorStop(1, 'rgba(30,12,0,.3)'); g.fillStyle = e; g.fillRect(0, 0, PAGE_W, PAGE_H); return c;
}
