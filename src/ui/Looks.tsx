'use client';
import { useMemo } from 'react'; import { drawDoor } from '../lib/draw'; import { DOORS, EXTRAS, EXTRAS_MAX, PAINTS, PLACES, type Extra, type Look } from '../lib/mailbox'; import type { Step } from './Dress';
interface Dressed { color: string; look: Look }
const Paints = ({ value, onPick }: { value: string; onPick: (c: string) => void }) => <fieldset><legend>Paint it</legend><div className="paints">{PAINTS.map(([c, name]) => <button type="button" key={c} aria-label={name} title={name} aria-pressed={value === c} onClick={() => onPick(c)}><i style={{ background: c }} /></button>)}</div></fieldset>;
function Doors({ color, value, onPick }: { color: string; value: string; onPick: (d: Look['door']) => void }) {
  const art = useMemo(() => Object.fromEntries(DOORS.map(([k]) => [k, k === 'plain' ? '' : `url(${drawDoor(k, color, 150).toDataURL()})`])), [color]);
  return <fieldset><legend>On the door</legend><div className="doors">{DOORS.map(([k, name]) => <button type="button" key={k} aria-label={name} title={name} aria-pressed={value === k} onClick={() => onPick(k)}><i style={{ backgroundColor: color, backgroundImage: art[k] }} /></button>)}</div></fieldset>;
}
/** The three steps that change how a mailbox looks: used while making one, and later to redecorate it. */
export function lookSteps({ color, look }: Dressed, edit: (p: Partial<Dressed>) => void): Step[] {
  const put = (p: Partial<Look>) => edit({ look: { ...look, ...p } }), full = look.extras.length >= EXTRAS_MAX, flip = (k: Extra) => { if (!full || look.extras.includes(k)) put({ extras: EXTRAS.map(([x]) => x).filter((x) => (x === k) !== look.extras.includes(x)) }); };
  return [{ id: 'paint', tab: 'paint', body: <><Paints value={color} onPick={(c) => edit({ color: c })} /><Doors color={color} value={look.door} onPick={(door) => put({ door })} /></> },
    { id: 'place', tab: 'place', body: <fieldset><legend>Where does it stand?</legend><div className="places">{PLACES.map(([k, name]) => <button type="button" key={k} aria-pressed={look.place === k} onClick={() => put({ place: k })}><i style={{ backgroundImage: `url(/${k}.webp)` }} />{name}</button>)}</div></fieldset> },
    { id: 'extras', tab: 'extras', body: <fieldset><legend aria-live="polite">{full ? `That’s ${EXTRAS_MAX}. Tap one to take it away` : `Pick up to ${EXTRAS_MAX} things for it`}</legend><div className="chips">{EXTRAS.map(([k, name]) => <button type="button" key={k} aria-pressed={look.extras.includes(k)} aria-disabled={(full && !look.extras.includes(k)) || undefined} onClick={() => flip(k)}>{name}</button>)}</div></fieldset> }];
}
