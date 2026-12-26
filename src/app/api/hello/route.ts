import { body, fail, json, route } from '@/lib/server/api'; import { LANDINGS, saidHello } from '@/lib/server/count'; import { mayGreet } from '@/lib/server/letter';
/** Search engines and link previews that run scripts aren't people. (Cubot is a phone.) */
const ROBOT = /(?<!cu)bot\b|crawler|spider/i;
/** A browser that was never here before says where it landed: { at: 'home' | 'mailbox' | 'example' }. It never says which mailbox. When it wasn't counted, it may try again next time. */
export const POST = route(async (r) => {
  const b = await body(r, 100), at = LANDINGS.find((x) => x === b?.at); if (!at) return fail('bad_request', 400);
  return json({ counted: !ROBOT.test(r.headers.get('user-agent') ?? '') && (await mayGreet()) && (await saidHello(at)) });
});
