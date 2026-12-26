import { db, publicMailbox } from '@/lib/server/db'; import { owner } from '@/lib/server/session'; import { body, fail, json, route } from '@/lib/server/api'; import { letter, maySend, target } from '@/lib/server/letter'; import { sentLetter } from '@/lib/server/count';
type P = { params: Promise<{ slug: string }> };
/** Drops a letter in. Safe to ask twice: the same key never makes a second letter. The answer says nothing about any other letter. */
export const POST = route(async (r, { params }: P) => {
  const { slug } = await params, l = letter(await body(r, 60000)); if (!l) return fail('bad_request', 400); const box = await target(slug); if (!box) return fail('missing', 404);
  const me = l.me ? await owner() : null; if (l.me && me !== box.owner_id) return fail('signed_out', 401); if (!(await maySend(box.id))) return fail('slow_down', 429);
  const ids = [...l.files.keys()]; if (ids.length) {
    const { data: rows, error } = await db().from('media').select('id, kind, path, mime, bytes, letter_id').eq('mailbox_id', box.id).in('id', ids); if (error) throw error;
    if (rows.length !== ids.length || rows.some((m) => m.kind !== l.files.get(m.id))) return fail('bad_media', 409);
    // Did it really arrive, and is it what was announced? (Files already in a letter: this is a retry, and drop_letter knows what to say.)
    const there = await Promise.all(rows.filter((m) => !m.letter_id).map(async (m) => { const { data, error: e } = await db().storage.from('letters').info(m.path); if (e && !/not.?found|no such/i.test(`${e.message} ${(e as { code?: string }).code ?? ''}`)) throw e; return !!data && data.size === m.bytes && data.contentType === m.mime; }));
    if (there.includes(false)) return fail('bad_media', 409);
  }
  const { data, error } = await db().rpc('drop_letter', { p_slug: slug, p_key: l.key, p_cover: l.cover, p_body: l.words, p_media: ids, p_from_user: me }); if (error) throw error;
  const { status, id } = data as { status: string; id: string }; if (status !== 'sent') return fail(status, status === 'missing' ? 404 : 409); sentLetter(id, l, me === box.owner_id);
  return json({ ok: true, count: (await publicMailbox(slug))?.count ?? null });
});
