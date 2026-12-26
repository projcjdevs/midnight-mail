import 'server-only';
import { randomInt } from 'node:crypto';
import { NAME_MAX, PAINTS, safeLook } from '../mailbox';
// Everything a browser sends is checked here before it reaches the database.
/** At least one character that leaves a mark: not only joiners, blanks or invisible fillers. */
const SEEN = /[^\p{Cf}\p{Z}\p{M}\p{Cn}\u115F\u1160\u3164\uFFA0\u2800]/u;
/** One line of plain text without control or direction-flipping characters. */
export const line = (v: unknown, max: number) => { if (typeof v !== 'string') return null; const t = v.replace(/[\p{Cc}\p{Cs}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim(); return SEEN.test(t) && [...t].length <= max ? t : null; };
export const mailboxName = (v: unknown) => line(v, NAME_MAX);
export const paint = (v: unknown) => PAINTS.find(([c]) => c === v)?.[0] ?? null;
/** Rebuilt from the choices we offer, so nothing else is ever stored. */
export const look = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? safeLook(v) : null);
/** A real place name such as Asia/Manila. Fixed offsets are refused; the database works out midnight from it. */
export const timezone = (v: unknown) => { if (typeof v !== 'string' || !(v === 'UTC' || /^[A-Z][A-Za-z_]+(\/[A-Za-z_-]+){1,2}$/.test(v)) || v.startsWith('Etc/')) return null; try { new Intl.DateTimeFormat('en', { timeZone: v }); return v; } catch { return null; } };
const offset = (z: string, at: Date) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(at).map((x) => [x.type, +x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at.getTime()) / 6e4) / 60; };
/** Would this place reach midnight well before the place the connection comes from? Then the phone's clock is probably set to somewhere it isn't. */
export const tooEarly = (claimed: string, seen: string | null) => { const real = timezone(seen); return !!real && offset(claimed, new Date()) - offset(real, new Date()) > 2; };
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no i, l, o, 0 or 1
/** "Bea" becomes bea-7k2fq. The database keeps test- addresses for test mailboxes. */
export const makeSlug = (name: string) => `${name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30).replace(/^-+|-+$/g, '').replace(/^test$|^test(?=-)/, 'tests') || 'mail'}-${Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;
