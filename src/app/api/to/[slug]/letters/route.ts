import { db, publicMailbox } from '@/lib/server/db'; import { owner } from '@/lib/server/session'; import { body, fail, json, route } from '@/lib/server/api'; import { arrived, letter, maySend, target } from '@/lib/server/letter'; import { sentLetter } from '@/lib/server/count';
type P = { params: Promise<{ slug: string }> };
/** Drops a letter in. Safe to ask twice: the same key never makes a second letter. The answer says nothing about any other letter. */
export const POST = route(async (r, { params }: P) => {
  const { slug } = await params, l = letter(await body(r, 60000)); if (!l) return fail('bad_request', 400); const box = await target(slug); if (!box) return fail('missing', 404);
  const me = l.me ? await owner() : null; if (l.me && me !== box.owner_id) return fail('signed_out', 401); if (!(await maySend(box.id))) return fail('slow_down', 429);
  const ids = [...l.files.keys()]; if (ids.length && !(await arrived(box.id, l))) return fail('bad_media', 409);
  const { data, error } = await db().rpc('drop_letter', { p_slug: slug, p_key: l.key, p_cover: l.cover, p_body: l.words, p_media: ids, p_from_user: me }); if (error) throw error;
  const { status, id } = data as { status: string; id: string }; if (status !== 'sent') return fail(status, status === 'missing' ? 404 : 409); sentLetter(id, l, me === box.owner_id);
  return json({ ok: true, count: (await publicMailbox(slug))?.count ?? null });
});
