'use client';
import { useEffect, useState } from 'react'; import { useStore } from '../lib/store'; import { sorry } from './api'; import { useGo, useNight } from './hooks'; import { Lights } from './Lights'; import { Scrap } from './Paper'; import { SoundButton } from './Mailbox'; import { setScene } from '../lib/sound';
/** Google refuses to sign anyone in inside the browsers built into chat apps, so say what to do instead of showing its error. */
const insideApp = () => /FBAN|FBAV|FB_IAB|Messenger|Instagram|musical_ly|BytedanceWebview|TikTok|Line\//i.test(navigator.userAgent);
const G = <svg viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
/** Google's button, drawn to their rules. A plain link, so it works before the rest of the page has loaded. */
export const GoogleLink = () => <a className="google" href="/api/session/google" rel="nofollow">{G}<span>Continue with Google</span></a>;
export function GoogleButton() {
  const [stuck, setStuck] = useState(false), [copied, setCopied] = useState(false), [err, setErr] = useState(''); useEffect(() => setStuck(insideApp()), []); if (!stuck) return <GoogleLink />;
  return <><p role="note">Google sign-in doesn’t work inside this app. Copy the link, then open it in Chrome or Safari.</p><button type="button" className="link" onClick={() => void navigator.clipboard.writeText(process.env.NEXT_PUBLIC_SITE_URL || location.origin).then(() => setCopied(true), () => setErr('Copying didn’t work. Use this app’s menu to open the page in your browser.'))}>{copied ? 'Link copied' : 'Copy the link'}</button>{err && <p role="alert">{err}</p>}</>;
}
/** /mailbox when nobody is signed in, or when it couldn't be reached. */
export function Door({ error, onRetry }: { error: string; onRetry: () => void }) {
  const go = useGo(), [ref, night, lit] = useNight(), n = night === 'flat' ? null : night, name = useStore((s) => s.draft.name), out = error === 'signed_out'; useEffect(() => setScene('roof'), []);
  useEffect(() => { if (!n) return; n.setLetters([]); n.setName(name); n.ambient(0.28); }, [n, name]);
  return <main className="night"><div ref={ref} className={`scene ${lit ? 'lit' : ''}`} aria-hidden />{!lit && <Lights stage={2} />}<Scrap className="top" seed={16} rot={-1.2} tape="#E3A92B">{out ? <><h1>Your mailbox</h1><p>Sign in with the Google account you put it up with.</p><GoogleButton /></> : <><h1>We couldn’t get to your mailbox</h1><p>{sorry(error)} Your letters are safe.</p></>}</Scrap><SoundButton />
    <footer className="foot">{!out && <button className="btn" onClick={onRetry}>Try again</button>}<button className="strip" onClick={() => go('home')}>{out ? 'I don’t have one yet' : 'go to the front page'}</button></footer></main>;
}
