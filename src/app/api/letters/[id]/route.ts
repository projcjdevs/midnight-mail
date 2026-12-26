import { body, fail, json, route } from '@/lib/server/api'; import { db } from '@/lib/server/db'; import { UUID } from '@/lib/server/letter'; import { owner } from '@/lib/server/session'; import { openedLetter } from '@/lib/server/count';
type P = { params: Promise<{ id: string }> };
type Opened = { status: 'missing' } | { status: 'locked'; opensAt: string; now: string } | { status: 'open'; letter: Record<string, unknown>; media: Record<string, { store: string; path: string }> };
/** The only way a letter's words leave the server. read_letter() decides: before midnight it hands us nothing but how long is left.
 *  { open } marks it as opened. { words: false } only does that, and sends nothing back. Nothing here is ever cached or logged. */
export const POST = route(async (r, { params }: P) => {
  const { id } = await params, b = await body(r, 200); if (!UUID.test(id) || !b) return fail('bad_request', 400);
  const me = await owner(true); if (!me) return fail('signed_out', 401);
  const { data, error } = await db().rpc('read_letter', { p_owner: me, p_letter: id, p_open: b.open === true }); if (error) throw error; const v = data as Opened;
  if (v.status === 'locked') return json({ error: 'locked', opensAt: v.opensAt, now: v.now }, 423); if (v.status !== 'open') return fail('missing', 404); if (b.open === true) openedLetter(id); if (b.words === false) return json({ ok: true });
  // Links to its photos and voice note work for two minutes: long enough for a bad signal, too short to pass around. If storage is down, the words still go.
  const files = Object.entries(v.media).filter(([, m]) => m.store === 'supabase'), links: Record<string, string> = {};
  if (files.length) { const s = await db().storage.from('letters').createSignedUrls(files.map(([, m]) => m.path), 120); s.data?.forEach((x) => { const f = files.find(([, m]) => m.path === x.path); if (f && x.signedUrl) links[f[0]] = x.signedUrl; }); }
  return json({ letter: v.letter, links });
});
/** Shreds it: the letter, its photos and its voice note, for good. The screen asks three times before calling this. */
export const DELETE = route(async (_, { params }: P) => {
  const { id } = await params; if (!UUID.test(id)) return fail('bad_request', 400); const me = await owner(true); if (!me) return fail('signed_out', 401);
  const { data, error } = await db().rpc('shred_letter', { p_owner: me, p_letter: id }); if (error) throw error; const v = data as { status: 'missing' } | { status: 'shredded'; files: { id: string; store: string; path: string }[] }; if (v.status !== 'shredded') return fail('missing', 404);
  // The letter is gone whatever happens here. Files we can't remove now are taken by the daily job.
  const files = v.files.filter((f) => f.store === 'supabase'); if (files.length) try { const gone = await db().storage.from('letters').remove(files.map((f) => f.path)); if (gone.error) throw gone.error; const rows = await db().from('media').delete().in('id', files.map((f) => f.id)).is('letter_id', null); if (rows.error) throw rows.error; } catch (e) { console.error('shred', (e as { name?: string }).name ?? 'Error', 'files left for the daily job'); }
  return json({ ok: true });
});
