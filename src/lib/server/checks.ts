import 'server-only';
import { randomInt } from 'node:crypto';
import { NAME_MAX, PAINTS } from '../mailbox';
// Everything a browser sends is checked here before it reaches the database.
/** One line of plain text without control or direction-flipping characters. */
export const line = (v: unknown, max: number) => { if (typeof v !== 'string') return null; const t = v.replace(/[\p{Cc}\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim(); return t && [...t].length <= max ? t : null; };
export const mailboxName = (v: unknown) => line(v, NAME_MAX);
export const paint = (v: unknown) => PAINTS.find(([c]) => c === v)?.[0] ?? null;
/** A real place name such as Asia/Manila. Fixed offsets are refused; the database works out midnight from it. */
export const timezone = (v: unknown) => { if (typeof v !== 'string' || !(v === 'UTC' || /^[A-Z][A-Za-z_]+(\/[A-Za-z_-]+){1,2}$/.test(v)) || v.startsWith('Etc/')) return null; try { new Intl.DateTimeFormat('en', { timeZone: v }); return v; } catch { return null; } };
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no i, l, o, 0 or 1
/** "Ana" becomes ana-7k2fq. */
export const makeSlug = (name: string) => `${name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'mail'}-${Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;
