'use client';
import { useMemo, type CSSProperties, type ReactNode } from 'react'; import { rng } from '../lib/draw'; import { HANDS, type Letter } from '../lib/types';
/** A scrap of torn paper, optionally taped down. */
export function Scrap({ children, seed = 1, tape, className = '', rot = 0, style }: { children: ReactNode; seed?: number; tape?: string; className?: string; rot?: number; style?: CSSProperties }) {
  const clip = useMemo(() => { const r = rng(seed * 31 + 7), n = 26, p: string[] = []; for (let i = 0; i <= n; i++) p.push(`${((i / n) * 100).toFixed(1)}% ${(r() * 5).toFixed(1)}px`); for (let i = 1; i < 12; i++) p.push(`calc(100% - ${(r() * 2).toFixed(1)}px) ${((i / 12) * 100).toFixed(1)}%`); for (let i = n; i >= 0; i--) p.push(`${((i / n) * 100).toFixed(1)}% calc(100% - ${(r() * 6).toFixed(1)}px)`); return `polygon(${p.join(',')})`; }, [seed]);
  return <div className={`scrap ${className}`} style={{ rotate: `${rot}deg`, ...style }}><div className="scrap-in" style={{ clipPath: clip }}>{children}</div>{tape && <i className="washi" style={{ '--w': tape } as CSSProperties} aria-hidden />}</div>;
}
export const penStyle = (l: Pick<Letter, 'hand' | 'ink'>) => ({ '--hand': `${HANDS[l.hand].family},cursive`, '--hs': `${HANDS[l.hand].size}px`, '--pen': l.ink }) as CSSProperties;
const SMILE = 'M60 40c-4 8-3 14 0 16M96 36c-4 8-3 14 0 17M34 78c14 34 66 34 84-6M20 60C22 6 128 2 136 56c6 60-112 84-116 6M196 44c-14-22-44 0-2 40 44-44 8-60 2-40M232 66l40-14M246 40l14 42M236 46l34 30';
export const Doodle = ({ d }: { d?: string }) => (d ? <svg className="doodle" viewBox="0 0 300 150" aria-hidden><path d={d === 'sample:smile' ? SMILE : d} /></svg> : null);
