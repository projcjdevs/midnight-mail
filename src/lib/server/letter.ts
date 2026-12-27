import 'server-only';
import { createHmac } from 'node:crypto';
import { SLIDE_TYPES } from '../letters'; import { hex, safeHand, safeShell, safeStyle } from '../clean'; import type { SlideType } from '../types';
import { line } from './checks'; import { db, env, SLUG } from './db'; import { address } from './session';
// Anyone with a link can write, so a letter is never passed on as it came: it is rebuilt here from the fields we know.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
class Bad extends Error {}
const must = (v: unknown, max: number) => { const t = line(v, max); if (t === null) throw new Bad(); return t; };
const maybe = (v: unknown, max: number) => (v === undefined || v === null || (typeof v === 'string' && !v.trim()) ? undefined : must(v, max));
/** Several lines of plain text. Broken halves of emoji, control and direction-flipping characters go; line breaks stay. */
const lines = (v: unknown, max: number) => { if (typeof v !== 'string') throw new Bad(); const t = v.replace(/[^\P{Cc}\n]|[\p{Cs}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, '').replace(/\n{4,}/g, '\n\n\n').trim(); if (line(t, max) === null || [...t].length > max) throw new Bad(); return t; };
const file = (v: unknown, into: Map<string, 'photo' | 'voice'>, kind: 'photo' | 'voice') => { if (v === undefined || v === null || v === '') return undefined; if (typeof v !== 'string' || !UUID.test(v) || (into.get(v) ?? kind) !== kind) throw new Bad(); into.set(v, kind); return v; };
export interface Checked { key: string; me: boolean; cover: Record<string, unknown>; words: Record<string, unknown>; files: Map<string, 'photo' | 'voice'> }
/** The letter as we'll keep it, or null when it isn't one. Photos and the voice note are only ever our own numbers for them, never an address. */
export function letter(b: Record<string, unknown> | null, most = 700): Checked | null {
  if (!b) return null; try {
    const files: Checked['files'] = new Map(), key = b.key; if (typeof key !== 'string' || !UUID.test(key)) return null;
    const slides = (Array.isArray(b.slides) ? b.slides : []) as unknown[]; if (slides.length > 4) return null;
    const cover = { from: must(b.from, 36), hand: safeHand(b.hand), ink: hex(b.ink, '#2438A6'), shell: safeShell(b.shell), style: safeStyle(b.style) };
    const doodle = b.doodle || undefined; if (doodle !== undefined && (typeof doodle !== 'string' || doodle.length > 14000 || !/^M[MLl0-9 -]*$/.test(doodle))) return null;
    const pages = slides.map((x) => { const s = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, d = SLIDE_TYPES.find((t) => t.type === (s.type as SlideType)); if (!d) throw new Bad(); const p: Record<string, unknown> = { type: d.type, a: '' }; for (const f of d.fields) { const v = f.key === 'a' && d.type !== 'photo' ? must(s.a, f.max) : maybe(s[f.key], f.max); if (v !== undefined) p[f.key] = v; } if (d.type === 'photo') { p.photo = file(s.photo, files, 'photo'); if (!p.photo) throw new Bad(); } return p; });
    const photo = file(b.photo, files, 'photo'), voice = file(b.voice, files, 'voice'), secs = Math.round(Number(b.voiceSeconds));
    const words = { greeting: must(b.greeting, 40), message: lines(b.message, most), signoff: must(b.signoff, 20), doodle, photo, caption: photo && maybe(b.caption, 48), intro: must(b.intro, 80), slides: pages, voice, voiceSeconds: voice && Math.min(20, Math.max(1, secs || 1)), closing: must(b.closing, 70) };
    return { key, me: b.me === true, cover, words, files };
  } catch (e) { if (e instanceof Bad) return null; throw e; }
}
/** A scrambled stand-in for the writer's address, so the address itself is never kept. A home or phone gets a whole IPv6 /64, so that counts as one. */
const mark = async () => { let ip = await address(); if (ip.includes(':') && !ip.includes('.')) { const [a, z] = ip.split('::'), h = a.split(':').filter(Boolean), t = z ? z.split(':') : []; ip = (z === undefined ? h : [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t]).slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '').toLowerCase()).join(':'); } return createHmac('sha256', env('RATE_SALT')).update(ip).digest('base64url').slice(0, 24); };
const allow = async (bucket: string, max: number) => { const { data, error } = await db().rpc('allow', { p_bucket: bucket, p_seconds: 3600, p_max: max }); if (error) throw error; return data === true; };
/** Generous, because many phones on one mobile network share an address. */
export const mayUpload = async (mailbox: string) => { const m = await mark(); return (await allow(`up:${m}`, 300)) && allow(`up:${mailbox}:${m}`, 40); };
/** Counted for each writer in each mailbox, never for the mailbox as a whole: then one stranger could use it all up and shut everybody else out. */
export const maySend = async (mailbox: string) => { const m = await mark(); return (await allow(`from:${m}`, 150)) && allow(`to:${mailbox}:${m}`, 40); };
/** New mailboxes from one address. */
export const mayMake = async () => allow(`make:${await mark()}`, 60);
/** First visits from one address, so nobody can blow up the number of visitors. A whole campus or phone network can share one. */
export const mayGreet = async () => allow(`hi:${await mark()}`, 300);
/** Did its files really arrive in this mailbox, and are they what was announced? (Files already in a letter: this is a retry, and drop_letter knows what to say.) */
export async function arrived(mailbox: string, l: Checked): Promise<boolean> {
  const ids = [...l.files.keys()], { data: rows, error } = await db().from('media').select('id, kind, path, mime, bytes, letter_id').eq('mailbox_id', mailbox).in('id', ids); if (error) throw error;
  if (rows.length !== ids.length || rows.some((m) => m.kind !== l.files.get(m.id))) return false;
  const there = await Promise.all(rows.filter((m) => !m.letter_id).map(async (m) => { const { data, error: e } = await db().storage.from('letters').info(m.path); if (e && !/not.?found|no such/i.test(`${e.message} ${(e as { code?: string }).code ?? ''}`)) throw e; return !!data && data.size === m.bytes && data.contentType === m.mime; })); return !there.includes(false);
}
export async function target(slug: string): Promise<{ id: string; owner_id: string; accepting: boolean } | null> { if (!SLUG.test(slug)) return null; const { data, error } = await db().from('mailboxes').select('id, owner_id, accepting').eq('slug', slug).maybeSingle(); if (error) throw error; return data; }
