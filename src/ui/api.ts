'use client';
export type Reply<T> = { ok: true; data: T } | { ok: false; error: string; data?: unknown };
/** Calls our own server. Never throws: no signal comes back as 'offline'. */
export async function call<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<Reply<T>> {
  try {
    const r = await fetch(path, { method, cache: 'no-store', signal: AbortSignal.timeout(20000), headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }), data = await r.json().catch(() => null);
    return r.ok && data ? { ok: true, data: data as T } : { ok: false, error: (data as { error?: string } | null)?.error ?? 'server', data };
  } catch { return { ok: false, error: 'offline' }; }
}
export const sorry = (e: string) => (e === 'no_rehearsal' ? 'No practice midnight is set up. Start one with “npm run rehearse”.' : e === 'offline' ? 'No connection. Check your signal and try again.' : e === 'not_set_up' ? 'Mailboxes aren’t switched on yet. Try again soon.' : e === 'busy' ? 'A lot of people are here right now. Try again in a minute.' : 'Something broke on our side. Try again in a minute.');
/** This phone's place on the map, for working out its midnight. */
export const timezone = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return z && !z.startsWith('Etc/') && z !== 'GMT' ? z : 'UTC'; };
export const city = (z = timezone()) => (z === 'UTC' ? 'UTC time' : z.split('/').pop()!.replace(/_/g, ' '));
