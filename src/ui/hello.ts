'use client';
const KEY = 'midnight-mail-counted'; let said = false;
/** Counts this browser once, ever, in a total. The answer changes nothing on the page. `null` is an owner's own page: they were counted on the way in, so it only leaves the mark. */
export function sayHello(at: 'home' | 'mailbox' | 'example' | null) {
  if (said) return; said = true;
  const go = async () => {
    try { if (localStorage.getItem(KEY)) return; localStorage.setItem(KEY, '1'); } catch { return; } // a browser that can't remember would be counted on every visit
    if (!at) return; const undo = () => { try { localStorage.removeItem(KEY); } catch { /* fine */ } };
    try { const r = await fetch('/api/hello', { method: 'POST', cache: 'no-store', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ at }) }); if (!((await r.json()) as { counted?: boolean }).counted) undo(); } catch { undo(); }
  }, soon = () => setTimeout(() => void go(), 1500); // the page and its 3D come first
  // Browsers sometimes load a page before anyone asks for it. That isn't a visit until it's on the screen.
  if ((document as { prerendering?: boolean }).prerendering) document.addEventListener('prerenderingchange', soon, { once: true }); else soon();
}
/** Someone finished a page round their QR code: counted once per browser, as a total. Nothing on the page is sent. */
export function madePage() { try { const k = 'midnight-mail-page'; if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { return; } void fetch('/api/hello', { method: 'POST', cache: 'no-store', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ at: 'page' }) }).catch(() => {}); }
