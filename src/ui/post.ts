'use client';
import type { Letter } from '../lib/types'; import type { Capsule } from '../lib/mailbox'; import { call, sorry, type Reply } from './api';
/** Files already uploaded for the letter in progress, so a second try only sends what's missing. */
let sentUp = new Map<string, string>(), upFor = '';
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const own = (u?: string) => !!u?.startsWith('data:');
async function put(url: string, file: Blob): Promise<boolean> {
  for (let i = 0; i < 3; i++) { if (i) await pause(900 * i); try { const r = await fetch(url, { method: 'PUT', body: file, headers: { 'Content-Type': file.type, 'cache-control': 'max-age=3600', 'x-upsert': 'false' }, signal: AbortSignal.timeout(60000) }); if (r.ok) return true; if (/duplicate|already exists/i.test(await r.text())) return true; /* it did arrive, only the answer got lost */ if (r.status < 500 && r.status !== 429) return false; } catch { /* no signal: once more */ } } return false;
}
/** Photos and the voice note go straight to private storage, before the letter. */
async function upload(slug: string, l: Letter): Promise<string> {
  const want: [string, 'photo' | 'voice'][] = []; const add = (u: string | undefined, k: 'photo' | 'voice') => { if (own(u) && !sentUp.has(u!) && !want.some(([x]) => x === u)) want.push([u!, k]); }; add(l.photo, 'photo'); for (const s of l.slides) if (s.type === 'photo') add(s.photo, 'photo'); add(l.voice, 'voice'); if (!want.length) return '';
  const files = await Promise.all(want.map(async ([u]) => (await fetch(u)).blob())), r = await call<{ files: { id: string; url: string }[] }>('POST', `/api/to/${slug}/media`, { files: files.map((f, i) => ({ kind: want[i][1], mime: f.type, bytes: f.size })) }); if (!r.ok) return r.error;
  const done = await Promise.all(r.data.files.map(async (f, i) => { const ok = await put(f.url, files[i]); if (ok) sentUp.set(want[i][0], f.id); return ok; })); return done.includes(false) ? 'upload' : '';
}
/** Sends a letter. `key` stays the same however often this is called for one letter, so it can only arrive once. */
export const post = (slug: string, l: Letter, key: string, me: boolean) => deliver<{ count: number | null }>(slug, l, key, `/api/to/${slug}/letters`, { me });
async function deliver<T>(slug: string, l: Letter, key: string, to: string, more: { me?: boolean }): Promise<Reply<T>> {
  if (upFor !== key) { sentUp = new Map(); upFor = key; } let last = 'offline';
  for (let i = 0; i < 3; i++) {
    if (i) await pause(1200 * i); const e = await upload(slug, l); if (e) { last = e; if (e === 'offline') continue; return { ok: false, error: e }; }
    const id = (u?: string) => (u ? sentUp.get(u) : undefined), { greeting, message, signoff, hand, ink, doodle, caption, intro, closing, style, shell, from, voiceSeconds } = l;
    const r = await call<T>('POST', to, { key, ...more, from, greeting, message, signoff, hand, ink, doodle, caption, intro, closing, style, shell, voiceSeconds, photo: id(l.photo), voice: id(l.voice), slides: l.slides.map((s) => ({ ...s, photo: s.type === 'photo' ? id(s.photo) : undefined })) });
    if (r.ok) { sentUp = new Map(); return r; } last = r.error; if (last === 'bad_media') { sentUp = new Map(); continue; } if (last !== 'offline' && last !== 'server') return r;
  }
  return { ok: false, error: last };
}
/** Seals a time capsule: the same way as a letter, only it stays with its writer. */
export async function seal(slug: string, l: Letter, key: string, practice: boolean): Promise<Reply<Capsule & { now: string }>> { return deliver(slug, l, key, `/api/capsule${practice ? '?rehearsal' : ''}`, {}); }
export const whyNot = (e: string, to: string, me: boolean) => ({
  upload: 'Your photo or voice note didn’t get through. Your letter is safe on this phone, so check your signal and try again.', bad_media: 'Your photo or voice note didn’t get through. Your letter is safe on this phone, so try again.', offline: 'No connection. Your letter is safe on this phone, so try again when you have signal.',
  no_room: 'There’s no room left for photos and voice notes. Take them out and your words can still go.', slow_down: 'A lot of letters came in at once. Yours is safe on this phone. Try again in an hour.', closed: `${to} isn’t taking any more letters. Your words are still on this phone.`, full: `${to}’s mailbox is full. Your words are still on this phone.`, missing: 'This mailbox was taken down.', have_one: 'There’s already a time capsule in your mailbox. Throw that one away first, or keep these words for later.', too_late: `It’s December 31 already, so this mailbox can’t lock a new one. Your words are still on this phone.`,
  signed_out: me ? 'You’re signed out. Open your mailbox and sign in, then come back here. Your letter is safe on this phone.' : sorry('server'), bad_request: 'Something in this letter can’t be sent. Check the name you signed with, and any odd symbols.' }[e] ?? `${sorry(e)} Your letter is safe on this phone.`);
