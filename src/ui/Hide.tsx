'use client';
import { useEffect, useState } from 'react'; import type { Letter } from '../lib/types'; import { useStore } from '../lib/store'; import { call, sorry } from './api'; import { Scrap } from './Paper';
/** Takes a letter out of the mailbox for good, and tells us about it if the owner wants. */
export function Hide({ letter: l, onGone, onClose }: { letter: Letter; onGone: () => void; onClose: () => void }) {
  const [report, setReport] = useState(false), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  // The letter underneath also listens for Escape: this one goes first.
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); onClose(); }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [onClose]);
  const hide = async () => { setBusy(true); setErr(''); const r = await call('POST', `/api/letters/${l.id}/hide`, report ? { report: note } : {}); setBusy(false); if (!r.ok && r.error !== 'missing') return setErr(r.error === 'signed_out' ? 'You’re signed out. Sign in again first.' : r.error === 'slow_down' ? 'That’s a lot of reports at once. Hide it without one, or try again in an hour.' : sorry(r.error)); useStore.getState().drop(l.id); onGone(); };
  return <div className="asking" role="dialog" aria-modal="true" aria-label="Hide this letter"><Scrap seed={41} rot={-0.8} tape="#D9574A"><h2>Hide this letter?</h2><p>It leaves your mailbox for good. Whoever wrote it won’t be told.</p>
    <label className="check"><input type="checkbox" checked={report} onChange={(e) => setReport(e.target.checked)} />Report it too</label>{report && <><label className="lead" htmlFor="why">What’s wrong with it? The person who runs Midnight Mail will read this.</label><textarea id="why" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></>}{err && <p className="err" role="alert">{err}</p>}
    <button className="btn" disabled={busy} onClick={() => void hide()}>{busy ? 'Hiding it…' : report ? 'Hide and report it' : 'Hide it'}</button><button className="strip" autoFocus onClick={onClose}>keep it</button></Scrap></div>;
}
