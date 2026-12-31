'use client';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { grainTile, loadFonts } from '../lib/draw'; import type { MakeBook, MakeEnvelope, MakeSurprise, Stage } from '../lib/stage'; import { useStore } from '../lib/store'; import { bang, pauseAll, setSound, sfx, unlock } from '../lib/sound'; import type { Letter } from '../lib/types'; import type { Look } from '../lib/mailbox';
export type Route = 'home' | 'mailbox' | 'write' | 'peek' | 'to' | 'capsule';
export const Go = createContext<(r: Route) => void>(() => {}); export const useGo = () => useContext(Go);
export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Paper grain for CSS, sound from the first tap, silence when the tab is hidden. Used once, at the top. */
export function useAtmosphere() {
  const sound = useStore((s) => s.sound); useEffect(() => setSound(sound), [sound]);
  useEffect(() => { document.documentElement.style.setProperty('--grain', `url(${grainTile().toDataURL('image/webp', 0.8)})`); void loadFonts(); const taps = ['pointerup', 'touchend', 'click', 'keydown']; for (const e of taps) addEventListener(e, unlock, { passive: true }); const v = () => pauseAll(document.hidden); document.addEventListener('visibilitychange', v); return () => { for (const e of taps) removeEventListener(e, unlock); document.removeEventListener('visibilitychange', v); }; }, []);
}
/** There is one rooftop, and it moves from page to page: building it takes a phone seconds. Paused while no page shows it, and taken down for good after a minute of that. */
let roof: Stage | 'flat' | null = null, shown = false, closing: ReturnType<typeof setTimeout> | undefined;
const takeDown = () => { const n = roof; if (!n || n === 'flat') return; roof = null; n.dispose(); };
type MakeStage = (c: HTMLCanvasElement, o: { name: string; color: string; look: Look; letters: Letter[]; reduced?: boolean }, wanted: () => boolean) => Promise<Stage | null>;
/** Fetched as soon as the page's own code runs, not after it has drawn. */
const code = (): Promise<MakeStage> => import('../three/night').then((m) => m.Night.make);
export const envelopeCode = (): Promise<MakeEnvelope> => import('../three/stationery').then((m) => (...a) => new m.Stationery(...a));
export const surpriseCode = (): Promise<MakeSurprise> => import('../three/surprise').then((m) => (...a) => new m.SurpriseMail(...a));
export const bookCode = (): Promise<MakeBook> => import('../three/scrapbook').then((m) => (...a) => new m.Scrapbook(...a));
if (typeof window !== 'undefined' && !/write|privacy/.test(location.pathname)) void code().catch(() => {});
/** Mounts the rooftop in a box. Gives null until it exists, or 'flat' when this device has no WebGL; then whether it can be seen yet. `first` replaces the store's name and letters. */
export function useNight(first?: { name: string; look?: Look; letters: Letter[] }) {
  const ref = useRef<HTMLDivElement>(null), [night, setNight] = useState<Stage | 'flat' | null>(null), [lit, setLit] = useState(() => roof !== null);
  useLayoutEffect(() => { // before the page is painted, so the mailbox never blinks between pages
    let mine: Stage | undefined, dead = false; clearTimeout(closing); const s = useStore.getState(), o = { name: first?.name ?? s.owner, color: s.color, look: first?.look ?? s.look, letters: first?.letters ?? s.letters };
    const take = (n: Stage) => { mine = n; shown = true; n.onBang = (k, p, x, sh) => { if (n.active) bang(k, p, x, sh); }; n.onLand = () => sfx('land', { gain: 0.5 }); n.onPiece = () => sfx('paper', { gain: 0.22, rate: 1.2 }); setNight(n); void n.whenReady.then(() => { if (!dead) setLit(true); }); }, flat = () => { setNight('flat'); setLit(true); };
    if (roof === 'flat') flat(); else if (roof) { roof.move(ref.current!, o); take(roof); }
    else void Promise.all([code(), loadFonts()]).then(async ([make]) => { if (dead || !ref.current) return; const c = document.createElement('canvas'); ref.current.append(c);
      try { const n = await make(c, { ...o, reduced: reducedMotion() }, () => !dead); if (!n) return c.remove(); roof = n; c.addEventListener('webglcontextlost', () => { if (roof === n && !shown) takeDown(); /* on a page, it comes back by itself */ }); take(n); } catch (e) { console.warn('3D unavailable', e); roof = 'flat'; flat(); } }).catch(() => { if (!dead) flat(); }); // no signal: the words still work
    return () => { dead = true; if (!mine) return; shown = false; mine.stop(); mine.setActive(false); mine.onFrame = mine.onLand = mine.onPiece = undefined; closing = setTimeout(takeDown, 60000); };
  }, []); // eslint-disable-line
  return [ref, night, lit] as const;
}
/** How many things lie on top of each page part, and how to take the top one away. The phone's Back button does that instead of leaving the page. Each one is an entry in the browser's history, all with the same address. */
const piles: { n: number; close: () => void }[] = []; let moving = false, soon: ReturnType<typeof setTimeout> | undefined;
const deep = () => Number(history.state?.layer) || 0, open = () => piles.reduce((n, p) => n + p.n, 0);
const settle = (ms = 0) => { clearTimeout(soon); soon = setTimeout(() => { if (moving) return; const d = open() - deep(); for (let i = 0; i < d; i++) history.pushState({ ...history.state, layer: deep() + 1 }, ''); if (d < 0) { moving = true; history.go(d); setTimeout(() => { moving = false; }, 600); } }, ms); };
if (typeof window !== 'undefined') addEventListener('popstate', () => { if (moving) { moving = false; return settle(); } if (open() > deep()) piles.findLast((p) => p.n)?.close(); settle(150); });
export function useBack(n: number, close: () => void) {
  const f = useRef(close), me = useRef({ n: 0, close: () => f.current() }).current; f.current = close;
  useEffect(() => { me.n = n; settle(); }, [n, me]); useEffect(() => { piles.push(me); return () => { piles.splice(piles.indexOf(me), 1); settle(); }; }, [me]);
}
/** Every dialog closes on Escape, so Back can use that. */
export const escape = () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); };
/** For a dialog: nothing beneath it can be reached with Tab or a screen reader, and afterwards you are back on the button that opened it. */
export function useOver<T extends HTMLElement>() {
  const el = useRef<T>(null), from = useRef<Element | null>(undefined); if (from.current === undefined) from.current = document.activeElement;
  useLayoutEffect(() => { const e = el.current, under = [...(e?.parentElement?.children ?? [])].filter((x): x is HTMLElement => x !== e && x instanceof HTMLElement && !x.inert); for (const x of under) x.inert = true; return () => { for (const x of under) x.inert = false; const b = from.current; if (b instanceof HTMLElement && b.isConnected && (document.activeElement === document.body || e?.contains(document.activeElement))) b.focus({ preventScroll: true }); }; }, []); return el;
}
/** The time, kept fresh while `ms` isn't 0. */
export function useNow(ms = 250) { const [t, set] = useState(() => Date.now()); useEffect(() => { if (!ms) return; set(Date.now()); const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, [ms]); return t; }
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const inWords = (n: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] ?? String(n);
