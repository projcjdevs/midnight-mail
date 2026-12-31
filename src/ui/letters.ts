'use client';
import type { Letter } from '../lib/types'; import { useStore } from '../lib/store'; import type { ShowState } from '../lib/mailbox'; import { hex, safeHand, safeShell, safeStyle } from '../lib/clean'; import { safeKeepsake } from '../lib/keepsake'; import { call, type Reply } from './api';
// Opening letters, and telling the server what happened. The words live in this page's memory while it's open, and nowhere else.
const wait = (ms: number) => new Promise<void>((ok) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); removeEventListener('online', done); ok(); } addEventListener('online', done); }); // signal back: go at once
const PASSING = ['offline', 'busy', 'server'];
/** Keeps trying for about ten minutes, because phone networks are at their worst at midnight. */
async function stubborn<T>(job: () => Promise<Reply<T>>): Promise<Reply<T>> { for (let i = 0; ; i++) { const r = await job(); if (r.ok || !PASSING.includes(r.error) || i >= 24) return r; await wait(Math.min(30000, 1200 * 1.6 ** i) * (0.7 + Math.random() * 0.6)); } }
/** Where this mailbox lives on the server: the real one, or the one made by `npm run rehearse`. */
export const box = () => `/api/mailbox${useStore.getState().rehearsal ? '?rehearsal' : ''}`;
/** A tiny file can unfold into a picture so big that it crashes a phone. Our pages send 1100 pixels at most, so the size written at the start of the file tells which ones didn't come from us. */
export function fits(b: ArrayBuffer, max = 2400) {
  const v = new DataView(b), t = (i: number) => String.fromCharCode(...new Uint8Array(b, i, 4)); if (b.byteLength < 30) return false; let w = 0, h = 0;
  if (t(0) === 'RIFF' && t(8) === 'WEBP') { const k = t(12); if (k === 'VP8X') { w = (v.getUint32(24, true) & 0xffffff) + 1; h = (v.getUint32(26, true) >>> 8) + 1; } else if (k === 'VP8L') { const x = v.getUint32(21, true); w = (x & 0x3fff) + 1; h = ((x >>> 14) & 0x3fff) + 1; } else if (k === 'VP8 ') { w = v.getUint16(26, true) & 0x3fff; h = v.getUint16(28, true) & 0x3fff; } }
  else if (v.getUint16(0) === 0xffd8) for (let i = 2; i + 9 < b.byteLength; ) { if (v.getUint8(i) !== 0xff) return false; const m = v.getUint8(i + 1); if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { h = v.getUint16(i + 5); w = v.getUint16(i + 7); break; } i += 2 + v.getUint16(i + 2); }
  return w > 0 && h > 0 && w <= max && h <= max;
}
/** Photos and voice notes are fetched once and kept as part of the page, because their links stop working after two minutes. */
async function grab(url: string | undefined, picture: boolean): Promise<string | undefined> { if (!url) return; for (let i = 0; i < 3; i++) { if (i) await wait(700 * i); try { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) }); if (r.ok) { const b = await r.blob(); return picture && !fits(await b.arrayBuffer()) ? undefined : URL.createObjectURL(b); } if (r.status < 500) return; } catch { /* once more */ } } return; }
type Inside = Pick<Letter, 'greeting' | 'message' | 'signoff' | 'doodle' | 'photo' | 'caption' | 'intro' | 'slides' | 'voice' | 'voiceSeconds' | 'closing'>;
/** Fetches what's inside one envelope. `locked` means the server's clock says it isn't midnight yet. */
export async function unseal(id: string): Promise<Reply<Letter>> {
  const cover = useStore.getState().letters.find((l) => l.id === id); if (!cover) return { ok: false, error: 'missing' }; if (cover.full && !cover.missing) return { ok: true, data: cover };
  const r = await unsealInto(id, cover); if (r.ok) useStore.getState().fill(r.data); return r;
}
/** The same for anything that opens this way: what the envelope doesn't say itself (a time capsule only shows its ribbon) comes with the words. */
export async function unsealInto(id: string, cover: Letter): Promise<Reply<Letter>> {
  const r = await call<{ letter: Inside & Partial<Pick<Letter, 'from' | 'hand' | 'ink' | 'style' | 'shell'>> & { keepsake?: unknown }; links: Record<string, string> }>('POST', `/api/letters/${id}`, { open: false }); if (!r.ok) return r;
  const { greeting, message, signoff, doodle, caption, intro, slides, voiceSeconds, closing, ...x } = r.data.letter, keep = safeKeepsake(x.keepsake), want = [...new Set([x.photo, x.voice, ...slides.map((s) => s.photo), ...(keep?.packs ?? [])].filter((k): k is string => !!k))], got = Object.fromEntries(await Promise.all(want.map(async (k) => [k, await grab(r.data.links[k], k !== x.voice)] as const)));
  const at = (k?: string) => (k ? got[k] : undefined), full: Letter = { ...cover, ...(cover.from ? {} : { from: String(x.from ?? 'me, back then'), hand: safeHand(x.hand), ink: hex(x.ink, '#2438A6'), style: safeStyle(x.style), shell: safeShell(x.shell) }), greeting, message, signoff, doodle, caption, intro, voiceSeconds, closing, photo: at(x.photo), voice: at(x.voice), slides: slides.map((s) => ({ ...s, photo: at(s.photo) })), ...(keep && { keep: { ...keep, packs: keep.packs.map((k) => at(k) ?? '') } }), full: true, missing: want.some((k) => !got[k]) || undefined };
  return { ok: true, data: full };
}
/** Has the first letter ready before it's tapped. */
export const unsealAhead = (id: string) => stubborn(() => unseal(id));
/** It has been read, on every device. */
export const opened = (id: string) => { const s = useStore.getState(); s.open(id); if (s.kind === 'owner') void stubborn(() => call('POST', `/api/letters/${id}`, { open: true, words: false })); };
let todo: { show?: ShowState; later?: boolean } = {}, busy = false;
/** Remembers how far the midnight show got. The screen never waits for this. */
export async function remember(p: typeof todo) {
  const s = useStore.getState(); s.set(p); if (s.kind !== 'owner') return; todo = { ...todo, ...p }; if (busy) return; busy = true; const path = box();
  while (Object.keys(todo).length) { const r = await stubborn(() => { const now = todo; todo = {}; return call('PATCH', path, now).then((x) => { if (!x.ok && PASSING.includes(x.error)) todo = { ...now, ...todo }; return x; }); }); if (!r.ok) break; } busy = false;
}
