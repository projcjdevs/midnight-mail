import { randomUUID } from 'node:crypto';
import { db } from '@/lib/server/db'; import { body, fail, json, route } from '@/lib/server/api'; import { mayUpload, target } from '@/lib/server/letter'; import { owner } from '@/lib/server/session';
type P = { params: Promise<{ slug: string }> };
const KINDS: Record<string, Record<string, string>> = { photo: { 'image/webp': 'webp', 'image/jpeg': 'jpg' }, voice: { 'audio/mp4': 'm4a', 'audio/webm': 'webm' } };
/** One upload link works for two hours, so anything unsent after three is rubbish. */
const STALE = 3 * 3600e3, WAITING = 300, ROOM = 900e6, SHARE = 150e6;
/** Hands out one-time upload links, straight to private storage. A file belongs to nobody until its letter is sent. */
export const POST = route(async (r, { params }: P) => {
  const box = await target((await params).slug); if (!box) return fail('missing', 404); if (!box.accepting && (await owner()) !== box.owner_id) return fail('closed', 409); // its owner may still fill a time capsule
  const list = (await body(r))?.files; if (!Array.isArray(list) || !list.length || list.length > 6) return fail('bad_request', 400);
  const files = list.map((f: { kind?: unknown; mime?: unknown; bytes?: unknown } | null) => { const kind = String(f?.kind), mime = String(f?.mime), ext = Object.hasOwn(KINDS, kind) && Object.hasOwn(KINDS[kind], mime) ? KINDS[kind][mime] : '', bytes = f?.bytes, id = randomUUID(); return ext && Number.isInteger(bytes) && (bytes as number) > 0 && (bytes as number) <= 1000000 ? { id, mailbox_id: box.id, kind, store: 'supabase', path: `${box.id}/${id}.${ext}`, mime, bytes: bytes as number } : null; });
  if (files.includes(null)) return fail('bad_request', 400); if (!(await mayUpload(box.id))) return fail('slow_down', 429);
  const waiting = async () => { const { count, error } = await db().from('media').select('id', { count: 'exact', head: true }).eq('mailbox_id', box.id).is('letter_id', null); if (error) throw error; return count ?? 0; };
  if ((await waiting()) + files.length > WAITING) { // never let photos nobody sent fill the place up
    const { data: old, error } = await db().from('media').select('id, path').eq('mailbox_id', box.id).is('letter_id', null).lt('created_at', new Date(Date.now() - STALE).toISOString()).limit(100); if (error) throw error;
    if (old.length) { const gone = await db().storage.from('letters').remove(old.map((f) => f.path)); if (gone.error) throw gone.error; const rows = await db().from('media').delete().in('id', old.map((f) => f.id)).is('letter_id', null); if (rows.error) throw rows.error; }
    if ((await waiting()) + files.length > WAITING) return fail('slow_down', 429);
  }
  const [all, here] = await Promise.all([db().rpc('media_bytes'), db().rpc('mailbox_bytes', { p_mailbox: box.id })]); for (const { error } of [all, here]) if (error && error.code !== 'PGRST202') throw error; // that one: the database doesn't have the function yet
  if (Number(all.data) > ROOM || Number(here.data) > SHARE) return fail('no_room', 507);
  const put = await db().from('media').insert(files as NonNullable<(typeof files)[number]>[]); if (put.error) throw put.error;
  const links = await Promise.all((files as NonNullable<(typeof files)[number]>[]).map(async (f) => { const { data, error } = await db().storage.from('letters').createSignedUploadUrl(f.path); if (error) throw error; return { id: f.id, url: data.signedUrl }; }));
  return json({ files: links });
});
