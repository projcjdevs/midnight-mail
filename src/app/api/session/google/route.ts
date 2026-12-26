import { createHash, randomBytes } from 'node:crypto'; import { cookies } from 'next/headers'; import { env, NotSetUp, ownerMailbox } from '@/lib/server/db'; import { auth, busy } from '@/lib/server/session'; import { insideApp } from '@/lib/inside';
// Signing in is a plain trip to Google and back: no popup (iPhones cut those off halfway) and none of Google's scripts on our pages.
const NONCE = 'mail-nonce', PATH = '/api/session/google', go = (to: string) => new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store' } });
/** Where Google sends people back. It must be listed, letter for letter, in the Google client's redirect addresses. */
const back = (r: Request) => { const h = r.headers.get('host') ?? ''; return (/^localhost:\d+$/.test(h) ? `http://${h}` : env('NEXT_PUBLIC_SITE_URL').replace(/\/$/, '')) + PATH; };
// Google posts back from its own site, so only a SameSite=None cookie comes along. It holds a random number and nothing else.
const cookie = (maxAge: number) => ({ httpOnly: true, secure: true, sameSite: 'none' as const, path: PATH, maxAge });
const hash = (raw: string) => createHash('sha256').update(raw).digest('hex');
/** Off to Google. The nonce ties the answer to this browser: Google signs its hash, and only we and this browser have the original. */
export async function GET(r: Request) {
  if (insideApp(r.headers.get('user-agent') ?? '')) return go('/?sign-in=inside'); // tapped before the page could say it: Google would only show an error
  try {
    const to = back(r); if (new URL(to).host !== r.headers.get('host')) return go(to); // some other address of ours: Google only sends people back to the real one
    const jar = await cookies(), had = jar.get(NONCE)?.value, raw = had && /^[\w-]{43}$/.test(had) ? had : randomBytes(32).toString('base64url'); // kept while it lasts, so a second tab or the back button still works
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth'); for (const [k, v] of Object.entries({ client_id: env('NEXT_PUBLIC_GOOGLE_CLIENT_ID'), redirect_uri: to, response_type: 'id_token', response_mode: 'form_post', scope: 'openid email profile', nonce: hash(raw), prompt: 'select_account', hl: 'en' })) u.searchParams.set(k, v);
    jar.set(NONCE, raw, cookie(1800)); return go(u.href);
  } catch (e) { console.error('sign-in start', e instanceof NotSetUp ? e.message : (e as Error).name); return go('/?sign-in=off'); }
}
/** Back from Google. Without this browser's own nonce, nothing is even passed on to Supabase, so another site can't sign someone in. */
export async function POST(r: Request) {
  try {
    const text = await r.text(); if (text.length > 10000) return go('/?sign-in=failed');
    const jar = await cookies(), nonce = jar.get(NONCE)?.value, f = new URLSearchParams(text), token = f.get('id_token') ?? '';
    if (f.get('error')) return go(f.get('error') === 'access_denied' ? '/' : '/?sign-in=failed'); if (!nonce || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return go('/?sign-in=failed');
    if ((JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as { nonce?: unknown }).nonce !== hash(nonce)) return go('/?sign-in=failed'); // Supabase checks this too, and the signature
    const s = await auth(), { data, error } = await s.auth.signInWithIdToken({ provider: 'google', token, nonce });
    if (error) { console.error('sign-in refused', error.name, error.code ?? '', error.status ?? ''); return go(busy(error) ? '/?sign-in=busy' : '/?sign-in=failed'); }
    s.keep(true); jar.set(NONCE, '', cookie(0)); const has = await ownerMailbox(data.user.id).catch(() => true); return go(has ? '/mailbox' : '/?new');
  } catch (e) { console.error('sign-in', (e as Error).name); return go('/?sign-in=failed'); }
}
