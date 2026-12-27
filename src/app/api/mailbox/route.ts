import { db, mailboxId, ownerMailbox } from '@/lib/server/db'; import { auth, owner } from '@/lib/server/session'; import { body, fail, json, route } from '@/lib/server/api'; import { look, mailboxName, makeSlug, paint, timezone, tooEarly } from '@/lib/server/checks'; import { YEAR } from '@/lib/mailbox'; import { mayMake } from '@/lib/server/letter'; import { madeMailbox } from '@/lib/server/count';
const practice = (r: Request) => new URL(r.url).searchParams.has('rehearsal');
export const GET = route(async (r) => { const me = await owner(); if (!me) return fail('signed_out', 401); const m = await ownerMailbox(me, practice(r)); return m ? json(m) : fail(practice(r) ? 'no_rehearsal' : 'no_mailbox', 404); });
/** Puts it up. One per person per year, so asking twice gives back the first one. */
export const POST = route(async (r) => {
  const me = await owner(); if (!me) return fail('signed_out', 401); const had = await ownerMailbox(me); if (had) return json({ ...had, existing: true });
  const b = await body(r), name = mailboxName(b?.name), color = paint(b?.color), tz = timezone(b?.timezone); if (!name || !color || !tz) return fail('bad_request', 400); if (tooEarly(tz, r.headers.get('x-vercel-ip-timezone'))) return fail('clock', 409); if (!(await mayMake())) return fail('busy', 429);
  for (let i = 0; i < 4; i++) {
    const { error } = await db().from('mailboxes').insert({ owner_id: me, slug: makeSlug(name), name, color, look: look(b?.look) ?? {}, show_count: b?.showCount !== false, year: YEAR, timezone: tz });
    if (!error) { madeMailbox(); return json(await ownerMailbox(me), 201); }
    if (error.code === '23503') return fail('signed_out', 401); // the account was deleted on another device
    if (error.code !== '23505') throw error; // taken: either a double tap, or that slug exists
    const now = await ownerMailbox(me); if (now) return json({ ...now, existing: true });
  }
  return fail('server', 500);
});
export const PATCH = route(async (r) => {
  const me = await owner(); if (!me) return fail('signed_out', 401); const b = await body(r); if (!b) return fail('bad_request', 400); const p: Record<string, unknown> = {};
  if ('name' in b) p.name = mailboxName(b.name); if ('color' in b) p.color = paint(b.color); if ('look' in b) p.look = look(b.look);
  for (const [k, col] of [['showCount', 'show_count'], ['accepting', 'accepting'], ['later', 'later']]) if (k in b) p[col] = typeof b[k] === 'boolean' ? b[k] : null;
  if ('show' in b) p.show_state = ['waiting', 'playing', 'seen'].includes(b.show as string) ? b.show : null;
  if (!Object.keys(p).length || Object.values(p).includes(null)) return fail('bad_request', 400);
  const id = await mailboxId(me, practice(r)); if (!id) return fail('no_mailbox', 404); const { error } = await db().from('mailboxes').update(p).eq('id', id).eq('owner_id', me); if (error) throw error; return json({ ok: true });
});
/** Takes everything down: files first (deleting rows doesn't delete files), then the account, which removes the mailbox and every letter in it. */
export const DELETE = route(async () => {
  const me = await owner(true); if (!me) return fail('signed_out', 401); const { data: boxes, error } = await db().from('mailboxes').update({ accepting: false }).eq('owner_id', me).select('id'); if (error) throw error; // no new letters while we clear up
  for (const test of [false, true]) for (let i = 0; i < 9; i++) { const { data: c, error: e } = await db().rpc('my_capsule', { p_owner: me, p_test: test }); if (e) { if (e.code === 'PGRST202') break; throw e; } /* that one: no capsules in the database yet */ const cap = (c as { capsule: { id: string } | null }).capsule; if (!cap) break; const { error: x } = await db().rpc('drop_capsule', { p_owner: me, p_capsule: cap.id }); if (x) throw x; } // its files are then cleared up with the rest
  for (const { id } of boxes) for (;;) {
    const { data: files, error: e } = await db().from('media').select('id, path').eq('mailbox_id', id).eq('store', 'supabase').limit(100); if (e) throw e; if (!files.length) break;
    const gone = await db().storage.from('letters').remove(files.map((f) => f.path)); if (gone.error) throw gone.error;
    const rows = await db().from('media').delete().in('id', files.map((f) => f.id)); if (rows.error) throw rows.error;
  }
  const done = await db().auth.admin.deleteUser(me); if (done.error) throw done.error; const s = await auth(); await s.auth.signOut({ scope: 'local' }); s.keep(); return json({ ok: true });
});
