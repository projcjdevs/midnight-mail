import type { Stage } from './stage'; import type { Letter } from './types'; import { drawFront, INK, loadFonts, PAPER, tape, torn, wrap, type G } from './draw';
export interface ShareText { owner: string; letters: Letter[]; names: boolean }
const jpeg = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), 'image/jpeg', 0.93));
const fill = (g: G, src: HTMLCanvasElement, w: number, h: number) => { const k = Math.max(w / src.width, h / src.height); g.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); };
const list = (n: string[]) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]);
function paint(g: CanvasRenderingContext2D, src: HTMLCanvasElement, W: number, H: number, t: ShareText, alpha = 1) {
  const k = Math.max(W / src.width, H / src.height), w = src.width * k, h = src.height * k; g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); const u = W / 1080; g.save(); g.globalAlpha = alpha; const q = g.createLinearGradient(0, 0, 0, 700 * u); q.addColorStop(0, 'rgba(5,7,12,.82)'); q.addColorStop(0.72, 'rgba(5,7,12,.5)'); q.addColorStop(1, 'rgba(5,7,12,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 700 * u); g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26 * u;
  g.font = `700 ${104 * u}px "Familjen Grotesk Variable"`; g.fillText(`${t.letters.length} letters`, 76 * u, 210 * u); g.fillText(`made ${t.owner}’s 2026`, 76 * u, 318 * u, W - 150 * u);
  if (t.names) { g.font = `400 ${46 * u}px Kalam`; const all = t.letters.map((l) => (l.self ? 'me' : l.from)), rows = (k: number) => { const out: string[] = []; let line = ''; for (const x of ('from ' + list(k < all.length ? [...all.slice(0, k), `${all.length - k} more`] : all)).split(' ')) { const q = line ? line + ' ' + x : x; if (g.measureText(q).width > W - 160 * u) { out.push(line); line = x; } else line = q; } return [...out, line]; }; let k = all.length, r = rows(k); while (r.length > 7 && k > 1) r = rows((k = Math.max(1, Math.min(k - 1, Math.floor(k * 0.8))))); /* a full mailbox would run off the picture */ r.forEach((line, i) => g.fillText(line, 78 * u, (410 + i * 62) * u)); }
  g.restore();
}
export async function shareImage(night: Stage, t: ShareText): Promise<Blob> {
  await loadFonts(); const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d')!; const page = await night.whole?.(1080, 1920, t.letters); if (page) { yearNote(page.getContext('2d')!, 1080, t); return jpeg(page); }
  night.afterShow(); night.setActive(true); night.ambient(0); night.salute(t.letters); const from = night.time;
  return new Promise((ok) => { night.onFrame = (src) => { if (night.time - from < 1.45) return; night.onFrame = undefined; paint(g, src, 1080, 1920, t); ok(jpeg(c)); }; });
}
export async function shareVideo(night: Stage, t: ShareText, live: HTMLCanvasElement, progress: (p: number) => void): Promise<Blob> {
  await loadFonts(); if (!('MediaRecorder' in window) || !live.captureStream) throw new Error('This browser can’t record video. The image still works.');
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)); live.width = 720; live.height = 1280; const g = live.getContext('2d')!, rec = new MediaRecorder(live.captureStream(30), { mimeType: type, videoBitsPerSecond: 7e6 }), parts: Blob[] = []; rec.ondataavailable = (e) => parts.push(e.data);
  return new Promise((ok) => { rec.onstop = () => ok(new Blob(parts, { type: type?.split(';')[0] })); let end = 0, say = 0; night.setActive(true); night.playShow({ headline: () => { say = night.time; }, done: () => { end = night.time + 1.6; } }); const t0 = night.time, est = night.showSeconds; rec.start(500);
    night.onFrame = (src) => { const now = night.time; if (night.whole) { fill(g, src, 720, 1280); if (say) yearNote(g, 720, t); } else paint(g, src, 720, 1280, t, say ? Math.min(1, (now - say) / 0.5) : 0); progress(Math.min(0.99, (now - t0) / (est + 2))); if (end && now > end) { night.onFrame = undefined; rec.stop(); progress(1); } }; });
}

