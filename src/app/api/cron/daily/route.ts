import { createHash, timingSafeEqual } from 'node:crypto'; import { db, env } from '@/lib/server/db'; import { fail, json, route } from '@/lib/server/api';
export const maxDuration = 60;
const HOUR = 3600e3, ago = (ms: number) => new Date(Date.now() - ms).toISOString(), same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const remove = async (paths: string[]) => { for (let i = 0; i < paths.length; i += 100) { const { error } = await db().storage.from('letters').remove(paths.slice(i, i + 100)); if (error) throw error; } };
/** Photos and voice notes nobody sent. An upload link lives two hours, so after three nothing can still be on its way. The rows go first: a letter sent at this very second then says "missing photo" and uploads it again, instead of losing it quietly. */
async function unsent() {
  let n = 0; for (let i = 0; i < 20; i++) {
    const { data: old, error } = await db().from('media').select('id').is('letter_id', null).eq('store', 'supabase').lt('created_at', ago(3 * HOUR)).limit(100); if (error) throw error; if (!old.length) break;
    const { data: gone, error: e } = await db().from('media').delete().in('id', old.map((m) => m.id)).is('letter_id', null).select('id, mailbox_id, kind, store, path, mime, bytes'); if (e) throw e;
    try { await remove(gone.map((m) => m.path)); } catch (x) { await db().from('media').insert(gone); throw x; } n += gone.length; // storage is down: keep the note, so tomorrow tries again
  } return n;
}
/** Files whose mailbox is gone. Every mailbox keeps its files in a folder named after its id. */
async function strays() {
  const folders: string[] = []; for (let offset = 0; ; offset += 1000) { const { data, error } = await db().storage.from('letters').list('', { limit: 1000, offset }); if (error) throw error; folders.push(...data.filter((f) => f.id === null && /^[0-9a-f-]{36}$/.test(f.name)).map((f) => f.name)); if (data.length < 1000) break; }
  let n = 0; for (let i = 0; i < folders.length; i += 100) {
    const some = folders.slice(i, i + 100), { data: live, error } = await db().from('mailboxes').select('id').in('id', some); if (error) throw error; const here = new Set(live.map((m) => m.id));
    for (const f of some) if (!here.has(f)) for (let k = 0; k < 20; k++) { const { data: files, error: e } = await db().storage.from('letters').list(f, { limit: 100 }); if (e) throw e; if (!files.length) break; await remove(files.map((x) => `${f}/${x.name}`)); n += files.length; }
  } return n;
}
/** Once a day, from Vercel (vercel.json). Nothing important waits for it: midnight doesn't need a job. It also keeps the free database from being paused. */
export const GET = route(async (r) => {
  if (!same(r.headers.get('authorization') ?? '', `Bearer ${env('CRON_SECRET')}`)) return fail('signed_out', 401);
  // One part failing doesn't stop the others.
  const done: Record<string, number | null> = {}; for (const [name, job] of [['unsent', unsent], ['strays', strays], ['counts', async () => { const { count, error } = await db().from('rate_hits').delete({ count: 'exact' }).lt('window_start', ago(24 * HOUR)); if (error) throw error; return count ?? 0; }], ['megabytes', async () => { const { data, error } = await db().rpc('media_bytes'); if (error) throw error; return Math.round(Number(data) / 1e6); }]] as const)
    try { done[name] = await job(); } catch (e) { done[name] = null; console.error('daily', name, (e as Error).name, (e as { code?: string }).code ?? ''); }
  const full = (done.megabytes ?? 0) >= 700; if (full) console.warn('daily storage', done.megabytes, 'MB of the free 1000 MB. At 900 new photos are refused. See docs/PLAN.md.');
  return json({ ...done, warning: full }, Object.values(done).includes(null) ? 500 : 200);
});
