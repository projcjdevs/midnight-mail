import type { EnvelopeStyle, Letter } from './types';
// The last letter in every mailbox: a thank-you from the people who made this site. It isn't in the database and it isn't anybody's private letter:
// everyone gets the same one, with their own name on it. Its words are in src/ui/Ours.tsx. Until it's opened, nobody is told who sent it.
export const OURS = 'ours';
export const OURS_STYLE: EnvelopeStyle = { color: '#3D6BD9', pattern: 'night', stamp: 'heart', stampColor: '#D9574A' };
/** The outside, before anyone knows who it's from. */
export const mystery = (to: string): Letter => ({ id: OURS, from: '???', to, hand: 'kalam', ink: '#2438A6', style: OURS_STYLE, shell: 'heart', receivedAt: '', greeting: '', message: '', signoff: '', intro: '', closing: '', slides: [] });
/** Which mailboxes opened theirs, kept in this browser only. On another device it's locked again, and that's fine. */
const KEY = 'midnight-mail-ours', kept = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };
export const oursRead = (slug: string) => kept().includes(slug);
export const keepOurs = (slug: string) => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...kept(), slug])].slice(-9))); } catch { /* it only locks again */ } };
