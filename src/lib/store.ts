import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Letter } from './types';
import { SAMPLE_LETTERS } from './letters';
import { ownerLetters, visitorPile, type OwnerMailbox, type PublicMailbox, type ShowState } from './mailbox';
export const MIDNIGHT = Date.UTC(2026, 11, 31, 16, 0, 0); // Jan 1 2027, 00:00 in Manila
/** The mailbox being filled in on the front page. Kept in this browser so signing in, or a reload, never loses it. */
export interface Draft { name: string; color: string; showCount: boolean; me: boolean }
interface State {
  /** sample: Ana's made-up mailbox. owner: yours, from the server. visitor: someone else's, designs only. */
  kind: 'sample' | 'owner' | 'visitor'; slug: string; accepting: boolean; /** How many letters a visitor may know about; null when the owner hides it. */ count: number | null; /** Server clock minus this phone's clock. */ skew: number; /** Said once when the mailbox opens. */ note: string;
  owner: string; color: string; showCount: boolean; selfDraft: boolean; /** Where the pile is: still on the crate, or put away for later. */ later: boolean; letters: Letter[]; opened: Record<string, true>; show: ShowState; /** Made by `npm run rehearse`. */ rehearsal: boolean;
  opensAt: number; sound: boolean; outbox: { id: string; to: string; via: 'mailbox' | 'link'; at: number }[]; draft: Draft; /** This browser has put up a mailbox before. */ mine: boolean; /** Signed in but no mailbox yet, as far as this page knows. Never saved. */ fresh: boolean;
  set: (p: Partial<State>) => void; open: (id: string) => void; deliver: (l: Letter, via: 'mailbox' | 'link') => void; reset: () => void; own: (m: OwnerMailbox, note?: string) => void; /** What arrived since, without losing what was already read. */ refresh: (m: OwnerMailbox) => void; fill: (l: Letter) => void; /** Hidden by its owner. */ drop: (id: string) => void; visit: (m: PublicMailbox) => void;
}
const sample = { kind: 'sample' as State['kind'], slug: '', accepting: true, count: null as number | null, skew: 0, note: '', owner: 'Ana', color: '#C8321F', showCount: true, selfDraft: false, later: false, letters: SAMPLE_LETTERS, opened: {} as Record<string, true>, show: 'waiting' as ShowState, rehearsal: false, opensAt: MIDNIGHT, outbox: [] as State['outbox'] };
const BLANK: Draft = { name: '', color: '#C8321F', showCount: true, me: false };
const memory = new Map<string, string>();
const safeStorage = { // storage can throw (private mode, sandboxed previews, quota)
  getItem: (k: string) => { try { return localStorage.getItem(k); } catch { return memory.get(k) ?? null; } },
  setItem: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { memory.set(k, v); } },
  removeItem: (k: string) => { try { localStorage.removeItem(k); } catch { memory.delete(k); } },
};
const skew = (now: string) => Date.parse(now) - Date.now();
export const useStore = create<State>()(persist((set) => ({
  ...sample, sound: true, draft: BLANK, mine: false, fresh: false,
  set: (p) => set(p),
  open: (id) => set((s) => ({ opened: { ...s.opened, [id]: true } })),
  deliver: (l, via) => set((s) => ({ letters: via === 'mailbox' ? [...s.letters, l] : s.letters, outbox: [{ id: l.id, to: l.to, via, at: Date.now() }, ...s.outbox] })),
  reset: () => set((s) => { for (const l of s.letters) for (const u of [l.photo, l.voice, ...l.slides.map((x) => x.photo)]) if (u?.startsWith('blob:')) URL.revokeObjectURL(u); return { ...sample }; }),
  fill: (l) => set((s) => ({ letters: s.letters.map((x) => (x.id === l.id ? l : x)) })),
  drop: (id) => set((s) => ({ letters: s.letters.filter((l) => l.id !== id) })),
  refresh: (m) => set((s) => { const had = new Map(s.letters.map((l) => [l.id, l])), letters = ownerLetters(m).map((l) => had.get(l.id) ?? l), same = letters.length === s.letters.length && letters.every((l, i) => l === s.letters[i]); return { skew: skew(m.now), accepting: m.accepting, showCount: m.showCount, letters: same ? s.letters : letters, opened: { ...s.opened, ...Object.fromEntries(m.letters.filter((l) => l.openedAt).map((l) => [l.id, true as const])) } }; }),
  own: (m, note = '') => set({ ...sample, kind: 'owner', slug: m.slug, accepting: m.accepting, skew: skew(m.now), note, owner: m.name, color: m.color, showCount: m.showCount, later: m.later, show: m.show, rehearsal: m.isTest, opensAt: Date.parse(m.opensAt), letters: ownerLetters(m), opened: Object.fromEntries(m.letters.filter((l) => l.openedAt).map((l) => [l.id, true as const])), draft: BLANK, mine: true, fresh: false }),
  visit: (m) => set({ ...sample, kind: 'visitor', slug: m.slug, accepting: m.accepting, skew: skew(m.now), owner: m.name, color: m.color, count: m.count, showCount: m.count !== null, opensAt: Date.parse(m.opensAt), letters: visitorPile(m) }),
  // Letters are never saved in the browser: only the sound switch and the mailbox being filled in.
}), { name: 'midnight-mail', version: 4, migrate: (old, v) => { const o = (old ?? {}) as Partial<State>; return (v === 3 ? { sound: true, ...(o.draft && { draft: o.draft }), mine: !!o.mine } : {}) as State; } /* before 4, a first tap on the speaker saved “off” by mistake */, partialize: (s) => ({ sound: s.sound, draft: s.draft, mine: s.mine }) as State, storage: createJSONStorage(() => safeStorage), skipHydration: true }));
