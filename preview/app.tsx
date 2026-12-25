// Single-file preview of the real app: same screens, hash instead of the Next router.
import { createRoot } from 'react-dom/client'; import { useEffect, useState } from 'react'; import { Go, type Route } from '../src/ui/hooks'; import { Screens } from '../src/ui/App';
const read = (): Route => (['mailbox', 'write'].includes(location.hash.slice(1)) ? (location.hash.slice(1) as Route) : 'home');
function Preview() { const [r, set] = useState<Route>(read); useEffect(() => { const h = () => set(read()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []); return <Go.Provider value={(x) => { location.hash = x; scrollTo(0, 0); }}><Screens key={r} route={r} /></Go.Provider>; }
// Inside a Claude artifact, plain download links are blocked, so saving goes through the page's own save call.
addEventListener('click', async (e) => { const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[download]'), c = (window as any).claude; if (!a || !c?.use) return; e.preventDefault(); const d = await c.use('downloads'); if (!d) return; try { await d.save({ filename: a.download, data: await (await fetch(a.href)).blob() }); } catch { /* they said no */ } }, true);
createRoot(document.getElementById('app')!).render(<Preview />);
