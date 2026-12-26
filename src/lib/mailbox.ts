import type { EnvelopeStyle, Hand, Letter } from './types'; import { hex, safeHand, safeShell, safeStyle } from './clean';
/** What the server says about a mailbox. Shared by the API and the screens; holds no letter text. */
export const PAINTS = [['#C8321F', 'Post-box red'], ['#1F4E9E', 'Jeepney blue'], ['#1E7A5A', 'Sari-sari green'], ['#E0A021', 'Mango'], ['#E9E3D3', 'Bone']] as const;
export const NAME_MAX = 12, YEAR = 2027;
export type ShowState = 'waiting' | 'playing' | 'seen';
/** The outside of an envelope, as `owner_mailbox()` returns it. */
export interface Cover { id: string; from: string; hand: Hand; ink: string; style: EnvelopeStyle; shell: Letter['shell']; self?: boolean; receivedAt: string; openedAt?: string | null }
export interface OwnerMailbox { id: string; slug: string; name: string; color: string; showCount: boolean; accepting: boolean; opensAt: string; now: string; show: ShowState; later: boolean; isTest: boolean; letters: Cover[]; /** put out of sight by the owner, who can bring them back */ hidden?: Cover[] }
export interface PublicMailbox { slug: string; name: string; color: string; accepting: boolean; opensAt: string; now: string; count: number | null; pile: EnvelopeStyle[] }
/** An envelope with nothing in it yet: the inside only ever arrives from /api/letters/[id], after midnight. */
const sealed = (c: Omit<Cover, 'receivedAt'> & { receivedAt?: string }, to: string): Letter => ({ id: c.id, from: String(c.from ?? '').slice(0, 72), to, hand: safeHand(c.hand), ink: hex(c.ink, '#2438A6'), style: safeStyle(c.style), shell: safeShell(c.shell), self: c.self || undefined, receivedAt: c.receivedAt ?? '', greeting: '', message: '', signoff: '', intro: '', closing: '', slides: [] });
export const ownerLetters = (m: OwnerMailbox) => m.letters.map((c) => sealed(c, m.name)), hiddenLetters = (m: OwnerMailbox) => (m.hidden ?? []).map((c) => sealed(c, m.name));
/** Visitors get designs only, so the scrap that says who it's from stays blank. */
export const visitorPile = (m: PublicMailbox) => m.pile.map((style, i) => sealed({ id: `pile${i}`, from: '', hand: 'kalam', ink: '#2438A6', style, shell: 'peony' }, m.name));
