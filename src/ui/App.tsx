'use client';
import { useCallback, useEffect, useState } from 'react'; import { useRouter } from 'next/navigation'; import { useStore } from '../lib/store'; import type { OwnerMailbox, PublicMailbox } from '../lib/mailbox'; import { call } from './api'; import { Go, useAtmosphere, useGo, type Route } from './hooks'; import { FirstPaint, Home } from './Home'; import { Mailbox } from './Mailbox'; import { Write } from './Write'; import { Door } from './SignIn';
/** Your own mailbox: from the server every time it's opened, never from this browser's storage. */
function Mine() {
  const go = useGo(), kind = useStore((s) => s.kind), [error, setError] = useState(''), fetchIt = useCallback(async () => { setError(''); const r = await call<OwnerMailbox>('GET', '/api/mailbox'), s = useStore.getState(); if (r.ok) return s.own(r.data); if (r.error === 'signed_out' || r.error === 'no_mailbox') s.set({ mine: false }); if (r.error === 'no_mailbox') { s.set({ fresh: true }); return go('home'); } setError(r.error); }, []); // eslint-disable-line
  useEffect(() => { if (useStore.getState().kind !== 'owner') void fetchIt(); }, [fetchIt]); return kind === 'owner' ? <Mailbox /> : error ? <Door error={error} onRetry={() => void fetchIt()} /> : null;
}
export function Screens({ route, to }: { route: Route; to?: PublicMailbox }) {
  const [ready, set] = useState(false); useAtmosphere();
  useEffect(() => { void Promise.resolve(useStore.persist.rehydrate()).then(() => { const s = useStore.getState(); if (to) s.visit(to); else if (route === 'mailbox' ? s.kind === 'visitor' : s.kind !== 'sample') s.reset(); set(true); }); }, []); // eslint-disable-line
  if (!ready) return route === 'home' ? <FirstPaint /> : null; return route === 'home' ? <Home /> : route === 'mailbox' ? <Mine /> : route === 'write' ? <Write /> : <Mailbox />;
}
export function App({ route, to }: { route: Route; to?: PublicMailbox }) { const r = useRouter(); return <Go.Provider value={(x) => r.push(x === 'home' ? '/' : `/${x}`)}><Screens route={route} to={to} /></Go.Provider>; }
