import { body, fail, json, route } from '@/lib/server/api'; import { line } from '@/lib/server/checks'; import { db } from '@/lib/server/db'; import { mayReport, UUID } from '@/lib/server/letter'; import { owner } from '@/lib/server/session';
type P = { params: Promise<{ id: string }> };
/** Takes a letter out of the mailbox for good, before or after midnight. { report } also tells us about it; the note may be empty. Says nothing about what's in the letter. */
export const POST = route(async (r, { params }: P) => {
  const { id } = await params, b = await body(r, 4000); if (!UUID.test(id) || !b || !['undefined', 'string'].includes(typeof b.report)) return fail('bad_request', 400); const me = await owner(true); if (!me) return fail('signed_out', 401);
  const said = b.report as string | undefined, note = said === undefined ? null : said.trim() ? line(said, 300) : ''; if (said !== undefined && note === null) return fail('bad_request', 400); if (note !== null && !(await mayReport(me))) return fail('slow_down', 429);
  const { data, error } = await db().rpc('hide_letter', { p_owner: me, p_letter: id, p_report: note }); if (error) throw error; return data ? json({ ok: true }) : fail('missing', 404);
});
