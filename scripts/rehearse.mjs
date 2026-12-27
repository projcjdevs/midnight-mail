// A full practice midnight: puts up a test mailbox on your own account, fills it with made-up letters, and opens it in three minutes.
//   npm run rehearse                    40 letters, opens in 3 minutes
//   npm run rehearse 5                  opens in 5 minutes
//   npm run rehearse 5 12               opens in 5 minutes, 12 letters
//   npm run rehearse 5 you@example.com  when more than one account has signed up
//   npm run rehearse clean              take the practice mailbox down again
// Plain words, because PowerShell drops the "--" that npm needs before options. The --minutes style works too.
// Your real mailbox isn't touched: practice ones are marked is_test, and that mark can't be changed afterwards.
import { randomUUID } from 'node:crypto'; import { readFile } from 'node:fs/promises'; import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
const { values: o, positionals: words } = parseArgs({ allowPositionals: true, options: { minutes: { type: 'string', default: '3' }, letters: { type: 'string', default: '40' }, email: { type: 'string' }, user: { type: 'string' }, site: { type: 'string', default: 'https://midnightmail.online' }, clean: { type: 'boolean', default: false } } });
const stop = (m) => { console.error(m); process.exit(1); };
// When PowerShell drops the "--", npm keeps the option names to itself (as npm_config_*) and passes on only their values.
const kept = (k) => process.env[`npm_config_${k}`], numbers = kept('letters') === 'true' && kept('minutes') !== 'true' ? ['letters', 'minutes'] : ['minutes', 'letters']; for (const k of ['minutes', 'letters']) if (Number(kept(k)) >= 0) o[k] = kept(k); if (kept('clean') === 'true') o.clean = true;
for (const w of words) { if (w === 'clean') o.clean = true; else if (w.includes('@')) o.email = w; else if (/^https?:/.test(w)) o.site = w; else if (/^[\d.]+$/.test(w) && numbers.length) o[numbers.shift()] = w; else stop(`I don’t know what “${w}” means. Try: npm run rehearse 5, or npm run rehearse clean`); }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY; if (!url || !key) stop('The Supabase keys are missing from .env.local. See docs/SETUP.md.');
const minutes = Number(o.minutes), count = Math.round(Number(o.letters)); if (!(minutes >= 0.2 && minutes <= 120)) stop('Minutes: between 0.2 and 120.'); if (!(count >= 0 && count <= 300)) stop('Letters: between 0 and 300.');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }), ok = ({ data, error }) => { if (error) stop(`The database said no: ${error.message}`); return data; };

let owner = o.user; if (!owner) {
  const { users } = ok(await db.auth.admin.listUsers({ perPage: 1000 })), them = o.email ? users.filter((u) => u.email?.toLowerCase() === o.email.toLowerCase()) : users;
  if (!them.length) stop(o.email ? 'Nobody has signed in with that address yet.' : 'Nobody has signed in yet. Open the site and sign in first.'); if (them.length > 1) stop(`${them.length} accounts have signed up. Say which one is yours: npm run rehearse 3 you@example.com`); owner = them[0].id;
}
// Take down earlier practice mailboxes: files first, because deleting rows doesn't delete files.
const old = ok(await db.from('mailboxes').select('id').eq('owner_id', owner).eq('is_test', true).like('slug', 'test-rehearsal-%'));
for (const { id } of old) { for (let i = 0; i < 9; i++) { const { data: c } = await db.rpc('my_capsule', { p_owner: owner, p_test: true }); if (!c?.capsule) break; ok(await db.rpc('drop_capsule', { p_owner: owner, p_capsule: c.capsule.id })); } /* its files become unsent ones, and go with the rest */ const paths = ok(await db.from('media').select('path').eq('mailbox_id', id)).map((m) => m.path); if (paths.length) ok(await db.storage.from('letters').remove(paths)); ok(await db.from('mailboxes').delete().eq('id', id).eq('is_test', true)); }
if (o.clean) { console.log(old.length ? 'The practice mailbox is gone.' : 'There was no practice mailbox.'); process.exit(0); }

