import 'server-only';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { mailboxName } from './checks'; import { Busy, env, soon } from './db';
/** The visitor's own address, set by Vercel (a browser can't fake it there). */
export const address = async () => { const h = await headers(); return (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim(); };
/** The signed-in owner. Lives in HttpOnly cookies, so page scripts can never read the session. Use only in route handlers, which can write the refreshed cookies back.
 *  Cookie changes wait for `keep()`: when Supabase is only busy, its library throws the session away, and we must not pass that on to the phone. */
export async function auth() {
  const jar = await cookies(), ip = await address(), waiting: { name: string; value: string; options: CookieOptions }[] = [];
  // Supabase limits sign-ins per address. Without the forwarded one, everybody would share our server's.
  const client = createServerClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }, global: { fetch: soon, headers: ip ? { 'sb-forwarded-for': ip } : {} },
    cookies: { getAll: () => jar.getAll(), setAll: (all) => { waiting.push(...all); } },
  });
  // `anew`: coming back from Google the browser doesn't show us its old session, so clear any pieces of it the new one doesn't overwrite.
  return { auth: client.auth, keep: (anew = false) => { const all = waiting.splice(0), base = all[0]?.name.replace(/\.\d+$/, ''), wrote = new Set(all.map((c) => c.name)); for (const c of all) jar.set(c.name, c.value, c.options); if (anew && base) for (const n of ['', '.0', '.1', '.2', '.3', '.4']) if (!wrote.has(base + n)) jar.set(base + n, '', { ...all[0].options, maxAge: 0 }); } };
}
/** Too many requests, or Supabase can't be reached: nothing is wrong with the person's session. */
export const busy = (e: { status?: number; name?: string } | null | undefined) => !!e && (e.status === 429 || e.status === 0 || (e.status ?? 0) >= 500 || e.name === 'AuthRetryableFetchError');
/** Who is signed in, checked against Supabase's signing keys. Null when nobody is. `sure` also asks Supabase whether the session was signed out since: use it before anything that can't be undone. */
export async function person(sure = false): Promise<{ id: string; name: string } | null> {
  const s = await auth(), { data, error } = await s.auth.getClaims(); if (busy(error)) throw new Busy(); const c = data?.claims; let id = c?.sub ?? null;
  if (id && sure) { const u = await s.auth.getUser(); if (busy(u.error)) throw new Busy(); id = u.data.user?.id ?? null; }
  const full = c?.user_metadata?.full_name ?? c?.user_metadata?.name; s.keep(); return id ? { id, name: typeof full === 'string' ? mailboxName(full) ?? mailboxName(full.trim().split(/\s+/)[0]) ?? '' : '' } : null;
}
export const owner = async (sure = false) => (await person(sure))?.id ?? null;

