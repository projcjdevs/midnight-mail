import 'server-only';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';
import { Busy, env } from './db';
/** The visitor's own address, set by Vercel (a browser can't fake it there). */
export const address = async () => { const h = await headers(); return (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? '').trim(); };
/** The signed-in owner. Lives in HttpOnly cookies, so page scripts can never read the session. Use only in route handlers, which can write the refreshed cookies back.
 *  Cookie changes wait for `keep()`: when Supabase is only busy, its library throws the session away, and we must not pass that on to the phone. */
export async function auth() {
  const jar = await cookies(), ip = await address(), waiting: { name: string; value: string; options: CookieOptions }[] = [];
  // Supabase limits sign-ins per address. Without the forwarded one, everybody would share our server's.
  const client = createServerClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }, global: { headers: ip ? { 'sb-forwarded-for': ip } : {} },
    cookies: { getAll: () => jar.getAll(), setAll: (all) => { waiting.push(...all); } },
  });
  return { auth: client.auth, keep: () => { for (const c of waiting.splice(0)) jar.set(c.name, c.value, c.options); } };
}
/** Too many requests, or Supabase can't be reached: nothing is wrong with the person's session. */
export const busy = (e: { status?: number; name?: string } | null | undefined) => !!e && (e.status === 429 || e.status === 0 || (e.status ?? 0) >= 500 || e.name === 'AuthRetryableFetchError');
/** The owner's id, checked against Supabase's signing keys. Null when nobody is signed in. `sure` also asks Supabase whether the session was signed out since: use it before anything that can't be undone. */
export async function owner(sure = false): Promise<string | null> {
  const s = await auth(), { data, error } = await s.auth.getClaims(); if (busy(error)) throw new Busy(); let id = data?.claims.sub ?? null;
  if (id && sure) { const u = await s.auth.getUser(); if (busy(u.error)) throw new Busy(); id = u.data.user?.id ?? null; }
  s.keep(); return id;
}
