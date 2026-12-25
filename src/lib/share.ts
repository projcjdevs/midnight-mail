import type { Night } from '../three/night'; import type { Letter } from './types'; import { loadFonts } from './draw';
export interface ShareText { owner: string; letters: Letter[]; names: boolean }
const list = (n: string[]) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]);
function paint(g: CanvasRenderingContext2D, src: HTMLCanvasElement, W: number, H: number, t: ShareText, alpha = 1) {
  const k = Math.max(W / src.width, H / src.height), w = src.width * k, h = src.height * k; g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h); const u = W / 1080; g.save(); g.globalAlpha = alpha; const q = g.createLinearGradient(0, 0, 0, 700 * u); q.addColorStop(0, 'rgba(5,7,12,.82)'); q.addColorStop(0.72, 'rgba(5,7,12,.5)'); q.addColorStop(1, 'rgba(5,7,12,0)'); g.fillStyle = q; g.fillRect(0, 0, W, 700 * u); g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 26 * u;
  g.font = `700 ${104 * u}px "Familjen Grotesk Variable"`; g.fillText(`${t.letters.length} letters`, 76 * u, 210 * u); g.fillText(`made ${t.owner}’s 2026`, 76 * u, 318 * u, W - 150 * u);
  if (t.names) { g.font = `400 ${46 * u}px Kalam`; const words = ('from ' + list(t.letters.map((l) => (l.self ? 'me' : l.from)))).split(' '); let line = '', y = 410 * u; for (const x of words) { const q = line ? line + ' ' + x : x; if (g.measureText(q).width > W - 160 * u) { g.fillText(line, 78 * u, y); y += 62 * u; line = x; } else line = q; } g.fillText(line, 78 * u, y); }
  g.restore();
}
export async function shareImage(night: Night, t: ShareText): Promise<string> {
  await loadFonts(); const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d')!; night.afterShow(); night.setActive(true); night.ambient(0);
  t.letters.slice(0, 5).forEach((l, i) => night.fw.burst(night.skyPoint(i * 2 + 1, 9), l.shell, l.style.color, 3.3, i * 0.16)); const from = night.fw.time;
  return new Promise((ok) => { night.onFrame = (src) => { if (night.fw.time - from < 1.45) return; night.onFrame = undefined; paint(g, src, 1080, 1920, t); ok(c.toDataURL('image/png')); }; });
}
export async function shareVideo(night: Night, t: ShareText, live: HTMLCanvasElement, progress: (p: number) => void): Promise<string> {
  await loadFonts(); if (!('MediaRecorder' in window) || !live.captureStream) throw new Error('This browser can’t record video. The image still works.');
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x)); live.width = 720; live.height = 1280; const g = live.getContext('2d')!, rec = new MediaRecorder(live.captureStream(30), { mimeType: type, videoBitsPerSecond: 7e6 }), parts: Blob[] = []; rec.ondataavailable = (e) => parts.push(e.data);
  return new Promise((ok) => { rec.onstop = () => ok(URL.createObjectURL(new Blob(parts, { type: type?.split(';')[0] })) + (type?.includes('mp4') ? '#mp4' : '#webm')); let end = 0, say = 0; night.setActive(true); night.playShow({ headline: () => { say = night.fw.time; }, done: () => { end = night.fw.time + 1.6; } }); const t0 = night.fw.time, est = 6.5 + t.letters.length * 0.72; rec.start(500);
    night.onFrame = (src) => { const now = night.fw.time; paint(g, src, 720, 1280, t, say ? Math.min(1, (now - say) / 0.5) : 0); progress(Math.min(0.99, (now - t0) / (est + 2))); if (end && now > end) { night.onFrame = undefined; rec.stop(); progress(1); } }; });
}
