import type { EnvelopeStyle, Hand, Letter } from './types'; import { hex, safeHand, safeShell, safeStyle } from './clean';
/** What the server says about a mailbox. Shared by the API and the screens; holds no letter text. */
export const PAINTS = [['#C8321F', 'Post-box red'], ['#1F4E9E', 'Jeepney blue'], ['#1E7A5A', 'Sari-sari green'], ['#E0A021', 'Mango'], ['#E9E3D3', 'Bone'], ['#B8326E', 'Bougainvillea'], ['#6A4BA8', 'Ube'], ['#33363F', 'Charcoal']] as const;
/** Where it stands, what is painted on its door, and what lies around it. The first of each is what a mailbox has when nobody chose. */
export const PLACES = [['roof', 'Rooftop'], ['street', 'Street'], ['farm', 'Province'], ['beach', 'Beach']] as const, DOORS = [['plain', 'Plain'], ['sun', 'Sunburst'], ['stars', 'Stars'], ['flowers', 'Sampaguita'], ['banig', 'Banig']] as const;
export const EXTRAS = [['cat', 'Cat on top'], ['lights', 'Christmas lights'], ['fruits', 'Round fruits'], ['chair', 'Monobloc chair'], ['flags', 'Banderitas'], ['horns', 'Torotot'], ['beer', 'Beer'], ['plant', 'Gumamela'], ['kwitis', 'Unlit fireworks']] as const, EXTRAS_MAX = 3;
export type Place = (typeof PLACES)[number][0]; export type Door = (typeof DOORS)[number][0]; export type Extra = (typeof EXTRAS)[number][0];
export interface Look { place: Place; door: Door; extras: Extra[] }
export const PLAIN: Look = { place: 'roof', door: 'plain', extras: [] };
const known = <T extends string>(of: readonly (readonly [T, string])[], v: unknown) => of.find(([k]) => k === v)?.[0];
/** Only what we know how to draw: anything else falls back, so an odd value can't stop a page. */
export const safeLook = (v: unknown): Look => { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, x = Array.isArray(o.extras) ? o.extras : []; return { place: known(PLACES, o.place) ?? 'roof', door: known(DOORS, o.door) ?? 'plain', extras: EXTRAS.map(([k]) => k).filter((k) => x.includes(k)).slice(0, EXTRAS_MAX) }; };
export const NAME_MAX = 12, YEAR = 2027;
/** The time capsule as its owner may see it before its day: that it's there, never what's in it. */
export interface Capsule { id: string; sealedAt: string; opensAt: string; openedAt: string | null; ribbon: string }
export const CAPSULE_MAX = 1500;
/** A scroll with nothing on it yet: its words come from /api/letters/[id], on its day. */
export const capsuleLetter = (c: Capsule, to: string): Letter => ({ ...sealed({ id: c.id, from: '', hand: 'kalam', ink: '#2438A6', style: safeStyle({ color: c.ribbon }), shell: 'peony', self: true }, to), receivedAt: c.sealedAt });
export type ShowState = 'waiting' | 'playing' | 'seen';
/** The outside of an envelope, as `owner_mailbox()` returns it. */
export interface Cover { id: string; from: string; hand: Hand; ink: string; style: EnvelopeStyle; shell: Letter['shell']; self?: boolean; receivedAt: string; openedAt?: string | null }
export interface OwnerMailbox { id: string; slug: string; name: string; color: string; look?: unknown; showCount: boolean; accepting: boolean; opensAt: string; now: string; show: ShowState; later: boolean; isTest: boolean; /** it was up in time for our thank-you letter */ ours?: boolean; letters: Cover[]; /** put out of sight by the owner, who can bring them back */ hidden?: Cover[] }
export interface PublicMailbox { slug: string; name: string; color: string; look?: unknown; accepting: boolean; opensAt: string; now: string; count: number | null; pile: EnvelopeStyle[] }
/** An envelope with nothing in it yet: the inside only ever arrives from /api/letters/[id], after midnight. */
const sealed = (c: Omit<Cover, 'receivedAt'> & { receivedAt?: string }, to: string): Letter => ({ id: c.id, from: String(c.from ?? '').slice(0, 72), to, hand: safeHand(c.hand), ink: hex(c.ink, '#2438A6'), style: safeStyle(c.style), shell: safeShell(c.shell), self: c.self || undefined, receivedAt: c.receivedAt ?? '', greeting: '', message: '', signoff: '', intro: '', closing: '', slides: [] });
export const ownerLetters = (m: OwnerMailbox) => m.letters.map((c) => sealed(c, m.name)), hiddenLetters = (m: OwnerMailbox) => (m.hidden ?? []).map((c) => sealed(c, m.name));
/** Visitors get designs only, so the scrap that says who it's from stays blank. */
export const visitorPile = (m: PublicMailbox) => m.pile.map((style, i) => sealed({ id: `pile${i}`, from: '', hand: 'kalam', ink: '#2438A6', style, shell: 'peony' }, m.name));
