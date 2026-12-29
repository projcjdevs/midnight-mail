import 'server-only';
import { after } from 'next/server';
import { db } from './db'; import type { Checked } from './letter';
// Totals for the wrap-up after New Year: a day, a plain word, a number. Never who, never which mailbox, never a word from a letter.
/** True when it was counted. Nobody ever sees it fail: a missed count is only a slightly smaller number. */
const count = async (fn: 'tally' | 'tally_letter', what: Record<string, unknown>): Promise<boolean> => {
  try { const { data, error } = await db().rpc(fn, what).abortSignal(AbortSignal.timeout(4000)); if (error) throw error; return data === true; }
  catch (e) { const x = e as { name?: string; code?: string }; if (x.code !== 'PGRST202' && x.code !== '42883') console.error('count', x.name ?? 'Error', x.code ?? ''); return false; } // those two: the database doesn't have the tallies yet
};
/** Once the answer is on its way, so nobody waits for our counting. */
const later = (job: () => Promise<unknown>) => { try { after(job); } catch { /* not counted, then */ } };
export const madeMailbox = () => later(() => count('tally', { p_what: ['mailbox'] }));
/** What was chosen for the envelope, and what kinds of things are inside. The design was already checked against our own lists, so nothing typed can end up here. */
export const sentLetter = (id: string, l: Checked, self: boolean) => later(() => {
  const { hand, shell, style } = l.cover as { hand: string; shell: string; style: { pattern: string; stamp: string } }, kinds = new Set(l.files.values());
  return count('tally_letter', { p_letter: id, p_event: 'sent', p_what: ['letter', `pages:${(l.words.slides as unknown[]).length}`, `pattern:${style.pattern}`, `stamp:${style.stamp}`, `shell:${shell}`, `hand:${hand}`, ...(self ? ['self'] : []), ...kinds, ...new Set((l.words.slides as { type: string }[]).map((p) => `page:${p.type}`))] });
});
/** A time capsule was sealed: that it was, and what kinds of things went in. */
export const sealedCapsule = (l: Checked) => later(() => count('tally', { p_what: ['capsule', ...[...new Set(l.files.values())].map((k) => `capsule:${k}`), ...((l.words.slides as unknown[]).length ? ['capsule:book'] : [])] }));
/** Every reading says "opened"; the database counts the first one. */
export const openedLetter = (id: string) => later(() => count('tally_letter', { p_letter: id, p_event: 'opened', p_what: ['opened'] }));
export const LANDINGS = ['home', 'mailbox', 'example'] as const;
export const saidHello = (at: (typeof LANDINGS)[number]) => count('tally', { p_what: [`hello:${at}`] });
export const madePage = () => count('tally', { p_what: ['qrpage'] });
