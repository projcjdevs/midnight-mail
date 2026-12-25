import { auth, person } from '@/lib/server/session'; import { fail, json, route } from '@/lib/server/api';
/** Who is signed in: just a first name, to fill in a box they can change. */
export const GET = route(async () => { const p = await person(); return p ? json({ name: p.name }) : fail('signed_out', 401); });
export const DELETE = route(async () => { const s = await auth(); await s.auth.signOut({ scope: 'local' }); s.keep(); return json({ ok: true }); });
