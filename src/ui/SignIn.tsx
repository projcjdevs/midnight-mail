'use client';
import { useEffect, useRef, useState } from 'react'; import { useStore } from '../lib/store'; import { call, sorry } from './api'; import { useGo, useNight } from './hooks'; import { Scrap } from './Paper'; import { SoundButton } from './Mailbox'; import { setScene } from '../lib/sound';
interface Gsi { initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; nonce: string; ux_mode: 'popup' }) => void; renderButton: (el: HTMLElement, o: Record<string, string | number>) => void }
const gsi = () => (window as unknown as { google?: { accounts: { id: Gsi } } }).google?.accounts.id;
let loading: Promise<void> | undefined;
const load = () => (loading ??= new Promise<void>((ok, no) => { if (gsi()) return ok(); const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(); s.onerror = () => { loading = undefined; s.remove(); no(new Error('blocked')); }; document.head.append(s); }));
/** Google gets the hash, our server gets the original: a stolen token is useless without it. */
async function makeNonce() { const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))), h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)); return [raw, [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')]; }
/** Google's own button, as their rules ask, on our paper. */
export function GoogleButton({ onDone }: { onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null), done = useRef(onDone), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [round, setRound] = useState(0); done.current = onDone;
  useEffect(() => {
    const id = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID; if (!id) return setErr('Sign-in isn’t switched on yet. Try again soon.'); let on = true;
    void (async () => { try { await load(); const [raw, hashed] = await makeNonce(), g = gsi(); if (!on || !g || !box.current) return;
      g.initialize({ client_id: id, nonce: hashed, ux_mode: 'popup', callback: async ({ credential }) => { if (!on) return; setBusy(true); setErr(''); const r = await call('POST', '/api/session', { credential, nonce: raw }); if (!on) return; setBusy(false); if (r.ok) done.current(); else { setErr(sorry(r.error)); setRound((n) => n + 1); } } });
      box.current.replaceChildren(); g.renderButton(box.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: Math.min(320, box.current.clientWidth || 280) }); } catch { if (on) setErr('Google’s button didn’t load. Check your signal, then try again.'); } })();
    return () => { on = false; };
  }, [round]);
  return <><div ref={box} className="google" aria-busy={busy} />{busy && <p role="status">Signing you in…</p>}{err && <p role="alert">{err}</p>}{err && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <button type="button" className="link" onClick={() => { setErr(''); setRound((n) => n + 1); }}>try again</button>}</>;
}
/** /mailbox when nobody is signed in, or when it couldn't be reached. */
export function Door({ error, onRetry }: { error: string; onRetry: () => void }) {
  const go = useGo(), [ref, night] = useNight(), n = night === 'flat' ? null : night, name = useStore((s) => s.draft.name), out = error === 'signed_out'; useEffect(() => setScene('roof'), []);
  useEffect(() => { if (!n) return; n.setLetters([]); n.setName(name); n.ambient(0.28); }, [n, name]);
  return <main className="night"><canvas ref={ref} className="scene" aria-hidden /><Scrap className="top" seed={16} rot={-1.2} tape="#E3A92B">{out ? <><h1>Your mailbox</h1><p>Sign in with the Google account you put it up with.</p><GoogleButton onDone={onRetry} /></> : <><h1>We couldn’t get to your mailbox</h1><p>{sorry(error)} Your letters are safe.</p></>}</Scrap><SoundButton />
    <footer className="foot">{!out && <button className="btn" onClick={onRetry}>Try again</button>}<button className="strip" onClick={() => go('home')}>{out ? 'I don’t have one yet' : 'go to the front page'}</button></footer></main>;
}
