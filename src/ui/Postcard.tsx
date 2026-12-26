'use client';
import { useEffect, useMemo, useState } from 'react'; import type { Stage } from '../lib/stage'; import type { Letter } from '../lib/types'; import { useStore } from '../lib/store'; import { linkTo } from '../lib/invite'; import { envelopePicture, mailPicture } from '../lib/share'; import { useOver } from './hooks';
/** An address for something made on this page, given back when it's no longer shown. */
export function useUrl(blob: Blob | null) { const url = useMemo(() => (blob ? URL.createObjectURL(blob) : ''), [blob]); useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]); return url; }
/** Hands a picture or video to the phone's own share sheet (Instagram, Messenger…). Without one, or if it fails, the same button saves it. */
export function Give({ blob, url, name, what, children }: { blob: Blob | null; url: string; name: string; what: string; children?: React.ReactNode }) {
  const file = useMemo(() => (blob ? new File([blob], name, { type: blob.type }) : null), [blob, name]), can = useMemo(() => { try { return !!file && !!navigator.canShare?.({ files: [file] }); } catch { return false; } }, [file]), [failed, setFailed] = useState(false);
  const send = async () => { try { await navigator.share({ files: [file!] }); } catch (e) { if ((e as Error).name !== 'AbortError') setFailed(true); } }, share = can && !failed;
  return <>{!blob ? <button className="btn" disabled>Share the {what}</button> : share ? <button className="btn" onClick={() => void send()}>Share the {what}</button> : <a className="btn" href={url} download={name}>Save the {what}</a>}
    {(children || share) && <div className="pair">{children}{share && <a className="strip" href={url} download={name}>save the {what}</a>}</div>}{failed && <p className="lead" role="status">Your phone wouldn’t share it from here. Save it, then post it.</p>}</>;
}
/** A picture for a story: the mailbox on its roof, or the outside of one envelope. */
export function Postcard({ night, letter: l, after, onClose }: { night: Stage | null; letter?: Letter; after: boolean; onClose: () => void }) {
  const over = useOver<HTMLDivElement>(), { letters, showCount, accepting, slug, rehearsal } = useStore(), link = linkTo(slug), [named, setNamed] = useState(true), [blob, setBlob] = useState<Blob | null>(null), [err, setErr] = useState(false), [said, setSaid] = useState(''), url = useUrl(blob);
  useEffect(() => { if (!night) return; let on = true; setBlob(null); setErr(false); const was = night.active; night.setActive(false); void (l ? envelopePicture(night, l, named, new URL(link).origin) : mailPicture(night, { count: showCount ? letters.length : null, accepting, after, url: rehearsal ? null : link }, letters)).then((b) => on && setBlob(b), (e) => { console.warn('No picture', e); if (on) setErr(true); }); return () => { on = false; if (was) night.setActive(true); }; }, [night, named]); // eslint-disable-line
  // The letter underneath also listens for Escape: this one goes first.
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopImmediatePropagation(); onClose(); }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true); }, [onClose]);
  const copy = async () => { try { await navigator.clipboard.writeText(link); setSaid('Copied. In your story, add a link sticker and paste it, so people can tap it.'); } catch { setSaid(link); } }, title = l ? 'Share this one' : 'Share a picture';
  return <div ref={over} className="share" role="dialog" aria-modal="true" aria-label={title}><header><h2>{title}</h2><button className="strip" autoFocus onClick={onClose}>close</button></header>
    {night ? <><div className="frame">{url ? <img src={url} alt={l ? `The envelope ${named ? (l.self ? 'you wrote yourself' : `from ${l.from}`) : 'you got'}, in front of its firework` : 'Your mailbox on the roof, with your letters around it'} /> : <p>{err ? 'The picture didn’t come out. Close this and try again.' : 'Taking the picture…'}</p>}</div>
      {l && !l.self && <label className="check"><input type="checkbox" checked={named} onChange={(e) => setNamed(e.target.checked)} />Show who it’s from</label>}
      <Give blob={blob} url={url} name={l ? 'my-envelope.jpg' : 'my-mailbox.jpg'} what="picture">{!l && !rehearsal && accepting && <button className="strip" onClick={() => void copy()}>copy my link</button>}</Give>
      <p className="lead" role="status">{said || (l ? `${l.self ? '' : 'Mention them when you post it. '}Only the outside is in the picture, never the letter.` : 'Nobody’s name is in the picture, only yours.')}</p></> : <p>Pictures need 3D graphics, which this browser has turned off.</p>}</div>;
}
