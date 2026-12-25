import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Letter } from './types';
import { SAMPLE_LETTERS } from './letters';
export const MIDNIGHT = Date.UTC(2026, 11, 31, 16, 0, 0); // Jan 1 2027, 00:00 in Manila
/** waiting: before midnight. playing: the show started (a reload lands on "resume"). seen: finished or skipped. */
export type ShowState = 'waiting' | 'playing' | 'seen';
interface State {
  owner: string; color: string; showCount: boolean; selfDraft: boolean; /** Where the pile is: still on the crate, or put away for later. */ later: boolean; letters: Letter[]; opened: Record<string, true>; show: ShowState;
  opensAt: number; sound: boolean; outbox: { id: string; to: string; via: 'mailbox' | 'link'; at: number }[];
  set: (p: Partial<State>) => void; open: (id: string) => void; deliver: (l: Letter, via: 'mailbox' | 'link') => void; reset: () => void;
}
const initial = { owner: 'Ana', color: '#C8321F', showCount: true, selfDraft: false, later: false, letters: SAMPLE_LETTERS, opened: {} as Record<string, true>, show: 'waiting' as ShowState, opensAt: MIDNIGHT, sound: true, outbox: [] as State['outbox'] };
const memory = new Map<string, string>();
const safeStorage = { // storage can throw (private mode, sandboxed previews, quota)
  getItem: (k: string) => { try { return localStorage.getItem(k); } catch { return memory.get(k) ?? null; } },
  setItem: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { memory.set(k, v); } },
  removeItem: (k: string) => { try { localStorage.removeItem(k); } catch { memory.delete(k); } },
};
export const useStore = create<State>()(persist((set) => ({
  ...initial,
  set: (p) => set(p),
  open: (id) => set((s) => ({ opened: { ...s.opened, [id]: true } })),
  deliver: (l, via) => set((s) => ({ letters: via === 'mailbox' ? [...s.letters, l] : s.letters, outbox: [{ id: l.id, to: l.to, via, at: Date.now() }, ...s.outbox] })),
  reset: () => set({ ...initial }),
}), { name: 'midnight-mail', version: 2, migrate: () => ({ ...initial }) as State, storage: createJSONStorage(() => safeStorage), skipHydration: true }));
