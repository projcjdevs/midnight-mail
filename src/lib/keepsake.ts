import type { Art } from '../ui/stickers';
// A keepsake: a letter that is a whole scrapbook, read sideways. The letter form can't make one and the server never takes one from it; what's in it lives in the letter itself, never in this code.
export type Bg = 'pink' | 'green' | 'cream' | 'lilac' | 'sky' | 'butter';
/** Everything is measured in thousandths of the page's height, from the top left of its own page. */
interface At { x: number; y: number; w: number; r: number }
export type Piece = At & ({ t: 'photo'; p: string; f: 'white' | 'print' | 'wave' | 'round' | 'cut'; s: string; tape: number } | { t: 'title' | 'note' | 'card' | 'bubble' | 'tape'; s: string; z: number } | { t: 'art'; a: Art; m: '' | 'bob' | 'wig' | 'hop' | 'beat' });
export interface Leaf { w: number; bg: Bg; sign: string; bumpy: boolean; items: Piece[] }
/** `photos`: which file it is in, where it starts and ends in there, how wide and high. Many small photos travel in one file. */
export interface Keepsake { hello: string; ask: string; title: string; under: string; cover: string; end: string; packs: string[]; photos: Record<string, [number, number, number, number, number]>; leaves: Leaf[] }
const o = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, n = (v: unknown, or = 0, lo = -4000, hi = 20000) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or), s = (v: unknown, max = 600) => (typeof v === 'string' ? v.slice(0, max) : ''), list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []), of = <T extends string>(all: readonly T[], v: unknown, or: T) => (all.includes(v as T) ? (v as T) : or);
/** Only what we know how to draw, and only plain text and numbers, so an odd value can't stop the page. */
export function safeKeepsake(v: unknown): Keepsake | undefined {
  const b = o(v), leaves = list(b.leaves, 40); if (!leaves.length) return;
  return { hello: s(b.hello), ask: s(b.ask), title: s(b.title), under: s(b.under), cover: s(b.cover), end: s(b.end), packs: list(b.packs, 6).map((x) => s(x)), photos: Object.fromEntries(Object.entries(o(b.photos)).slice(0, 120).map(([k, p]) => { const q = list(p, 5); return [k, [n(q[0], 0, 0, 5), n(q[1], 0, 0, 2e6), n(q[2], 0, 0, 2e6), n(q[3], 3, 1), n(q[4], 4, 1)]]; })),
    leaves: leaves.map((l) => { const q = o(l); return { w: n(q.w, 900, 100, 6000), bg: of(['pink', 'green', 'cream', 'lilac', 'sky', 'butter'], q.bg, 'cream'), sign: s(q.sign, 40), bumpy: q.bumpy === true, items: list(q.items, 60).map((i): Piece => { const z = o(i), at = { x: n(z.x), y: n(z.y), w: n(z.w, 200, 10), r: n(z.r, 0, -180, 180) }; return z.t === 'photo' ? { ...at, t: 'photo', p: s(z.p, 40), f: of(['white', 'print', 'wave', 'round', 'cut'], z.f, 'white'), s: s(z.s, 160), tape: n(z.tape, 0, 0, 4) } : z.t === 'art' ? { ...at, t: 'art', a: s(z.a, 20) as Art, m: of(['', 'bob', 'wig', 'hop', 'beat'], z.m, '') } : { ...at, t: of(['title', 'note', 'card', 'bubble', 'tape'], z.t, 'note'), s: s(z.s, 900), z: n(z.z, 28, 14, 200) }; }) }; }) };
}
