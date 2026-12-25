import { auth, busy } from '@/lib/server/session'; import { Busy } from '@/lib/server/db'; import { body, fail, json, route } from '@/lib/server/api';
/** Trades Google's sign-in token for our own session cookie. */
export const POST = route(async (r) => {
  const b = await body(r, 8000); if (typeof b?.credential !== 'string' || typeof b.nonce !== 'string' || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(b.credential)) return fail('bad_request', 400);
  const s = await auth(), { error } = await s.auth.signInWithIdToken({ provider: 'google', token: b.credential, nonce: b.nonce }); if (busy(error)) throw new Busy();
  if (error) { console.error('sign-in refused', error.name, error.code ?? '', error.status ?? ''); return fail('sign_in', 401); }
  s.keep(); return json({ ok: true });
});
export const DELETE = route(async () => { const s = await auth(); await s.auth.signOut({ scope: 'local' }); s.keep(); return json({ ok: true }); });
