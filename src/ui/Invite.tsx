'use client';
import { useEffect, useMemo, useState } from 'react'; import { useStore } from '../lib/store'; import { drawInvite, linkTo } from '../lib/invite'; import { useOver } from './hooks'; import { useEscape } from './Shred';
/** The owner's link: send it, copy it, or save the QR card. */
export function Invite({ onClose }: { onClose: () => void }) {
  const over = useOver<HTMLDivElement>(); useEscape(onClose); const { owner, color, slug } = useStore(), url = useMemo(() => linkTo(slug), [slug]), [img, setImg] = useState(''), [said, setSaid] = useState(''), can = typeof navigator.share === 'function';
  useEffect(() => { let on = true, made = ''; void drawInvite(owner, color, url).then((c) => c.toBlob((b) => { if (!b || !on) return; made = URL.createObjectURL(b); setImg(made); }, 'image/png')); return () => { on = false; if (made) URL.revokeObjectURL(made); }; }, [owner, color, url]);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setSaid('Copied. Paste it anywhere.'); } catch { setSaid('Press and hold the link above to copy it.'); } }, send = async () => { try { await navigator.share({ title: `${owner}’s mailbox`, text: 'Write me a letter. It stays sealed until midnight on New Year.', url }); } catch (e) { if ((e as Error).name !== 'AbortError') void copy(); } };
  return <div ref={over} className="share" role="dialog" aria-modal="true" aria-label="Share your mailbox"><header><h2>Share your mailbox</h2><button className="strip" autoFocus onClick={onClose}>close</button></header>
    <div className="invite">{img ? <img src={img} alt={`QR code for ${url}`} /> : <p>Drawing your card…</p>}</div><p className="url">{url.replace(/^https?:\/\//, '')}</p>
    <button className="btn" onClick={() => void (can ? send() : copy())}>{can ? 'Send my link' : 'Copy my link'}</button><div className="pair">{can && <button className="strip" onClick={() => void copy()}>copy the link</button>}{img && <a className="strip" href={img} download={`${slug}.png`}>save the QR card</a>}</div><p className="lead" role="status">{said || 'Anyone with this link can leave you a letter. They can’t read the others.'}</p></div>;
}
