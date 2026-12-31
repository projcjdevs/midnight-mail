'use client';
import { useEffect, useRef, useState } from 'react'; import type { Letter } from '../lib/types'; import type { Surprise } from '../lib/stage'; import { drawFront, loadFonts } from '../lib/draw'; import { paintBit } from '../lib/bits'; import { mystery, OURS_STYLE } from '../lib/ours'; import { bang, sfx } from '../lib/sound'; import { reducedMotion, surpriseCode, useOver } from './hooks'; import { penStyle, Scrap } from './Paper'; import { LetterPaper } from './Reader'; import { Question } from './Squiggle';
/** How many people had a mailbox by New Year's Eve, rounded down. `npm run status` says how many there are. */
const PEOPLE = 1000;
const words = (name: string): Letter => ({ ...mystery(name), from: '@projcjdevs', greeting: `Hi ${name},`, signoff: 'Always rooting for you,', message: `You’re one of the ${PEOPLE.toLocaleString('en-US')}+ people who joined us this New Year’s Eve. Thank you so, so much for being here.

Maybe your mailbox got 30 letters. Maybe this is the only one. Either way, you matter, and we’re so grateful for you.

Every New Year, people say it’s a fresh start, and then we pressure ourselves to start it great. You don’t have to. You don’t have to chase anything. Starting the year happy and healthy is enough. You are enough.

If you’re with your family right now, we’re so happy for you. If you’re not, we’re here.

Always smile, always be happy, and don’t be too hard on yourself.

Happy New Year, ${name}. May 2027 be kinder to you <3` });
const cat = () => paintBit({ k: 'sticker', art: 'cat', color: '#E08A3C' } as Parameters<typeof paintBit>[0], new Map(), false, 2)!.c;
/** The same envelope once it says who it's from, with the cat on it. */
function named(to: string) { const c = drawFront(OURS_STYLE, to, '@projcjdevs', true), g = c.getContext('2d')!; g.save(); g.translate(170, 520); g.rotate(-0.12); g.drawImage(cat(), -130, -139, 260, 277); g.restore(); return c; }
type Phase = 'dark' | 'going' | 'air' | 'turning' | 'named' | 'opening' | 'read';
/** The last letter in the mailbox. Press it and it goes off, then it asks who you think wrote it. */
export function Ours({ to, only, again, back, onRead, onClose }: { to: string; /** nobody else wrote */ only: boolean; /** it was opened before: straight to the words */ again: boolean; back: string; onRead: () => void; onClose: () => void }) {
  const over = useOver<HTMLDivElement>(), cv = useRef<HTMLCanvasElement>(null), paper = useRef<HTMLDivElement>(null), st = useRef<Surprise | null>(null), l = useRef(words(to)).current, [phase, show] = useState<Phase>(again ? 'read' : 'dark'), live = useRef(phase), [flat, setFlat] = useState(''), [pet, setPet] = useState(''), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const setPhase = (p: Phase) => { live.current = p; show(p); }; // known at once: without animations the next step comes before the page is drawn again
  const read = () => { if (live.current === 'read') return; clearTimeout(wait.current); setPhase('read'); onRead(); }, open = () => { if (live.current !== 'named') return; clearTimeout(wait.current); const b = paper.current!; if (!st.current) return read(); setPhase('opening'); wait.current = setTimeout(read, 7000); /* however slow the phone, the letter opens */ st.current.open(l, { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }, read); };
  const ask = () => { if (live.current !== 'air') return; setPhase('turning'); const said = () => { if (live.current !== 'turning') return; setPhase('named'); wait.current = setTimeout(open, reducedMotion() ? 2600 : 1900); }, front = named(to); if (st.current) st.current.name(front, said); else { setFlat(front.toDataURL('image/webp', 0.9)); said(); } };
  useEffect(() => {
    let dead = false; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); void loadFonts().then(() => { if (!dead) setPet(cat().toDataURL('image/png')); }); const c = cv.current, lost = () => { st.current?.dispose(); st.current = null; if (live.current !== 'read') { setPhase('named'); setTimeout(read, 60); } }; c?.addEventListener('webglcontextlost', lost);
    if (!again) void Promise.all([surpriseCode(), loadFonts()]).then(async ([make]) => { if (dead || !c) return; try { const s = (st.current = make(c, OURS_STYLE, mystery(to), { reduced: reducedMotion() })); s.onBang = bang; s.onSound = (n) => sfx(n, { gain: 0.6 }); await new Promise((ok) => setTimeout(ok, reducedMotion() ? 0 : 900)); if (dead) return; s.onPop = () => setPhase('going'); s.burst(() => { if (!dead) setPhase('air'); }); } catch (e) { console.warn('3D unavailable', e); st.current = null; setFlat(drawFront(OURS_STYLE, to, '???', true).toDataURL('image/webp', 0.9)); setPhase('air'); } }).catch(() => { if (!dead) setPhase('air'); });
    return () => { dead = true; clearTimeout(wait.current); removeEventListener('keydown', k); c?.removeEventListener('webglcontextlost', lost); st.current?.dispose(); st.current = null; };
  }, []); // eslint-disable-line
  useEffect(() => { if (phase !== 'read') return; paper.current?.focus({ preventScroll: true }); const t = setTimeout(() => { st.current?.dispose(); st.current = null; }, 400); return () => clearTimeout(t); }, [phase]);
  const known = phase === 'named' || phase === 'opening';
  return <div ref={over} className={`reader ours ${phase === 'read' ? 'read' : phase === 'dark' ? 'dark' : ''}`} role="dialog" aria-modal="true" aria-label={known || phase === 'read' ? 'Letter from @projcjdevs' : 'One more letter'}>
    <button className="stage" onClick={() => (phase === 'air' ? ask() : phase === 'named' ? open() : phase === 'opening' && st.current?.hurry())} aria-label={phase === 'air' ? 'See who it’s from' : 'Open the envelope'} disabled={phase === 'read'} autoFocus><canvas ref={cv} />{flat && <img src={flat} alt="" />}</button>{phase === 'dark' && <Question />}
    {phase === 'air' && <Scrap className="top rise" seed={14} rot={-1.3} tape="#E3A92B"><h1>{only ? 'You’ve got a letter' : 'You’ve got one more letter'}</h1><p>Who do you think it’s from?</p></Scrap>}{phase === 'air' && <div className="hint" role="status"><p>Tap it to find out</p></div>}
    {phase === 'named' && <Scrap className="top rise" seed={8} rot={1.1} tape="#D9574A"><h1>It’s from us!</h1><p>@projcjdevs, the one who made Midnight Mail. And the cat.</p></Scrap>}
    <div className="paper ns" ref={paper} tabIndex={-1} style={penStyle(l)} aria-hidden={phase !== 'read'} inert={phase !== 'read'}><LetterPaper l={l}><div className="after">{pet && <img className="pet" src={pet} alt="An orange cat" />}<p>Happy New Year from us and the cat.</p><button className="btn" onClick={onClose}>{back}</button></div></LetterPaper></div>
    <div className="bar">{phase !== 'opening' && <button className="strip" onClick={onClose}>put it down</button>}</div></div>;
}
