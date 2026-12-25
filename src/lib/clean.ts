import { HANDS, type EnvelopeStyle, type Hand, type Letter, type Pattern, type StampArt } from './types';
// Anyone with a link can write, so nothing about an envelope is trusted: one odd value must not stop the owner's midnight show.
const PATTERNS: Pattern[] = ['sampaguita', 'banig', 'gingham', 'kraft', 'airmail', 'night'], STAMPS: StampArt[] = ['2026', 'firework', 'moon', 'heart'], SHELLS: Letter['shell'][] = ['peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'crackle', 'heart'];
const one = <T extends string>(of: readonly T[], v: unknown, or: T): T => (of.includes(v as T) ? (v as T) : or);
/** A plain #RRGGBB. Anything longer could smuggle a web address into the page's styles. */
export const hex = (v: unknown, or: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
export const safeHand = (v: unknown): Hand => one(Object.keys(HANDS) as Hand[], v, 'kalam');
export const safeShell = (v: unknown) => one(SHELLS, v, 'peony');
export const safeStyle = (v: unknown): EnvelopeStyle => { const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; return { color: hex(s.color, '#C8321F'), pattern: one(PATTERNS, s.pattern, 'kraft'), stamp: one(STAMPS, s.stamp, '2026'), stampColor: hex(s.stampColor, '#1F3FA8') }; };
