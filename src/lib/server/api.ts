import 'server-only';
import { Busy, NotSetUp } from './db';
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export const fail = (error: string, status: number) => json({ error }, status);
/** Our pages only: another site can't make someone's browser change their mailbox. */
const sameSite = (r: Request) => { const o = r.headers.get('origin'); if (!o) return false; try { return new URL(o).host === (r.headers.get('x-forwarded-host') ?? r.headers.get('host')); } catch { return false; } };
/** Wraps a route: checks where a change came from, and turns crashes into a plain error. Logs the error's name and code only, never what someone wrote. */
export const route = <A extends unknown[]>(fn: (r: Request, ...a: A) => Promise<Response>) => async (r: Request, ...a: A) => {
  try { return r.method !== 'GET' && !sameSite(r) ? fail('wrong_site', 403) : await fn(r, ...a); } catch (e) {
    if (e instanceof Busy) return fail('busy', 503); const x = e as { name?: string; code?: string }; console.error('api', r.method, new URL(r.url).pathname, x?.name ?? 'Error', x?.code ?? '', e instanceof NotSetUp ? e.message : '');
    return e instanceof NotSetUp ? fail('not_set_up', 503) : fail('server', 500);
  }
};
/** A small JSON object from the request, or null. */
export async function body(r: Request, max = 4000): Promise<Record<string, unknown> | null> { const t = await r.text(); if (t.length > max) return null; try { const v: unknown = JSON.parse(t); return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null; } catch { return null; } }
