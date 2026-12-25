import qrcode from 'qrcode-generator';
import { canvas, drawStamp, INK, loadFonts, PAPER, pen, sheet, tape } from './draw';
/** Where a mailbox lives. Always the real address in production, so a link copied from a test deployment still works. */
export const linkTo = (slug: string) => { const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, ''); return `${site && !site.includes('localhost') ? site : location.origin}/to/${slug}`; };
/** The card people save and post: a sheet of paper with the QR code on it. */
export async function drawInvite(name: string, color: string, url: string) {
  await loadFonts(); const W = 1080, H = 1350, [c, g] = canvas(W, H); sheet(g, W, H, PAPER, 11, 0.5); g.textAlign = 'left'; g.fillStyle = INK;
  let px = 104; const title = `${name}’s mailbox`; do g.font = `700 ${px}px "Familjen Grotesk Variable"`; while (g.measureText(title).width > 700 && (px -= 4) > 48); g.fillText(title, 84, 208);
  pen(g, 'Write me a letter. It stays sealed until midnight on New Year.', 86, 290, 660, { px: 46, color: '#2438A6', lines: 3, lh: 1.22 });
  g.save(); g.shadowColor = 'rgba(20,10,0,.35)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.translate(812, 92); g.rotate(0.05); g.drawImage(drawStamp('2026', color === '#E9E3D3' ? '#C8321F' : color), 0, 0, 186, 227); g.restore();
  // Solid ink on plain white with a full quiet zone: decoration here would cost scans.
  const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), S = 720, m = Math.floor(S / (n + 8)), w = m * n, x = Math.round((W - w) / 2), y = 512; g.fillStyle = '#fff'; g.fillRect(x - m * 4, y - m * 4, w + m * 8, w + m * 8); g.fillStyle = INK; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x + k * m, y + r * m, m, m);
  tape(g, W / 2 - 110, y - m * 4 - 22, 220, 48, -0.03, '#E3A92B'); g.fillStyle = INK; g.textAlign = 'center'; let lp = 40; const plain = url.replace(/^https?:\/\//, ''); do g.font = `700 ${lp}px "Familjen Grotesk Variable"`; while (g.measureText(plain).width > W - 160 && (lp -= 2) > 20); g.fillText(plain, W / 2, 1284); return c;
}
