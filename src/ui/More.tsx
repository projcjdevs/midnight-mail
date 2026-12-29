'use client';
import { forget } from '../lib/qrpage';
import { useEffect, useMemo, useState, type CSSProperties } from 'react'; import { drawDoor } from '../lib/draw'; import { useStore } from '../lib/store'; import { call, sorry } from './api'; import { escape, useBack, useGo, useOver } from './hooks'; import { Scrap } from './Paper'; import { useEscape } from './Shred';
/** Everything an owner can change after the mailbox is up: how it looks, who may still write, what visitors see, leaving this phone, or taking it down for good. */
export function More({ onDecorate, onHidden }: { onDecorate: () => void; onHidden: () => void }) {
  const [open, setOpen] = useState(false); useBack(open ? 1 : 0, escape);
  return <><button className="strip more" aria-haspopup="dialog" onClick={() => setOpen(true)}>more</button>{open && <Sheet onClose={() => setOpen(false)} onDecorate={() => { setOpen(false); onDecorate(); }} onHidden={() => { setOpen(false); onHidden(); }} />}</>;
}
/** A little mailbox with its flag up for yes and down for no. */
const Flag = ({ on, label, say, busy, onFlip }: { on: boolean; label: string; say: string; busy: boolean; onFlip: () => void }) => <button type="button" role="switch" aria-checked={on} aria-label={label} aria-disabled={busy} onClick={() => { if (!busy) onFlip(); }}>
  <span><b>{label}</b><small>{say}</small></span><em aria-hidden><svg viewBox="0 0 46 34"><path className="post" d="M20 26h5v8h-5z" /><path className="box" d="M4 27V15a8 8 0 0 1 8-8h22a8 8 0 0 1 8 8v12z" /><path className="mouth" d="M4 27V15a8 8 0 0 1 16 0v12z" /><path className="flag" d="M30 21V4h9v6h-6v11z" /></svg>{on ? 'yes' : 'no'}</em></button>;
function Sheet({ onClose, onDecorate, onHidden }: { onClose: () => void; onDecorate: () => void; onHidden: () => void }) {
  const over = useOver<HTMLDivElement>(), go = useGo(), { accepting, showCount, hidden, color, look } = useStore(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), close = () => { if (!busy) onClose(); }; useEscape(close);
  const leave = async (path: string) => { setBusy(true); setErr(''); const r = await call('DELETE', path); setBusy(false); if (!r.ok && r.error !== 'signed_out') return setErr(sorry(r.error)); if (path === '/api/mailbox') void forget(useStore.getState().slug); /* the QR page kept on this phone goes too */ useStore.getState().set({ mine: false, fresh: false }); go('home'); };
  const change = async (p: { accepting?: boolean; showCount?: boolean }) => { setBusy(true); setErr(''); const r = await call('PATCH', '/api/mailbox', p); setBusy(false); if (r.ok) useStore.getState().set(p); else setErr(sorry(r.error)); };
  const door = useMemo(() => (look.door === 'plain' ? undefined : `url(${drawDoor(look.door, color, 150).toDataURL()})`), [look.door, color]);
  useEffect(() => { const h = document.documentElement.style, was = h.overflow; h.overflow = 'hidden'; return () => { h.overflow = was; }; }, []);
  return <div ref={over} className="asking" role="dialog" aria-modal="true" aria-label={sure ? 'Delete my mailbox' : 'My mailbox'} onClick={(e) => { if (e.target === e.currentTarget) close(); }}><Scrap key={String(sure)} seed={sure ? 67 : 61} rot={sure ? 0.5 : -0.5} tape={sure ? '#D9574A' : '#3E8E7E'}>{sure
    ? <><h2>Delete your mailbox?</h2><p>This deletes your mailbox, your sign-in, every letter in it and your time capsule. Nobody can bring them back.</p><button className="btn" disabled={busy} onClick={() => void leave('/api/mailbox')}>{busy ? 'Deleting…' : 'Yes, delete everything'}</button><button className="strip" autoFocus disabled={busy} onClick={() => setSure(false)}>keep my mailbox</button></>
    : <><h2>My mailbox</h2>
      <button className="redo" disabled={busy} autoFocus onClick={onDecorate}><i style={{ '--at': `url(/${look.place}.webp)` } as CSSProperties} aria-hidden><i style={{ backgroundColor: color, backgroundImage: door }} /></i><span><b>Change the design</b><small>Paint, place, door, name, and the things around it.</small></span></button>
      <div className="flags"><Flag on={accepting} busy={busy} label="Take new letters" say={accepting ? 'Anyone with your link can write.' : 'Your link stays up, but nobody can write.'} onFlip={() => void change({ accepting: !accepting })} />
        <Flag on={showCount} busy={busy} label="Show how many I have" say={showCount ? 'Visitors can see the number.' : 'Only you can see the number.'} onFlip={() => void change({ showCount: !showCount })} /></div>
      {hidden.length > 0 && <button className="strip" onClick={onHidden}>hidden letters ({hidden.length})</button>}
      <div className="pair"><button className="strip" disabled={busy} onClick={() => void leave('/api/session')}>sign out</button><button className="strip" disabled={busy} onClick={() => { setErr(''); setSure(true); }}>delete my mailbox</button></div><button className="strip shutit" disabled={busy} onClick={close}>close</button></>}
    {err && <p className="err" role="alert">{err}</p>}</Scrap></div>;
}
