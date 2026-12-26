'use client';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { grainTile, loadFonts } from '../lib/draw'; import type { MakeBook, MakeEnvelope, Stage } from '../lib/stage'; import { useStore } from '../lib/store'; import { bang, pauseAll, setSound, sfx, unlock } from '../lib/sound'; import type { Letter } from '../lib/types';
export type Route = 'home' | 'mailbox' | 'write' | 'peek' | 'to';
export const Go = createContext<(r: Route) => void>(() => {}); export const useGo = () => useContext(Go);
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Paper grain for CSS, sound from the first tap, silence when the tab is hidden. Used once, at the top. */
export function useAtmosphere() {
  const sound = useStore((s) => s.sound); useEffect(() => setSound(sound), [sound]);
  useEffect(() => { document.documentElement.style.setProperty('--grain', `url(${grainTile().toDataURL('image/webp', 0.8)})`); void loadFonts(); const taps = ['pointerup', 'touchend', 'click', 'keydown']; for (const e of taps) addEventListener(e, unlock, { passive: true }); const v = () => pauseAll(document.hidden); document.addEventListener('visibilitychange', v); return () => { for (const e of taps) removeEventListener(e, unlock); document.removeEventListener('visibilitychange', v); }; }, []);
}
/** There is one rooftop, and it moves from page to page: building it takes a phone seconds. Paused while no page shows it, and taken down for good after a minute of that. */
let roof: Stage | 'flat' | null = null, closing: ReturnType<typeof setTimeout> | undefined;
const takeDown = () => { const n = roof; if (!n || n === 'flat') return; roof = null; n.dispose(); };
/** The look being tried out, all paper and stop motion: only in a tab that opened a link with ?look=scrap, until ?look=now. */
export const scrapLook = () => { try { const q = new URLSearchParams(location.search).get('look'); if (q) sessionStorage.setItem('midnight-mail-look', q); const on = (q ?? sessionStorage.getItem('midnight-mail-look')) === 'scrap'; document.documentElement.classList.toggle('scraplook', on); return on; } catch { return false; } };
type MakeStage = (c: HTMLCanvasElement, o: { name: string; color: string; letters: Letter[]; reduced?: boolean }, wanted: () => boolean) => Promise<Stage | null>;
/** Fetched as soon as the page's own code runs, not after it has drawn. */
const code = (): Promise<MakeStage> => (scrapLook() ? import('../scrap/page').then((m) => m.ScrapPage.make) : import('../three/night').then((m) => m.Night.make));
export const envelopeCode = (): Promise<MakeEnvelope> => (scrapLook() ? import('../scrap/envelope').then((m) => (...a) => new m.ScrapEnvelope(...a)) : import('../three/stationery').then((m) => (...a) => new m.Stationery(...a)));
export const bookCode = (): Promise<MakeBook> => (scrapLook() ? import('../scrap/book').then((m) => (...a) => new m.ScrapBook(...a)) : import('../three/scrapbook').then((m) => (...a) => new m.Scrapbook(...a)));
if (typeof window !== 'undefined' && !/write|privacy/.test(location.pathname)) void code().catch(() => {});
/** Mounts the rooftop in a box. Gives null until it exists, or 'flat' when this device has no WebGL; then whether it can be seen yet. `first` replaces the store's name and letters. */
export function useNight(first?: { name: string; letters: Letter[] }) {
  const ref = useRef<HTMLDivElement>(null), [night, setNight] = useState<Stage | 'flat' | null>(null), [lit, setLit] = useState(() => roof !== null);
  useLayoutEffect(() => { // before the page is painted, so the mailbox never blinks between pages
    let mine: Stage | undefined, dead = false; clearTimeout(closing); const s = useStore.getState(), o = { name: first?.name ?? s.owner, color: s.color, letters: first?.letters ?? s.letters };
    const take = (n: Stage) => { mine = n; n.onBang = (k, p, x, sh) => { if (n.active) bang(k, p, x, sh); }; n.onLand = () => sfx('land', { gain: 0.5 }); n.onPiece = () => sfx('paper', { gain: 0.22, rate: 1.2 }); setNight(n); void n.whenReady.then(() => { if (!dead) setLit(true); }); }, flat = () => { setNight('flat'); setLit(true); };
    if (roof === 'flat') flat(); else if (roof) { roof.move(ref.current!, o); take(roof); }
    else void Promise.all([code(), loadFonts()]).then(async ([make]) => { if (dead || !ref.current) return; const c = document.createElement('canvas'); ref.current.append(c);
      try { const n = await make(c, { ...o, reduced: reducedMotion() }, () => !dead); if (!n) return c.remove(); roof = n; c.addEventListener('webglcontextlost', () => { if (roof === n && !n.active) takeDown(); }); take(n); } catch (e) { console.warn('3D unavailable', e); roof = 'flat'; flat(); } }).catch(() => { if (!dead) flat(); }); // no signal: the words still work
    return () => { dead = true; if (!mine) return; mine.stop(); mine.setActive(false); mine.onFrame = mine.onLand = mine.onPiece = undefined; closing = setTimeout(takeDown, 60000); };
  }, []); // eslint-disable-line
  return [ref, night, lit] as const;
}
/** The time, kept fresh while `ms` isn't 0. */
export function useNow(ms = 250) { const [t, set] = useState(() => Date.now()); useEffect(() => { if (!ms) return; set(Date.now()); const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, [ms]); return t; }
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const inWords = (n: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? String(n);
