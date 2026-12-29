/** Turns the totals from the database into names and lists. Used by scripts/numbers.mjs for the words and by cards.ts for the pictures, so both say the same. */
import { DOORS, EXTRAS, PAINTS, PLACES } from '../../src/lib/mailbox'; import { SLIDE_TYPES } from '../../src/lib/letters'; import { HANDS, type Hand, type Pattern, type Shell, type StampArt } from '../../src/lib/types';
type Totals = Record<string, number>;
/** What public.numbers() gives back. */
export interface Raw { now: string; since: string | null; visitsSince: string | null; pagesSince: string | null; counted: Totals; days: Totals; mailboxes: number; timezones: number; letters: number; opened: number; written: number; average: number | null; most: number | null; paint: Totals; place: Totals; door: Totals; extras: Totals }
export interface Pick<K extends string = string> { key: K; name: string; n: number }
const PATTERNS: [Pattern, string][] = [['sampaguita', 'Sampaguita'], ['banig', 'Banig'], ['gingham', 'Gingham'], ['night', 'Gold leaf'], ['airmail', 'Airmail'], ['kraft', 'Brushed kraft']], STAMPS: [StampArt, string][] = [['2026', '2026'], ['firework', 'Firework'], ['moon', 'Moon'], ['heart', 'Heart']];
const SHELLS: [Shell, string][] = [['peony', 'Peony'], ['chrysanthemum', 'Chrysanthemum'], ['willow', 'Willow'], ['palm', 'Palm'], ['ring', 'Ring'], ['crackle', 'Crackle'], ['heart', 'Heart']];
const KINDS = SLIDE_TYPES.map((t) => [t.type, t.name] as const);
/** The most chosen first. Only things we know, and nothing nobody chose. */
const rank = <K extends string>(names: readonly (readonly [K, string])[], n: (k: K) => number | undefined): Pick<K>[] => names.map(([key, name]) => ({ key, name, n: n(key) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
export function sum(r: Raw) {
  const c = r.counted, of = (k: string) => c[k] ?? 0, visits = ['home', 'mailbox', 'example'].map((k) => of(`hello:${k}`)), days = Object.entries(r.days).sort((a, b) => b[1] - a[1]);
  return {
    now: r.now, since: r.since, visitsSince: r.visitsSince, pagesSince: r.pagesSince,
    visits: visits[0] + visits[1] + visits[2], qrPages: of('qrpage'), landed: { home: visits[0], mailbox: visits[1], example: visits[2] },
    mailboxes: Math.max(of('mailbox'), r.mailboxes), stillUp: r.mailboxes, timezones: r.timezones,
    letters: Math.max(of('letter'), r.letters), stillThere: r.letters, photo: of('photo'), voice: of('voice'), self: of('self'), capsules: of('capsule'), opened: Math.max(of('opened'), r.opened),
    pages: [1, 2, 3, 4].reduce((s, k) => s + k * of(`pages:${k}`), 0), scrapbooks: [1, 2, 3, 4].reduce((s, k) => s + of(`pages:${k}`), 0),
    kinds: rank(KINDS, (k) => c[`page:${k}`]),
    written: r.written, average: r.average ?? 0, most: r.most ?? 0, busiest: days[0] ? { day: days[0][0], n: days[0][1] } : null,
    paint: rank(PAINTS, (k) => r.paint[k]), place: rank(PLACES, (k) => r.place[k]), door: rank(DOORS, (k) => r.door[k]), extras: rank(EXTRAS, (k) => r.extras[k]),
    pattern: rank(PATTERNS, (k) => c[`pattern:${k}`]), stamp: rank(STAMPS, (k) => c[`stamp:${k}`]), shell: rank(SHELLS, (k) => c[`shell:${k}`]), hand: rank(Object.entries(HANDS).map(([k, h]) => [k as Hand, h.name] as const), (k) => c[`hand:${k}`]),
  };
}
export type Sum = ReturnType<typeof sum>;
