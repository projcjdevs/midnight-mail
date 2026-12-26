import { body, fail, json, route } from '@/lib/server/api'; import { db } from '@/lib/server/db'; import { UUID } from '@/lib/server/letter'; import { owner } from '@/lib/server/session';
type P = { params: Promise<{ id: string }> };
/** { hidden: true } puts a letter out of sight, { hidden: false } brings it back. Says nothing about what's in it. */
export const POST = route(async (r, { params }: P) => {
  const { id } = await params, b = await body(r, 200); if (!UUID.test(id) || typeof b?.hidden !== 'boolean') return fail('bad_request', 400); const me = await owner(true); if (!me) return fail('signed_out', 401);
  const { data, error } = await db().rpc('set_hidden', { p_owner: me, p_letter: id, p_hidden: b.hidden }); if (error) throw error; return data === 'ok' ? json({ ok: true }) : data === 'full' ? fail('full', 409) : fail('missing', 404);
});
