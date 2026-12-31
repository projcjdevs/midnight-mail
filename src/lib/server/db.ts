import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cache } from 'react';
import type { OwnerMailbox, PublicMailbox } from '../mailbox';
import { YEAR } from '../mailbox';
export class NotSetUp extends Error { constructor(what: string) { super(`${what} is missing. See docs/SETUP.md.`); } }
/** Supabase asked us to slow down, or didn't answer. The person should try again; nothing is lost. */
export class Busy extends Error {}
export const env = (k: string) => { const v = process.env[k]?.trim(); if (!v) throw new NotSetUp(k); return v; };
let client: SupabaseClient | undefined;
/** Gives up after ten seconds. Otherwise every phone would hold on to our server while the database is stuck. The phones try again by themselves. */
export const soon: typeof fetch = (u, o) => { const end = AbortSignal.timeout(10000); return fetch(u, { ...o, signal: o?.signal ? AbortSignal.any([o.signal, end]) : end }); };
/** The secret-key client. Server only: it can call the functions in supabase/migrations, but not read letters.body. */
export const db = () => (client ??= createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: soon } }));
export const SLUG = /^[a-z0-9][a-z0-9-]{3,39}$/;
/** Looked up once per request, even when the page, its title and its preview picture all ask. */
export const publicMailbox = cache(async (slug: string): Promise<PublicMailbox | null> => {
  if (!SLUG.test(slug)) return null;
  const { data, error } = await db().rpc('public_mailbox', { p_slug: slug }); if (error) throw error; if (!data) return null; const { id: _, ...seen } = data as PublicMailbox & { id: string }; return seen; // our own number for it is nobody's business
});
/** `rehearsal`: the newest one made by `npm run rehearse`, instead of the real one. */
export const mailboxId = async (owner: string, rehearsal = false): Promise<string | null> => (await find(owner, rehearsal))?.id ?? null;
async function find(owner: string, rehearsal: boolean): Promise<{ id: string; created_at: string } | null> {
  if (rehearsal) { const { data, error } = await db().from('mailboxes').select('id, created_at').eq('owner_id', owner).eq('is_test', true).order('created_at', { ascending: false }).limit(1); if (error) throw error; return data[0] ?? null; }
  const { data, error } = await db().from('mailboxes').select('id, created_at').eq('owner_id', owner).eq('year', YEAR).eq('is_test', false).maybeSingle(); if (error) throw error; return data;
}
export async function ownerMailbox(owner: string, rehearsal = false): Promise<OwnerMailbox | null> {
  const box = await find(owner, rehearsal); if (!box) return null;
  const { data, error } = await db().rpc('owner_mailbox', { p_owner: owner, p_mailbox: box.id }); if (error) throw error; const m = data as OwnerMailbox | null;
  return m && { ...m, ours: m.isTest || Date.parse(box.created_at) < Date.parse(m.opensAt) + 864e5 }; // our thank-you is for whoever was here on New Year's Eve, or the day after
}
