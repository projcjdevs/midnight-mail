'use client';
import { useEffect, useState } from 'react'; import { useStore } from '../lib/store'; import { setScene } from '../lib/sound'; import { useGo, useNight } from './hooks'; import { Scrap } from './Paper'; import { SoundButton } from './Mailbox';
const COLORS = [['#C8321F', 'Post-box red'], ['#1F4E9E', 'Jeepney blue'], ['#1E7A5A', 'Sari-sari green'], ['#E0A021', 'Mango'], ['#E9E3D3', 'Bone']] as const;
/** Making a mailbox happens on the mailbox itself: type a name and it is painted on the door. */
export function Home() {
  const go = useGo(), s = useStore(), [ref, night] = useNight(), [step, setStep] = useState<'hello' | 'make'>('hello'), [me, setMe] = useState(false), n = night === 'flat' ? null : night;
  useEffect(() => setScene('roof'), []); useEffect(() => { if (!n) return; n.view(step === 'make' ? 'setup' : 'mailbox', 1.4); n.ambient(step === 'make' ? 0 : 0.55); }, [n, step]); useEffect(() => { n?.setName(s.owner); }, [n, s.owner]); useEffect(() => { n?.setColor(s.color); }, [n, s.color]);
  return <main className="night"><canvas ref={ref} className="scene" aria-hidden />
    {step === 'hello' ? <><Scrap className="top" seed={4} rot={-1.6} tape="#D9574A"><h1>Midnight Mail</h1><p>Put up a mailbox and share it. The people who made your 2026 drop in a letter, and at twelve on New Year every one of them goes off.</p></Scrap><SoundButton /><footer className="foot"><button className="btn" onClick={() => setStep('make')}>Put up my mailbox</button><button className="strip" onClick={() => go('mailbox')}>peek inside Ana’s first</button></footer></>
    : <form className="foot make" onSubmit={(e) => { e.preventDefault(); s.set({ selfDraft: me }); go(me ? 'write' : 'mailbox'); }}><Scrap seed={9} rot={0.6} tape="#3E8E7E">
        <label htmlFor="name">Whose mailbox is it?</label><input id="name" value={s.owner} maxLength={12} autoComplete="given-name" enterKeyHint="done" onChange={(e) => s.set({ owner: e.target.value })} />
        <fieldset><legend>Paint it</legend><div className="paints">{COLORS.map(([c, name]) => <button type="button" key={c} style={{ background: c }} aria-label={name} title={name} aria-pressed={s.color === c} onClick={() => s.set({ color: c })} />)}</div></fieldset>
        <label className="check"><input type="checkbox" checked={s.showCount} onChange={(e) => s.set({ showCount: e.target.checked })} />Visitors can see how many letters are waiting</label><label className="check"><input type="checkbox" checked={me} onChange={(e) => setMe(e.target.checked)} />Start with a letter from me, to me</label></Scrap>
        <button className="btn" disabled={!s.owner.trim()}>{me ? 'Put it up and write mine' : 'Put it up'}</button><button type="button" className="strip" onClick={() => setStep('hello')}>go back</button></form>}
  </main>;
}
