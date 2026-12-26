'use client';
import './globals.css';
/** The very last net, for when even the page around the page broke. Plain on purpose: nothing here may break too. */
export default function Broke() { return <html lang="en"><body><main className="indoors"><div className="write done"><div className="scrap"><div className="scrap-in"><h1>This page broke</h1><p>That’s our fault, not yours. Letters already in a mailbox are safe.</p></div></div><button className="btn" onClick={() => location.reload()}>Try again</button><a className="strip" href="/">go to the front page</a></div></main></body></html>; }
