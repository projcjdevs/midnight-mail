'use client';
import { useEffect, useRef, type ReactNode } from 'react'; import type { Stage } from '../lib/stage'; import { Scrap } from './Paper';
/** One small step of making a mailbox. */
export interface Step { id: string; /** What its tab says: one short word. */ tab: string; body: ReactNode; /** It can't be left like this. */ stuck?: boolean }
/** A low panel with a tab for each step, so the mailbox being made stays in sight above it. The red button walks through the steps, and finishes on the last one. */
export function Dress({ night, steps, at, onAt, end, busy, err, back, onBack, onEnd, any }: { night: Stage | null; steps: Step[]; at: string; onAt: (id: string) => void; /** What the red button says on the last step. */ end: string; busy: boolean; err: string; back: string; onBack: () => void; onEnd: () => void; /** The red button finishes from every step. */ any?: boolean }) {
  const form = useRef<HTMLFormElement>(null), i = Math.max(0, steps.findIndex((s) => s.id === at)), step = steps[i], last = any || i === steps.length - 1, stuck = steps.find((s) => s.stuck); useRoom(night, form);
  const go = () => { if (busy) return; if (!last) return step.stuck ? undefined : onAt(steps[i + 1].id); if (stuck) return onAt(stuck.id); (document.activeElement as HTMLElement | null)?.blur(); onEnd(); };
  return <form ref={form} className="foot make" onSubmit={(e) => { e.preventDefault(); go(); }}>
    <div className="dress"><div className="tabs" role="group" aria-label="Parts of your mailbox">{steps.map((s) => <button type="button" key={s.id} aria-pressed={s === step} onClick={() => onAt(s.id)}>{s.tab}</button>)}</div><Scrap seed={9}><div className="part" key={step.id}>{step.body}</div></Scrap></div>
    {err && <p className="err" role="alert">{err}</p>}<div className="way"><button type="button" className="strip" onClick={() => (any || !i ? onBack() : onAt(steps[i - 1].id))}>{any || !i ? back : 'back'}</button><button className="btn" disabled={busy || !!(last ? any && stuck : step.stuck)}>{last ? end : 'Next'}</button></div></form>;
}
/** While a panel covers the bottom of the screen, the mailbox moves up into what is left. On wide screens, and on a phone held sideways, the panel stands beside it instead. */
const SIDEWAYS = '(max-height:500px) and (min-width:560px)'; // the same words as in globals.css
export function useRoom(night: Stage | null, el: React.RefObject<HTMLElement | null>) {
  useEffect(() => { const e = el.current; if (!night || !e) return; const tell = () => { const r = e.getBoundingClientRect(); if (matchMedia(SIDEWAYS).matches) night.room(0, r.right); else night.room(innerWidth >= 900 ? 0 : innerHeight - r.top); }, o = new ResizeObserver(tell); o.observe(e); addEventListener('resize', tell); tell(); return () => { o.disconnect(); removeEventListener('resize', tell); night.room(0); }; }, [night, el]);
}
