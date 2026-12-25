'use client';
import { useEffect, useState } from 'react';
const N = 7, HUES = ['#FFB45E', '#5FD9A0', '#FFC46B', '#7FA8FF', '#FFB45E', '#FF6B55', '#FFC46B'];
/** How many bulbs are on. Kept between screens, so the string never goes dark halfway. */
let on = 1;
/** What you see while the rooftop loads: its own string of lights, coming on one by one. `stage` is how far we really are, and the bulbs never run ahead of it. */
export function Lights({ stage, say = 'Turning on the lights' }: { stage: 0 | 1 | 2; say?: string }) {
  const [lit, setLit] = useState(1), most = [2, 4, 6][stage];
  useEffect(() => { setLit(on); const t = setInterval(() => { if (on < most) setLit(++on); }, 260); return () => clearInterval(t); }, [most]);
  useEffect(() => () => { if (stage === 2) on = 1; }, [stage]);
  return <div className="lights" role="status"><svg viewBox="0 0 280 74" aria-hidden><path d="M4 12C60 52 220 52 276 12" />{HUES.map((c, i) => { const t = (i + 0.5) / N, x = 4 + 272 * t, y = 12 + 120 * t * (1 - t); return <g key={i} className={i < lit ? 'on' : ''} style={{ color: c }}><circle className="halo" cx={x} cy={y + 13} r="17" /><path className="cap" d={`M${x - 3} ${y}h6v6h-6z`} /><circle className="bulb" cx={x} cy={y + 12} r="7" /></g>; })}</svg><p>{say}</p></div>;
}
