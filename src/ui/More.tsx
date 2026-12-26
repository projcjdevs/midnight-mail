'use client';
import { useState } from 'react'; import { useStore } from '../lib/store'; import { call, sorry } from './api'; import { useGo } from './hooks';
/** The owner's small print: who may still write, what visitors see, leave this phone, or take the mailbox down for good. */
export function More({ onHidden }: { onHidden: () => void }) {
  const go = useGo(), { accepting, showCount, hidden } = useStore(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), leave = async (path: string) => { setBusy(true); setErr(''); const r = await call('DELETE', path); setBusy(false); if (!r.ok && r.error !== 'signed_out') return setErr(sorry(r.error)); useStore.getState().set({ mine: false, fresh: false }); go('home'); };
  const change = async (p: { accepting?: boolean; showCount?: boolean }) => { setBusy(true); setErr(''); const r = await call('PATCH', '/api/mailbox', p); setBusy(false); if (r.ok) useStore.getState().set(p); else setErr(sorry(r.error)); };
  return <details className="preview"><summary>more</summary><div>{sure ? <><p>This deletes your mailbox, your sign-in and every letter in it. Nobody can bring them back.</p><button disabled={busy} onClick={() => void leave('/api/mailbox')}>Yes, delete everything</button><button disabled={busy} onClick={() => setSure(false)}>Keep my mailbox</button></> : <>
    <button disabled={busy} onClick={() => void change({ accepting: !accepting })}>{accepting ? 'Stop taking letters' : 'Take letters again'}<small>{accepting ? 'Your link stays up, but nobody can write.' : 'Right now nobody can write to you.'}</small></button>
    <button disabled={busy} onClick={() => void change({ showCount: !showCount })}>{showCount ? 'Hide how many letters I have' : 'Show how many letters I have'}<small>{showCount ? 'Visitors can see the number now.' : 'Only you can see the number now.'}</small></button>
    {hidden.length > 0 && <button onClick={(e) => { e.currentTarget.closest('details')!.open = false; onHidden(); }}>Hidden letters ({hidden.length})<small>Look at them, put them back, or shred them.</small></button>}
    <button disabled={busy} onClick={() => void leave('/api/session')}>Sign out on this phone</button><button disabled={busy} onClick={() => setSure(true)}>Delete my mailbox</button></>}{err && <p role="alert">{err}</p>}</div></details>;
}
