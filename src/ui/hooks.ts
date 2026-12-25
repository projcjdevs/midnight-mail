'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { grainTile, loadFonts } from '../lib/draw'; import type { Night } from '../three/night'; import { useStore } from '../lib/store'; import { bang, pauseAll, setSound, sfx, unlock } from '../lib/sound'; import type { Letter } from '../lib/types';
export type Route = 'home' | 'mailbox' | 'write' | 'peek' | 'to';
export const Go = createContext<(r: Route) => void>(() => {}); export const useGo = () => useContext(Go);
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Paper grain for CSS, sound from the first tap, silence when the tab is hidden. Used once, at the top. */
export function useAtmosphere() {
  const sound = useStore((s) => s.sound); useEffect(() => setSound(sound), [sound]);
  useEffect(() => { document.documentElement.style.setProperty('--grain', `url(${grainTile().toDataURL('image/webp', 0.8)})`); void loadFonts(); const taps = ['pointerup', 'touchend', 'click', 'keydown']; for (const e of taps) addEventListener(e, unlock, { passive: true }); const v = () => pauseAll(document.hidden); document.addEventListener('visibilitychange', v); return () => { for (const e of taps) removeEventListener(e, unlock); document.removeEventListener('visibilitychange', v); }; }, []);
}
/** Mounts the rooftop. Returns null until it is ready, or 'flat' when this device has no WebGL. `first` replaces the store's name and letters for the very first frame. */
export function useNight(first?: { name: string; letters: Letter[] }) {
  const ref = useRef<HTMLCanvasElement>(null), [night, setNight] = useState<Night | 'flat' | null>(null);
  useEffect(() => { let n: Night | undefined, dead = false; const s = useStore.getState(); void Promise.all([import('../three/night'), loadFonts()]).then(([m]) => { if (dead || !ref.current) return; try { n = new m.Night(ref.current, { name: first?.name ?? s.owner, color: s.color, letters: first?.letters ?? s.letters, reduced: reducedMotion() }); n.fw.onBang = (k, p, x, sh) => { if (n!.active) bang(k, p, x, sh); }; n.onLand = () => sfx('land', { gain: 0.5 }); setNight(n); } catch (e) { console.warn('3D unavailable', e); setNight('flat'); } }); return () => { dead = true; n?.dispose(); }; }, []); // eslint-disable-line
  return [ref, night] as const;
}
/** The time, kept fresh while `ms` isn't 0. */
export function useNow(ms = 250) { const [t, set] = useState(() => Date.now()); useEffect(() => { if (!ms) return; set(Date.now()); const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, [ms]); return t; }
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const inWords = (n: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? String(n);
