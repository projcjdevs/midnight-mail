'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'; import Link from 'next/link'; import { LETTERS_READY, useStore, type Draft } from '../lib/store'; import { NAME_MAX, PAINTS, type OwnerMailbox } from '../lib/mailbox'; import { SAMPLE_LETTERS } from '../lib/letters'; import { drawFront, loadFonts } from '../lib/draw'; import { setScene } from '../lib/sound'; import { reducedMotion, useGo, useNight } from './hooks'; import { Scrap } from './Paper'; import { SoundButton } from './Mailbox'; import { GoogleButton, GoogleLink } from './SignIn'; import { call, city, sorry, timezone } from './api';
const PREVIEW = !!process.env.NEXT_PUBLIC_PREVIEW;
const TROUBLE: Record<string, string> = { failed: 'That sign-in didn’t go through. Try once more.', busy: 'A lot of people are here right now. Try again in a minute.', off: 'Sign-in isn’t switched on yet. Try again soon.', cookies: 'Your browser didn’t keep you signed in. Allow cookies for this site, or open it outside a private window, then try again.' };
const Hello = () => <Scrap className="top" seed={4} rot={-1.6} tape="#D9574A"><h1>Midnight Mail</h1><p>Get letters from the people who made your 2026. They stay locked until midnight on New Year, then each one goes off as a firework.</p></Scrap>;
const Way = ({ children }: { children: ReactNode }) => <Scrap className="enter" seed={10} rot={-0.6} tape="#E3A92B"><h2>Your own mailbox</h2><p>Sign in to put one up, or to open the one you have.</p>{children}</Scrap>;
/** What the server sends before any script runs: readable, and you can already sign in, on the slowest phone. */
export const FirstPaint = () => <main className="night"><div className="hero"><Hello /><div className="foot"><Way><GoogleLink /></Way></div></div></main>;
/** Post on the roof that belongs to nobody: designs only, addressed to you. */
const PILE = SAMPLE_LETTERS.map((l) => ({ ...l, to: 'you', from: '' }));
/** Three shut envelopes, painted by the same code as the real ones. */
function Envelopes() {
  const [img, set] = useState<string[]>([]);
  useEffect(() => { let on = true; void loadFonts().then(() => { if (!on) return; set(PILE.slice(0, 3).map((l) => { const c = drawFront(l.style, l.to, '', false, l.hand, l.ink), o = document.createElement('canvas'); o.width = 360; o.height = Math.round((360 * c.height) / c.width); const g = o.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL('image/webp', 0.88); })); }); return () => { on = false; }; }, []);
  return <div className="fan" aria-hidden>{img.map((u, i) => <img key={i} src={u} alt="" style={{ '--i': i - 1 } as CSSProperties} />)}</div>;
}
/** What the site is, in the order it happens. Looking up at the sky starts at the midnight note. */
function How({ onMidnight, onStart, start }: { onMidnight: (above: boolean) => void; onStart: () => void; start: string }) {
  const at = useRef<HTMLLIElement>(null), tell = useRef(onMidnight); tell.current = onMidnight;
  useEffect(() => { const el = at.current; if (!el) return; const o = new IntersectionObserver(([e]) => tell.current(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -35% 0px' }); o.observe(el); return () => o.disconnect(); }, []);
  return <section className="how" id="how" aria-labelledby="how-title"><h2 id="how-title">How it works</h2>
    <ol><li><Scrap seed={31} rot={-1.1} tape="#3E8E7E"><h3>Put up a mailbox</h3><p>Sign in, pick a colour, and your name goes on the door.</p><div className="dabs" aria-hidden>{PAINTS.map(([c]) => <i key={c} style={{ background: c }} />)}</div></Scrap></li>
      <li><Scrap seed={32} rot={1.2} tape="#E3A92B"><h3>Share your link</h3><p>Send it to friends, family, classmates or workmates. They can write to you without an account.</p></Scrap></li>
      <li><Scrap seed={33} rot={-0.8} tape="#5B7FC4"><h3>Watch the letters arrive</h3><Envelopes /><p>You’ll see each envelope and who it’s from. The letter inside stays locked, even if you change the clock on your phone.</p></Scrap></li>
      <li ref={at}><Scrap seed={34} rot={1} tape="#D9574A"><h3>Open them at midnight</h3><p>On New Year, every letter goes off as its own firework. Then they come back down in a bundle, and you read them one by one.</p></Scrap></li></ol>
    <Scrap seed={35} rot={-0.4} tape="#E3A92B" className="asks"><h2>Good to know</h2><dl>
      <dt>What’s in a letter?</dt><dd>A short message, and if they like, a photo, a voice note and a small scrapbook of your year together.</dd>
      <dt>Who can see who wrote to me?</dt><dd>Only you. Visitors see a few envelopes with no names on them.</dd>
      <dt>Why sign in with Google?</dt><dd>So only you can open your mailbox, on any phone. We get your name and email address, never your password or your messages.</dd>
      <dt>Is it free?</dt><dd>Yes, and there are no ads.</dd>
      <dt>Can I take it down?</dt><dd>Any time. Deleting your mailbox deletes every letter in it.</dd></dl></Scrap>
    <button className="btn" onClick={onStart}>{start}</button><Link className="strip" href="/privacy">what we keep, and privacy</Link></section>;
}
/** The front door: what this is, one way in, and then making a mailbox on the mailbox itself. */
export function Home() {
  const go = useGo(), s = useStore(), [ref, night] = useNight({ name: '', letters: PILE }), [step, setStep] = useState<'hello' | 'make' | 'sign'>(() => (s.fresh ? 'make' : 'hello')), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [up, setUp] = useState(false), page = useRef<HTMLDivElement>(null), d = s.draft, edit = (p: Partial<Draft>) => s.set({ draft: { ...d, ...p } }), making = step !== 'hello', n = night === 'flat' ? null : night;
  useEffect(() => setScene('roof'), []); useEffect(() => { if (!n) return; n.view(making ? 'setup' : up ? 'sky' : 'mailbox', 1.4); n.ambient(making ? 0 : up ? 1 : 0.55); }, [n, making, up]); useEffect(() => { n?.setName(making ? d.name : ''); }, [n, d.name, making]); useEffect(() => { n?.setColor(d.color); }, [n, d.color]);
  // Back from Google: either there's something to say, or this is someone new, who makes a mailbox now.
  useEffect(() => { const q = new URLSearchParams(location.search), said = q.get('sign-in'); if (said) setErr(Object.hasOwn(TROUBLE, said) ? TROUBLE[said] : TROUBLE.failed); const tidy = () => history.replaceState(history.state, '', '/'); if (said) tidy(); if (q.has('new')) void call<{ name: string }>('GET', '/api/session').then((r) => { tidy(); if (!r.ok) return setErr(r.error === 'signed_out' ? TROUBLE.cookies : sorry(r.error)); const now = useStore.getState(); now.set({ fresh: true, mine: false, draft: { ...now.draft, name: now.draft.name || r.data.name } }); setStep('make'); }); }, []);
  const put = async () => { if (busy) return; if (PREVIEW) { s.set({ owner: d.name, color: d.color, showCount: d.showCount, selfDraft: d.me }); return go(d.me ? 'write' : 'peek'); } setBusy(true); setErr(''); const r = await call<OwnerMailbox & { existing?: boolean }>('POST', '/api/mailbox', { name: d.name, color: d.color, showCount: d.showCount, timezone: timezone() }); setBusy(false); if (r.ok) { s.own(r.data, r.data.existing ? 'You already have a mailbox this year, so here it is.' : ''); go('mailbox'); } else if (r.error === 'signed_out') { s.set({ fresh: false }); setStep('sign'); } else setErr(r.error === 'bad_request' ? 'That name can’t be painted on the door. Try a different one.' : r.error === 'clock' ? `Your phone is set to ${city()} time, but you seem to be somewhere else. Set the time zone to automatic, turn off any VPN, then try again.` : sorry(r.error)); };
  const scroll = (to: 'top' | 'how') => { const p = page.current; if (!p) return; const behavior = reducedMotion() ? 'auto' : 'smooth'; if (to === 'top') p.scrollTo({ top: 0, behavior }); else p.querySelector('#how')?.scrollIntoView({ behavior }); }, known = s.mine || s.fresh || PREVIEW, act = () => (s.mine ? go('mailbox') : setStep('make'));
  return <main className="night"><canvas ref={ref} className="scene" aria-hidden />
    {step === 'hello' ? <><div className="welcome" ref={page}><div className="hero"><Hello />
        <div className="foot">{known ? <>{err && <p className="err" role="alert">{err}</p>}<button className="btn" onClick={act}>{s.mine ? 'Open my mailbox' : 'Put up my mailbox'}</button></> : <Way><GoogleButton />{err && <p role="alert">{err}</p>}</Way>}<div className="pair"><button className="strip" onClick={() => scroll('how')}>how it works</button><button className="strip" onClick={() => go('peek')}>see an example</button></div></div></div>
        <How onMidnight={setUp} start={s.mine ? 'Open my mailbox' : 'Put up my mailbox'} onStart={() => (known ? act() : scroll('top'))} /></div><SoundButton /></>
    : step === 'sign' ? <div className="foot make"><Scrap seed={10} rot={-0.6} tape="#E3A92B"><h2>Make it yours</h2><p>Sign in so only you can open it, on any phone. Your friends won’t need an account.</p><GoogleButton /></Scrap><button type="button" className="strip" onClick={() => setStep('make')}>go back</button></div>
    : <form className="foot make" onSubmit={(e) => { e.preventDefault(); void put(); }}><Scrap seed={9} rot={0.6} tape="#3E8E7E">
        <label htmlFor="name">Whose mailbox is it?</label><input id="name" value={d.name} maxLength={NAME_MAX} autoComplete="given-name" enterKeyHint="done" onChange={(e) => edit({ name: e.target.value })} />
        <fieldset><legend>Paint it</legend><div className="paints">{PAINTS.map(([c, name]) => <button type="button" key={c} style={{ background: c }} aria-label={name} title={name} aria-pressed={d.color === c} onClick={() => edit({ color: c })} />)}</div></fieldset>
        <label className="check"><input type="checkbox" checked={d.showCount} onChange={(e) => edit({ showCount: e.target.checked })} />Visitors can see how many letters are waiting</label>{(LETTERS_READY || PREVIEW) && <label className="check"><input type="checkbox" checked={d.me} onChange={(e) => edit({ me: e.target.checked })} />Start with a letter from me, to me</label>}<p className="lead">It opens at midnight, {city()}. That can’t be changed later.</p></Scrap>{err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={!d.name.trim() || busy}>{busy ? 'Putting it up…' : d.me && LETTERS_READY ? 'Put it up and write mine' : 'Put it up'}</button><button type="button" className="strip" onClick={() => { setUp(false); setStep('hello'); }}>go back</button></form>}
  </main>;
}
