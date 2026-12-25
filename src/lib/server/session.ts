import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { env } from './db';
/** The signed-in owner. Lives in HttpOnly cookies, so page scripts can never read the session. Use only in route handlers, which can write the refreshed cookies back. */
export async function auth() {
  const jar = await cookies();
  return createServerClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'), {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' },
    cookies: { getAll: () => jar.getAll(), setAll: (all) => { for (const c of all) jar.set(c.name, c.value, c.options); } },
  });
}
/** The owner's id, checked against Supabase's signing keys. Null when nobody is signed in. */
export async function owner(): Promise<string | null> { const { data } = await (await auth()).auth.getClaims(); return data?.claims.sub ?? null; }
