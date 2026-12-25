import { auth } from '@/lib/server/session'; import { body, fail, json, route } from '@/lib/server/api';
/** Trades Google's sign-in token for our own session cookie. */
export const POST = route(async (r) => {
  const b = await body(r, 8000); if (typeof b?.credential !== 'string' || typeof b.nonce !== 'string') return fail('bad_request', 400);
  const { error } = await (await auth()).auth.signInWithIdToken({ provider: 'google', token: b.credential, nonce: b.nonce });
  if (error) { console.error('sign-in refused', error.name, error.code ?? '', error.status ?? ''); return fail('sign_in', 401); }
  return json({ ok: true });
});
export const DELETE = route(async () => { await (await auth()).auth.signOut({ scope: 'local' }); return json({ ok: true }); });
