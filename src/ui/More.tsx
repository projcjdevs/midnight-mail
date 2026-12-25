'use client';
import { useState } from 'react'; import { useStore } from '../lib/store'; import { call, sorry } from './api'; import { useGo } from './hooks';
/** The owner's small print: leave this phone, or take the mailbox down for good. */
export function More() {
  const go = useGo(), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), leave = async (path: string) => { setBusy(true); setErr(''); const r = await call('DELETE', path); setBusy(false); if (!r.ok && r.error !== 'signed_out') return setErr(sorry(r.error)); useStore.getState().set({ mine: false, fresh: false }); go('home'); };
  return <details className="preview"><summary>more</summary><div>{sure ? <><p>This deletes your mailbox, your sign-in and every letter in it. Nobody can bring them back.</p><button disabled={busy} onClick={() => void leave('/api/mailbox')}>Yes, delete everything</button><button disabled={busy} onClick={() => setSure(false)}>Keep my mailbox</button></> : <><button disabled={busy} onClick={() => void leave('/api/session')}>Sign out on this phone</button><button disabled={busy} onClick={() => setSure(true)}>Delete my mailbox</button></>}{err && <p role="alert">{err}</p>}</div></details>;
}
