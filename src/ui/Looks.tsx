'use client';
import { PAINTS } from '../lib/mailbox';
/** The choices themselves: used while making a mailbox, and later to redecorate it. */
export const Paints = ({ value, onPick }: { value: string; onPick: (c: string) => void }) => <fieldset><legend>Paint it</legend><div className="paints">{PAINTS.map(([c, name]) => <button type="button" key={c} style={{ background: c }} aria-label={name} title={name} aria-pressed={value === c} onClick={() => onPick(c)} />)}</div></fieldset>;
