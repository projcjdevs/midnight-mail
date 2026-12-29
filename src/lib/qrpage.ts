/** The scrapbook page an owner makes round their QR code: starting pages, the finished picture, and the draft. All of it happens on their own phone; nothing here is ever sent to us. */
import { canvas, loadFonts } from './draw';
import { isDark, PAGE_H, PAGE_W, paintBit, paintGround, type Bit, type GroundKind, type Pic, type What } from './bits';
export interface QrPage { ground: GroundKind; color: string; bits: Bit[] }
export const PROMPTS = ['Write me a letter!', 'Send me our song!', 'Give me a photo of us', 'Tell me our inside joke', 'What was our best day this year?', 'I can’t open it until midnight, promise'];
export const PHOTOS_MAX = 6, BITS_MAX = 40, WORDS_MAX = 90;
let count = 0; export const newId = () => `${Date.now().toString(36)}${(count++).toString(36)}`;
const put = (x: number, y: number, s: number, r: number, w: What): Bit => ({ ...w, id: newId(), x, y, s, r }) as Bit;
const nice = (url: string) => url.replace(/^https?:\/\//, '');
export const TEMPLATES = [['brown', 'Brown paper'], ['album', 'Black album'], ['fiesta', 'Gingham'], ['notes', 'Graph paper']] as const;
export type Template = (typeof TEMPLATES)[number][0];
/** Half-made pages. Everything on them can be moved, changed or taken off, except that a page always keeps its QR code. */
export function start(t: Template, name: string, color: string, url: string): QrPage {
  const main = color === '#E9E3D3' ? '#C8321F' : color, link = nice(url), words = (text: string, paper: Extract<What, { k: 'words' }>['paper'], ink = '#2438A6', hand: 'kalam' | 'nanum' | 'aurore' | 'gaegu' = 'kalam'): What => ({ k: 'words', text, paper, hand, ink }), stick = (art: Extract<What, { k: 'sticker' }>['art'], c = main): What => ({ k: 'sticker', art, color: c }), washi = (c: string, kind: Extract<What, { k: 'tape' }>['kind']): What => ({ k: 'tape', color: c, kind });
  if (t === 'album') return { ground: 'black', color: main, bits: [put(560, 370, 1, -0.02, { k: 'name', text: name, color: main, color2: '#E3A92B' }), put(325, 765, 1.04, -0.08, { k: 'slot' }), put(780, 735, 0.95, 0.07, { k: 'slot' }), put(650, 1235, 1, 0.03, { k: 'qr', url, shape: 'dots', ink: '#1C1B22', mid: 'heart' }), put(650, 951, 0.76, -0.04, washi('#E3A92B', 'check')), put(190, 1190, 0.86, -0.08, words('Write me a letter!', 'none', '#2438A6', 'aurore')), put(200, 1400, 0.92, -0.35, stick('sampaguita')), put(985, 985, 0.62, 0.12, stick('wax', '#A3260F')), put(560, 1635, 0.95, -0.012, { k: 'link', text: link })] };
  if (t === 'fiesta') return { ground: 'gingham', color: main, bits: [put(540, 370, 1, 0.015, { k: 'name', text: name, color: main, color2: '#1F4E9E' }), put(540, 915, 1.2, -0.02, { k: 'qr', url, shape: 'round', ink: '#1C1B22', mid: 'parol' }), put(840, 575, 0.7, 0.6, washi('#3E8E7E', 'dots')), put(128, 660, 0.8, -0.16, stick('parol', '#C8321F')), put(900, 1370, 0.86, 0.06, stick('torotot', '#C8321F')), put(450, 1420, 1.1, -0.03, words('Write me a letter! I can’t open it until midnight on New Year.', 'yellow')), put(130, 1330, 0.74, 0.05, stick('fruits')), put(540, 1645, 0.95, 0.01, { k: 'link', text: link })] };
  if (t === 'notes') return { ground: 'graph', color: main, bits: [put(560, 365, 1, -0.025, { k: 'name', text: name, color: main, color2: '#2F9C8C' }), put(765, 700, 1.02, 0.06, words('What was our best day this year?', 'torn')), put(325, 755, 1, -0.06, { k: 'slot' }), put(640, 1235, 1.08, 0.02, { k: 'qr', url, shape: 'hearts', ink: '#8A1F3D', mid: 'mail' }), put(640, 929, 0.8, -0.03, washi('#B8326E', 'dots')), put(200, 1165, 0.9, 0.1, stick('arrow', '#2438A6')), put(170, 1420, 0.9, -0.05, stick('cat')), put(960, 1590, 0.76, 0.14, stick('heart', main)), put(520, 1645, 0.95, -0.01, { k: 'link', text: link })] };
  return { ground: 'kraft', color: main, bits: [put(560, 370, 1, -0.02, { k: 'name', text: name, color: main, color2: '#2438A6' }), put(325, 790, 1.12, -0.07, { k: 'slot' }), put(770, 740, 1.05, 0.05, words('Write me a letter! I can’t open it until midnight.', 'torn')), put(665, 1235, 1.06, 0.025, { k: 'qr', url, shape: 'round', ink: '#1C1B22', mid: 'heart' }), put(665, 936, 0.78, -0.04, washi('#D9574A', 'stripe')), put(190, 1300, 0.95, -0.08, stick('parol', main)), put(950, 560, 0.62, 0.12, stick('stamp', main)), put(200, 1590, 0.8, -0.2, stick('sampaguita')), put(620, 1640, 0.95, -0.012, { k: 'link', text: link })] };
}
/** The page as one picture. Empty photo places stay out of it unless asked for. `w` is how wide it should be. */
export async function compose(p: QrPage, pics: Map<string, Pic>, w = PAGE_W, slots = false): Promise<HTMLCanvasElement> {
  await loadFonts(); const k = w / PAGE_W, [c, g] = canvas(w, PAGE_H * k); g.imageSmoothingQuality = 'high'; g.drawImage(paintGround(p.ground, p.color), 0, 0, c.width, c.height); g.scale(k, k);
  for (const b of p.bits) { if (b.k === 'slot' && !slots) continue; const q = Math.min(2, Math.max(0.5, b.s * k * (k < 1 ? 1.4 : 1))), i = paintBit(b, pics, isDark(p.ground), q); if (!i) continue; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(b.s, b.s); g.drawImage(i.c, -i.w / 2, -i.h / 2, i.w, i.h); g.restore(); }
  return c;
}
/** Reads the finished picture the way a camera would. */
export async function scans(c: HTMLCanvasElement, url: string): Promise<boolean> {
  const { default: read } = await import('jsqr'); for (const w of [540, 420, 810, 1080]) { const [t, g] = canvas(w, (w * PAGE_H) / PAGE_W); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); const d = g.getImageData(0, 0, t.width, t.height); if (read(d.data, t.width, t.height, { inversionAttempts: 'dontInvert' })?.data === url) return true; await new Promise((ok) => setTimeout(ok)); } return false;
}
/** A chosen photo, made small. A picture that already has nothing round it (a PNG cutout) is a cutout from the start. */
export async function openPhoto(f: Blob): Promise<{ pic: Pic; blob: Blob; clear: boolean }> {
  const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1000 / Math.max(b.width, b.height)), [c, g] = canvas(b.width * k, b.height * k); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close();
  const [t, tg] = canvas(40, 40); tg.drawImage(c, 0, 0, 40, 40); const d = tg.getImageData(0, 0, 40, 40).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 20) n++; const clear = n > 130;
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error('No picture'))), clear ? 'image/png' : 'image/jpeg', 0.86)); return { pic: c, blob, clear };
}
/* ---------- the draft, kept on this phone ---------- */
/** Photos are kept as plain bytes: Safari can refuse to store a Blob. */
interface Kept { page: QrPage; pics: Record<string, { type: string; bytes: ArrayBuffer }> }
const store = <T,>(mode: IDBTransactionMode, go: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T | undefined>((ok) => { try { const o = indexedDB.open('midnight-mail-pages', 1); o.onupgradeneeded = () => o.result.createObjectStore('pages'); o.onerror = o.onblocked = () => ok(undefined); o.onsuccess = () => { const db = o.result; try { const r = go(db.transaction('pages', mode).objectStore('pages')); r.onsuccess = () => { ok(r.result); db.close(); }; r.onerror = () => { ok(undefined); db.close(); }; } catch { ok(undefined); db.close(); } }; } catch { ok(undefined); /* a private window may refuse: the page still works, it just isn't remembered */ } });
export const keep = async (slug: string, page: QrPage, blobs: Record<string, Blob>) => { try { const pics = Object.fromEntries(await Promise.all(Object.entries(blobs).map(async ([id, b]) => [id, { type: b.type, bytes: await b.arrayBuffer() }] as const))); await store('readwrite', (s) => s.put({ page, pics } satisfies Kept, slug)); } catch { /* not remembered, then */ } }, forget = (slug: string) => store('readwrite', (s) => s.delete(slug));
export async function kept(slug: string, url: string): Promise<{ page: QrPage; pics: Map<string, Pic>; blobs: Record<string, Blob> } | null> {
  const k = (await store<Kept | undefined>('readonly', (s) => s.get(slug))) as Kept | undefined; if (!k?.page?.bits?.some((b) => b.k === 'qr')) return null; const pics = new Map<string, Pic>(), blobs: Record<string, Blob> = {};
  for (const [id, b] of Object.entries(k.pics ?? {})) try { const blob = new Blob([b.bytes], { type: b.type }); pics.set(id, (await openPhoto(blob)).pic); blobs[id] = blob; } catch { /* that photo is gone */ }
  return { page: { ...k.page, bits: k.page.bits.filter((b) => b.k !== 'photo' || pics.has(b.pic)).map((b) => (b.k === 'qr' ? { ...b, url } : b)) }, pics, blobs };
}
