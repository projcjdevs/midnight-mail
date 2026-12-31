import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Letter } from './types'; import { OURS, oursRead } from './ours';
import { SAMPLE_LETTERS } from './letters';
import { hiddenLetters, ownerLetters, PLAIN, safeLook, visitorPile, type Look, type Place, type OwnerMailbox, type PublicMailbox, type ShowState } from './mailbox';
export const MIDNIGHT = Date.UTC(2026, 11, 31, 16, 0, 0); // Jan 1 2027, 00:00 in Manila
/** The mailbox being filled in on the front page. Kept in this browser so signing in, or a reload, never loses it. */
export interface Draft { name: string; color: string; look: Look; showCount: boolean; me: boolean }
interface State {
  /** sample: the made-up mailbox. owner: yours, from the server. visitor: someone else's, designs only. */
  kind: 'sample' | 'owner' | 'visitor'; slug: string; accepting: boolean; /** How many letters a visitor may know about; null when the owner hides it. */ count: number | null; /** Server clock minus this phone's clock. */ skew: number; /** Said once when the mailbox opens. */ note: string;
  owner: string; color: string; look: Look; showCount: boolean; selfDraft: boolean; /** Where the pile is: still on the crate, or put away for later. */ later: boolean; letters: Letter[]; /** Out of sight, but not gone. */ hidden: Letter[]; opened: Record<string, true>; show: ShowState; /** Made by `npm run rehearse`. */ rehearsal: boolean; /** Our thank-you letter is in it. */ ours: boolean;
  opensAt: number; sound: boolean; outbox: { id: string; to: string; via: 'mailbox' | 'link'; at: number }[]; draft: Draft; /** This browser has put up a mailbox before. */ mine: boolean; /** Where it stands, so the right picture shows while it loads. */ home: Place; /** Signed in but no mailbox yet, as far as this page knows. Never saved. */ fresh: boolean;
  set: (p: Partial<State>) => void; open: (id: string) => void; deliver: (l: Letter, via: 'mailbox' | 'link') => void; reset: () => void; own: (m: OwnerMailbox, note?: string) => void; /** What arrived since, without losing what was already read. */ refresh: (m: OwnerMailbox) => void; fill: (l: Letter) => void; /** Out of sight. */ hide: (id: string) => void; /** Back where it was. */ unhide: (id: string) => void; /** Gone for good. */ shred: (id: string) => void; visit: (m: PublicMailbox) => void;
}
const sample = { kind: 'sample' as State['kind'], slug: '', accepting: true, count: null as number | null, skew: 0, note: '', owner: 'projcjdevs', color: '#C8321F', look: { place: 'roof', door: 'flowers', extras: ['cat', 'fruits', 'horns'] } as Look, showCount: true, selfDraft: false, later: false, letters: SAMPLE_LETTERS, hidden: [] as Letter[], opened: {} as Record<string, true>, show: 'waiting' as ShowState, rehearsal: false, ours: false, opensAt: MIDNIGHT, outbox: [] as State['outbox'] };
const BLANK: Draft = { name: '', color: '#C8321F', look: PLAIN, showCount: true, me: false };
const memory = new Map<string, string>();
const safeStorage = { // storage can throw (private mode, sandboxed previews, quota)
  getItem: (k: string) => { try { return localStorage.getItem(k); } catch { return memory.get(k) ?? null; } },
  setItem: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { memory.set(k, v); } },
  removeItem: (k: string) => { try { localStorage.removeItem(k); } catch { memory.delete(k); } },
};
/** Lets go of its photos and voice note. */
const forget = (l: Letter) => { for (const u of [l.photo, l.voice, ...l.slides.map((x) => x.photo), ...(l.keep?.packs ?? [])]) if (u?.startsWith('blob:')) URL.revokeObjectURL(u); }, older = (a: Letter, b: Letter) => (a.receivedAt < b.receivedAt ? -1 : a.receivedAt > b.receivedAt ? 1 : 0), read = (m: OwnerMailbox) => Object.fromEntries([...m.letters, ...(m.hidden ?? [])].filter((l) => l.openedAt).map((l) => [l.id, true as const]));
const skew = (now: string) => Date.parse(now) - Date.now();
export const useStore = create<State>()(persist((set) => ({
  ...sample, sound: true, draft: BLANK, mine: false, home: 'roof', fresh: false,
  set: (p) => set(p),
  open: (id) => set((s) => ({ opened: { ...s.opened, [id]: true } })),
  deliver: (l, via) => set((s) => ({ letters: via === 'mailbox' ? [...s.letters, l] : s.letters, outbox: [{ id: l.id, to: l.to, via, at: Date.now() }, ...s.outbox] })),
  reset: () => set((s) => { s.letters.forEach(forget); return { ...sample }; }),
  fill: (l) => set((s) => ({ letters: s.letters.map((x) => (x.id === l.id ? l : x)) })),
  hide: (id) => set((s) => { const l = s.letters.find((x) => x.id === id); return l ? { letters: s.letters.filter((x) => x !== l), hidden: [...s.hidden, l].sort(older) } : {}; }),
  unhide: (id) => set((s) => { const l = s.hidden.find((x) => x.id === id); return l ? { hidden: s.hidden.filter((x) => x !== l), letters: [...s.letters, l].sort(older) } : {}; }),
  shred: (id) => set((s) => { for (const l of [...s.letters, ...s.hidden]) if (l.id === id) forget(l); return { letters: s.letters.filter((l) => l.id !== id), hidden: s.hidden.filter((l) => l.id !== id) }; }),
  refresh: (m) => set((s) => { const had = new Map([...s.letters, ...s.hidden].map((l) => [l.id, l])), letters = ownerLetters(m).map((l) => had.get(l.id) ?? l), same = letters.length === s.letters.length && letters.every((l, i) => l === s.letters[i]); return { skew: skew(m.now), accepting: m.accepting, showCount: m.showCount, letters: same ? s.letters : letters, hidden: hiddenLetters(m).map((l) => had.get(l.id) ?? l), opened: { ...s.opened, ...read(m) } }; }),
  own: (m, note = '') => set({ ...sample, kind: 'owner', slug: m.slug, accepting: m.accepting, skew: skew(m.now), note, owner: m.name, color: m.color, look: safeLook(m.look), showCount: m.showCount, later: m.later, show: m.show, rehearsal: m.isTest, ours: !!m.ours, opensAt: Date.parse(m.opensAt), letters: ownerLetters(m), hidden: hiddenLetters(m), opened: { ...read(m), ...(oursRead(m.slug) && { [OURS]: true as const }) }, draft: BLANK, mine: true, home: safeLook(m.look).place, fresh: false }),
  visit: (m) => set({ ...sample, kind: 'visitor', slug: m.slug, accepting: m.accepting, skew: skew(m.now), owner: m.name, color: m.color, look: safeLook(m.look), count: m.count, showCount: m.count !== null, opensAt: Date.parse(m.opensAt), letters: visitorPile(m) }),
  // Letters are never saved in the browser: only the sound switch and the mailbox being filled in.
}), { name: 'midnight-mail', version: 4, migrate: (old, v) => { const o = (old ?? {}) as Partial<State>; return (v === 3 ? { sound: true, ...(o.draft && { draft: o.draft }), mine: !!o.mine } : {}) as State; } /* before 4, a first tap on the speaker saved “off” by mistake */, partialize: (s) => ({ sound: s.sound, draft: s.draft, mine: s.mine, home: s.home }) as State, merge: (old, now) => { const o = (old ?? {}) as Partial<State>; return { ...now, ...o, home: safeLook({ place: o.home }).place, draft: { ...BLANK, ...o.draft, look: safeLook(o.draft?.look) } }; }, storage: createJSONStorage(() => safeStorage), skipHydration: true }));
