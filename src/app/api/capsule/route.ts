import { db, mailboxId } from '@/lib/server/db'; import { owner } from '@/lib/server/session'; import { body, fail, json, route } from '@/lib/server/api'; import { arrived, letter, maySend } from '@/lib/server/letter'; import { sealedCapsule } from '@/lib/server/count'; import { CAPSULE_MAX, type Capsule } from '@/lib/mailbox';
const practice = (r: Request) => new URL(r.url).searchParams.has('rehearsal');
/** Is there one, since when and until when. Its words only ever leave through /api/letters/[id], on its day. */
export const GET = route(async (r) => { const me = await owner(); if (!me) return fail('signed_out', 401); const { data, error } = await db().rpc('my_capsule', { p_owner: me, p_test: practice(r) }); if (error) throw error; return json(data); });
/** Seals it. Safe to ask twice: the same key never makes a second one. */
export const POST = route(async (r) => {
  const l = letter(await body(r, 60000), CAPSULE_MAX); if (!l) return fail('bad_request', 400); const me = await owner(); if (!me) return fail('signed_out', 401);
  const box = await mailboxId(me, practice(r)); if (!box) return fail('no_mailbox', 404); if (!(await maySend(box))) return fail('slow_down', 429);
  const { data: had, error: e } = await db().from('capsules').select('id').eq('mailbox_id', box).eq('client_key', l.key); if (e) throw e; // a retry: its files aren't waiting any more
  const ids = had.length ? [] : [...l.files.keys()]; if (ids.length && !(await arrived(box, l))) return fail('bad_media', 409);
  const { data, error } = await db().rpc('seal_capsule', { p_owner: me, p_mailbox: box, p_key: l.key, p_cover: l.cover, p_body: l.words, p_media: ids }); if (error) throw error;
  const { status, new: first, ...c } = data as { status: string; new: boolean } & Capsule & { now: string }; if (status !== 'sealed') return fail(status, status === 'missing' ? 404 : 409); if (first) sealedCapsule(l); return json(c);
});
/** Throws it away, unread. The screen asks first. */
export const DELETE = route(async (r) => {
  const me = await owner(true); if (!me) return fail('signed_out', 401); const { data: mine, error: e } = await db().rpc('my_capsule', { p_owner: me, p_test: practice(r) }); if (e) throw e; const id = (mine as { capsule: Capsule | null }).capsule?.id; if (!id) return fail('missing', 404);
  const { data, error } = await db().rpc('drop_capsule', { p_owner: me, p_capsule: id }); if (error) throw error; const files = ((data as { files?: { id: string; store: string; path: string }[] }).files ?? []).filter((f) => f.store === 'supabase');
  if (files.length) try { const gone = await db().storage.from('letters').remove(files.map((f) => f.path)); if (gone.error) throw gone.error; const rows = await db().from('media').delete().in('id', files.map((f) => f.id)).is('letter_id', null); if (rows.error) throw rows.error; } catch (x) { console.error('capsule', (x as { name?: string }).name ?? 'Error', 'files left for the daily job'); }
  return json({ ok: true });
});
