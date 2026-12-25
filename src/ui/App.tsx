'use client';
import { useCallback, useEffect, useState } from 'react'; import { useRouter } from 'next/navigation'; import { useStore } from '../lib/store'; import { ownerLetters, type OwnerMailbox, type PublicMailbox } from '../lib/mailbox'; import { call } from './api'; import { Go, useAtmosphere, useGo, type Route } from './hooks'; import { FirstPaint, Home } from './Home'; import { Mailbox } from './Mailbox'; import { Write } from './Write'; import { Door } from './SignIn';
/** Your own mailbox: from the server every time it's opened, never from this browser's storage. */
function Mine() {
  const go = useGo(), kind = useStore((s) => s.kind), [error, setError] = useState(''), fetchIt = useCallback(async () => { setError(''); const r = await call<OwnerMailbox>('GET', '/api/mailbox'), s = useStore.getState(); if (r.ok) return s.own(r.data); if (r.error === 'signed_out' || r.error === 'no_mailbox') s.set({ mine: false }); if (r.error === 'no_mailbox') { s.set({ fresh: true }); return go('home'); } setError(r.error); }, []); // eslint-disable-line
  useEffect(() => { if (useStore.getState().kind !== 'owner') void fetchIt(); }, [fetchIt]);
  // Back to this page after a while: see if anything arrived. Only the pile changes, never what's on screen.
  useEffect(() => { let last = Date.now(); const h = async () => { const s = useStore.getState(); if (document.hidden || s.kind !== 'owner' || s.show !== 'waiting' || Date.now() - last < 15000) return; last = Date.now(); const r = await call<OwnerMailbox>('GET', '/api/mailbox'), now = useStore.getState(); if (r.ok && now.kind === 'owner' && now.show === 'waiting' && r.data.slug === now.slug && r.data.letters.length !== now.letters.length) now.set({ letters: ownerLetters(r.data) }); }; document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h); }, []); return kind === 'owner' ? <Mailbox /> : error ? <Door error={error} onRetry={() => void fetchIt()} /> : null;
}
export function Screens({ route, to, me }: { route: Route; to?: PublicMailbox; me?: boolean }) {
  const [ready, set] = useState(false); useAtmosphere();
  useEffect(() => { void Promise.resolve(useStore.persist.rehydrate()).then(() => { const s = useStore.getState(); if (to) { s.visit(to); s.set({ selfDraft: !!me }); } else if (route === 'mailbox' ? s.kind === 'visitor' : s.kind !== 'sample') s.reset(); set(true); }); }, []); // eslint-disable-line
  if (!ready) return route === 'home' ? <FirstPaint /> : null; return route === 'home' ? <Home /> : route === 'mailbox' ? <Mine /> : route === 'write' ? <Write /> : <Mailbox />;
}
/** Writing from a real mailbox stays with that mailbox; from the example it's only practice. */
const path = (x: Route) => { const { kind, slug } = useStore.getState(), box = kind !== 'sample' && slug ? `/to/${slug}` : ''; return x === 'home' ? '/' : box && x === 'to' ? box : box && x === 'write' ? `${box}/write${kind === 'owner' ? '?me' : ''}` : `/${x}`; };
export function App({ route, to, me }: { route: Route; to?: PublicMailbox; me?: boolean }) { const r = useRouter(); return <Go.Provider value={(x) => r.push(path(x))}><Screens route={route} to={to} me={me} /></Go.Provider>; }
