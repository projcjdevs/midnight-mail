'use client';
import { Scrap } from '@/ui/Paper';
/** Something in the page broke. Letters live on the server, so nothing is lost. */
export default function Broke({ reset }: { reset: () => void }) { return <main className="indoors"><div className="write done"><Scrap seed={19} rot={-1.1} tape="#D9574A"><h1>This page broke</h1><p>That’s our fault, not yours. Letters already in a mailbox are safe.</p></Scrap><button className="btn" onClick={reset}>Try again</button><a className="strip" href="/">go to the front page</a></div></main>; }