/* ---------- pictures for a story: 1080 by 1920, with the words clear of the strips where Instagram puts its own buttons ---------- */
const W = 1080, H = 1920, SANS = '"Familjen Grotesk Variable"';
/** The note from the screen, painted: torn paper, a title, a line of handwriting, a bit of tape. */
function note(g: G, o: { x: number; y: number; w: number; title: string; sub: string; rot: number; seed: number; tape: string; px?: number }) {
  const pad = 54, inner = o.w - pad * 2; let px = o.px ?? 88, t: string[]; do { g.font = `700 ${px}px ${SANS}`; t = wrap(g, o.title, inner); px -= 4; } while ((t.length > 3 || t.some((l) => g.measureText(l).width > inner)) && px > 40); px += 4;
  g.font = '400 45px Kalam'; const s = wrap(g, o.sub, inner), top = 96, th = t.length * px * 1.02, h = top + th + s.length * 58 + 44; g.save(); g.translate(o.x, o.y); g.rotate(o.rot); g.save(); g.shadowColor = 'rgba(10,4,0,.5)'; g.shadowBlur = 34; g.shadowOffsetY = 14; torn(g, 0, 0, o.w, h, PAPER, o.seed, 'trbl', 10); g.restore(); tape(g, o.w / 2, 4, 220, 62, -0.035, o.tape, 'stripe');
  g.fillStyle = INK; g.textAlign = 'left'; g.font = `700 ${px}px ${SANS}`; t.forEach((l, i) => g.fillText(l, pad, top + px * 0.74 + i * px * 1.02)); g.font = '400 45px Kalam'; s.forEach((l, i) => g.fillText(l, pad, top + th + 46 + i * 58)); g.restore(); return h;
}
/** An address on the same red label tape as the main buttons. */
function label(g: G, text: string, y: number) {
  let px = 50; do g.font = `700 ${px}px ${SANS}`; while (g.measureText(text).width > W - 190 && (px -= 2) > 22); const w = g.measureText(text).width + 84, h = 104, x = (W - w) / 2; g.save(); g.shadowColor = 'rgba(10,2,0,.5)'; g.shadowBlur = 26; g.shadowOffsetY = 10; g.fillStyle = '#C8321F'; g.fillRect(x, y, w, h); g.shadowColor = 'transparent';
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(255,255,255,.22)'); q.addColorStop(0.14, 'rgba(255,255,255,0)'); q.addColorStop(0.82, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = q; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, W / 2, y + h / 2 + px * 0.34); g.restore();
}
/** Your year in one line, on a torn note at the top of the page. */
function yearNote(g: G, w: number, t: ShareText) { const all = t.letters.map((l) => (l.self ? 'me' : l.from)), who = all.length > 9 ? [...all.slice(0, 8), `${all.length - 8} more`] : all; g.save(); g.scale(w / W, w / W); note(g, { x: 84, y: 150, w: 820, title: `${t.letters.length === 1 ? 'One letter' : `${t.letters.length} letters`} made ${t.owner}’s 2026`, sub: t.names ? `from ${list(who)}` : 'Every one of them became a firework.', rot: -0.018, seed: 5, tape: '#D9574A', px: 84 }); g.restore(); }
const nice = (url: string) => url.replace(/^https?:\/\//, '');
export interface MailText { /** null when the owner keeps the count to themselves */ count: number | null; accepting: boolean; /** midnight has passed */ after: boolean; /** null for a practice mailbox: its address stops working */ url: string | null }
function words({ count: n, accepting, after }: MailText): [string, string] {
  if (after) return [n ? `${n} ${n === 1 ? 'letter' : 'letters'} made it to midnight` : 'My mailbox opened at midnight', n === 1 ? 'It was a firework first.' : 'Every one was a firework first.'];
  const ask = accepting ? (n === 0 ? ' Yours can be the first.' : ' Yours can be next.') : ''; return [n ? `${n} ${n === 1 ? 'letter is' : 'letters are'} waiting for me` : accepting ? 'Write me a letter' : 'My mailbox is up', `${n ? (n === 1 ? 'It stays' : 'They stay') : 'It stays'} sealed until midnight on New Year.${ask}`];
}
/** The mailbox on its roof, the way its owner sees it, but never with a sender's name. */
export async function mailPicture(night: Stage, t: MailText, letters: Letter[]): Promise<Blob> {
  await loadFonts(); const col = (i: number) => letters[i % Math.max(1, letters.length)]?.style.color ?? ['#F3B73B', '#D9574A', '#3E8E7E'][i % 3], sh = (i: number) => letters[i % Math.max(1, letters.length)]?.shell ?? 'peony';
  const low = t.after && !!night.whole && !!letters.length; // where the fireworks stay, the words go under them
  const shot = await night.photo(W, H, { p: [0.86, 2.02, 6.5], t: [0.1, 1.02, 0], mail: low ? 0 : t.count === null ? 3 : 12, bursts: t.after ? [{ at: [-3.4, 9.6, -22], shell: sh(0), color: col(0), r: 3.4, age: 1.2 }, { at: [5.2, 8.2, -24], shell: sh(1), color: col(1), r: 3.6, age: 0.9 }, { at: [5.4, 3.4, -26], shell: sh(2), color: col(2), r: 2.6, age: 0.7 }] : [{ at: [3.6, 9.4, -24], shell: 'peony', color: col(0), r: 3, age: 0.9 }] });
  if (!shot) throw new Error('The rooftop is gone'); const g = shot.getContext('2d')!, [title, sub] = words(t); note(g, { x: low ? 140 : 84, y: low ? 1310 : 262, w: 800, title, sub, rot: -0.02, seed: 3, tape: '#E3A92B' }); if (t.accepting) label(g, t.url ? nice(t.url) : 'This is a practice mailbox', low ? 1672 : 1600); return jpeg(shot);
}
/** One envelope in front of the firework it became. Only ever the outside: the picture is made without the letter. */
export async function envelopePicture(night: Stage, l: Pick<Letter, 'style' | 'shell' | 'from' | 'to' | 'hand' | 'ink' | 'self'>, named: boolean, site: string): Promise<Blob> {
  await loadFonts(); const shot = await night.photo(W, H, { p: [0.2, 1.15, 6.6], t: [0, 3.55, 0], mail: 0, bursts: [{ at: [0, 17.6, -24], shell: l.shell, color: l.style.color, r: 5.2, age: 1.05 }] }); if (!shot) throw new Error('The rooftop is gone'); const g = shot.getContext('2d')!;
  const e = drawFront(l.style, l.to, named ? l.from : '', true, l.hand, l.ink), w = 940; g.save(); g.translate(W / 2, 985); g.rotate(-0.05); g.shadowColor = 'rgba(6,2,0,.62)'; g.shadowBlur = 54; g.shadowOffsetY = 24; g.imageSmoothingQuality = 'high'; g.drawImage(e, -w / 2, (-w * e.height) / e.width / 2, w, (w * e.height) / e.width); g.restore();
  const end = 1262 + note(g, { x: 150, y: 1262, w: 780, title: l.self ? 'A letter from me, to me' : named ? `A letter from ${l.from}` : 'Someone wrote me a letter', sub: 'It waited for midnight, then became this firework.', rot: 0.016, seed: 14, tape: l.style.stampColor, px: 76 });
  g.save(); g.font = `700 36px ${SANS}`; g.textAlign = 'center'; const m = g.measureText(nice(site)).width + 56; tape(g, W / 2, end + 62, m, 62, -0.01, '#FBF3DC'); g.fillStyle = INK; g.fillText(nice(site), W / 2, end + 74); g.restore(); return jpeg(shot);
}
