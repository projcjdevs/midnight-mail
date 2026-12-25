'use client';
import type { Letter } from '../lib/types'; import { useStore } from '../lib/store'; import type { ShowState } from '../lib/mailbox'; import { call, type Reply } from './api';
// Opening letters, and telling the server what happened. The words live in this page's memory while it's open, and nowhere else.
const wait = (ms: number) => new Promise<void>((ok) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); removeEventListener('online', done); ok(); } addEventListener('online', done); }); // signal back: go at once
const PASSING = ['offline', 'busy', 'server'];
/** Keeps trying for about ten minutes, because phone networks are at their worst at midnight. */
async function stubborn<T>(job: () => Promise<Reply<T>>): Promise<Reply<T>> { for (let i = 0; ; i++) { const r = await job(); if (r.ok || !PASSING.includes(r.error) || i >= 24) return r; await wait(Math.min(30000, 1200 * 1.6 ** i) * (0.7 + Math.random() * 0.6)); } }
/** Where this mailbox lives on the server: the real one, or the one made by `npm run rehearse`. */
export const box = () => `/api/mailbox${useStore.getState().rehearsal ? '?rehearsal' : ''}`;
/** Photos and voice notes are fetched once and kept as part of the page, because their links stop working after two minutes. */
async function grab(url: string | undefined): Promise<string | undefined> { if (!url) return; for (let i = 0; i < 3; i++) { if (i) await wait(700 * i); try { const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(30000) }); if (r.ok) return URL.createObjectURL(await r.blob()); if (r.status < 500) return; } catch { /* once more */ } } return; }
type Inside = Pick<Letter, 'greeting' | 'message' | 'signoff' | 'doodle' | 'photo' | 'caption' | 'intro' | 'slides' | 'voice' | 'voiceSeconds' | 'closing'>;
/** Fetches what's inside one envelope. `locked` means the server's clock says it isn't midnight yet. */
export async function unseal(id: string): Promise<Reply<Letter>> {
  const cover = useStore.getState().letters.find((l) => l.id === id); if (!cover) return { ok: false, error: 'missing' }; if (cover.full && !cover.missing) return { ok: true, data: cover };
  const r = await call<{ letter: Inside; links: Record<string, string> }>('POST', `/api/letters/${id}`, { open: false }); if (!r.ok) return r;
  const { greeting, message, signoff, doodle, caption, intro, slides, voiceSeconds, closing, ...x } = r.data.letter, want = [...new Set([x.photo, x.voice, ...slides.map((s) => s.photo)].filter((k): k is string => !!k))], got = Object.fromEntries(await Promise.all(want.map(async (k) => [k, await grab(r.data.links[k])] as const)));
  const at = (k?: string) => (k ? got[k] : undefined), full: Letter = { ...cover, greeting, message, signoff, doodle, caption, intro, voiceSeconds, closing, photo: at(x.photo), voice: at(x.voice), slides: slides.map((s) => ({ ...s, photo: at(s.photo) })), full: true, missing: want.some((k) => !got[k]) || undefined };
  useStore.getState().fill(full); return { ok: true, data: full };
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