const NAMES = ['your best friend', 'your SHS friend', 'Tito Boy', 'someone from work', 'Lola Nena', 'Jules', 'the group chat', 'Kuya Migs', 'your seatmate', 'Bea', 'everyone at Team Bluebird', 'Paolo', 'the one who still owes you lunch', 'Ate Rina', 'Sam', 'your favourite cousin'], WORDS = ['Thank you for answering at 2am, every single time.', 'You made this year lighter than it was.', 'I still laugh about the umbrella.\n\nLet’s not lose touch again.', 'Come home soon. Your room is still yours.', 'I’m proud of you for everything you didn’t post about.'];
const COLORS = ['#E4476F', '#F3B73B', '#EE7A3C', '#C8321F', '#6B5BD6', '#2B7FD0', '#2F9C8C', '#C77BA6'], PATTERNS = ['sampaguita', 'banig', 'gingham', 'night', 'airmail', 'kraft'], STAMPS = ['2026', 'firework', 'moon', 'heart'], WAX = ['#1F3FA8', '#C8321F', '#2A6B57', '#F3B73B'], HANDS = ['kalam', 'nanum', 'aurore', 'gaegu'], INKS = ['#2438A6', '#1C1B22', '#8A1F3D', '#1D5B45'], SHELLS = ['peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'crackle'], at = (a, i) => a[i % a.length];
const PAGES = [{ type: 'num', a: '47', b: 'iced coffees we split' }, { type: 'song', a: 'Our song', b: 'the artist', c: 'On repeat the whole drive up' }, { type: 'word', a: 'Chaotic' }, { type: 'joke', a: 'Blue umbrella. That’s it.' }, { type: 'wish', a: 'More beach days, fewer 2am spirals.' }];
const opens = new Date(Date.now() + minutes * 60000), slug = `test-rehearsal-${randomUUID().slice(0, 8)}`;
// It looks like the real mailbox, if there is one.
const real = ok(await db.from('mailboxes').select('color, look').eq('owner_id', owner).eq('is_test', false).order('year', { ascending: false }).limit(1))[0];
const [{ id }] = ok(await db.from('mailboxes').insert({ owner_id: owner, slug, name: 'Rehearsal', color: real?.color ?? '#1F4E9E', look: real?.look ?? {}, timezone: 'Asia/Manila', opens_at: opens.toISOString(), is_test: true }).select('id'));
const files = { photo: [await readFile(new URL('../src/app/opengraph-image.jpg', import.meta.url)), 'image/jpeg', 'jpg'], voice: [await readFile(new URL('./rehearsal-voice.m4a', import.meta.url)), 'audio/mp4', 'm4a'] };
const file = async (kind) => { const [bytes, mime, ext] = files[kind], path = `${id}/${randomUUID()}.${ext}`; ok(await db.storage.from('letters').upload(path, bytes, { contentType: mime })); return ok(await db.from('media').insert({ mailbox_id: id, kind, path, mime, bytes: bytes.length }).select('id'))[0].id; };
// Every fifth letter carries a photo and a voice note, starting with the first, which is the one on top of the pile.
for (let i = 0; i < count; i++) {
  const [photo, voice] = i % 5 ? [] : await Promise.all([file('photo'), file('voice')]);
  const cover = { from: at(NAMES, i), hand: at(HANDS, i), ink: at(INKS, i), shell: at(SHELLS, i), style: { color: at(COLORS, i), pattern: at(PATTERNS, i), stamp: at(STAMPS, i), stampColor: at(WAX, i + 1) } };
  const body = { greeting: 'Dear you,', message: `This is practice letter ${i + 1}. Nobody really wrote it.\n\n${at(WORDS, i)}`, signoff: 'Love,', intro: 'This year is only a rehearsal.', closing: 'See you at the real one.', slides: [...(photo ? [{ type: 'photo', a: 'June', b: 'A practice photo', photo }] : []), at(PAGES, i), at(PAGES, i + 2)], ...(photo && { photo, caption: 'A practice photo', voice, voiceSeconds: 4 }) };
  const r = ok(await db.rpc('drop_letter', { p_slug: slug, p_key: randomUUID(), p_cover: cover, p_body: body, p_media: [photo, voice].filter(Boolean) })); if (r.status !== 'sent') stop(`Letter ${i + 1} was refused: ${r.status}`);
}
console.log(`\n${count} practice letters are waiting. They open at ${opens.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}, in ${Math.max(0, Math.round((opens - Date.now()) / 1000))} seconds.\n\nOn your phone, already signed in, open:\n${o.site}/mailbox?rehearsal\n\nWhen you’re done: npm run rehearse clean\n`);
