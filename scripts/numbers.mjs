// The wrap-up: how many people Midnight Mail reached, how many letters, and what they picked. Only totals: no names, no letters.
//   npm run numbers         says it here, and puts numbers.json and pictures to post in the folder numbers/
//   npm run numbers words   only says it here
// Plain words, because PowerShell drops the "--" that npm needs before options.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'; import { fileURLToPath } from 'node:url'; import { createClient } from '@supabase/supabase-js'; import { build } from 'esbuild';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY, stop = (m) => { console.error(m); process.exit(1); }; if (!url || !key) stop('The Supabase keys are missing from .env.local. See docs/SETUP.md.');
const word = process.argv[2]?.replace(/^-+/, ''); if (word && word !== 'words') stop('Use “npm run numbers”, or “npm run numbers words” to skip the pictures.');
const root = fileURLToPath(new URL('..', import.meta.url)), pack = async (entry, o) => (await build({ absWorkingDir: root, bundle: true, write: false, target: 'es2022', logLevel: 'error', ...entry, ...o })).outputFiles[0].text;
const { data: raw, error } = await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).rpc('numbers');
if (error) stop(/PGRST202|42883/.test(error.code ?? '') ? 'The database isn’t counting yet. Run supabase/migrations/20261226150000_tallies.sql in the Supabase SQL editor first.' : `The database said no: ${error.message}`);
const { sum } = await import(`data:text/javascript;base64,${Buffer.from(await pack({ entryPoints: ['tools/numbers/sum.ts'] }, { format: 'esm' })).toString('base64')}`), s = sum(raw);

const n = (v) => v.toLocaleString('en-US'), day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), one = (v, a, b = `${a}s`) => `${n(v)} ${v === 1 ? a : b}`, share = (v, of) => (of ? ` (${Math.round((v / of) * 100)}%)` : '');
const row = (name, text) => (text ? `${name.padEnd(15)}${text}\n` : ''), top = (list) => list.map((x) => `${x.name} ${n(x.n)}`).join(', '), test = /^(localhost|127\.0\.0\.1)$/.test(new URL(url).hostname);
console.log(`\nMidnight Mail in numbers, ${new Date(s.now).toLocaleString('en-US', { timeZone: 'Asia/Manila', dateStyle: 'long', timeStyle: 'short' })} in Manila${test ? '\nThis is a pretend database. None of it is real.' : ''}

People
${row('  Came by', s.visitsSince ? `${one(s.visits, 'browser')} since ${day(s.visitsSince)}. A phone or laptop counts once, so someone who uses two counts twice` : 'nobody counted yet')}${row('  Landed on', s.visits ? `someone’s mailbox ${n(s.landed.mailbox)}, the front page ${n(s.landed.home)}, the example ${n(s.landed.example)}` : '')}
Mailboxes
${row('  Put up', `${n(s.mailboxes)}${s.stillUp < s.mailboxes ? `, and ${n(s.stillUp)} are still up` : ''}`)}${row('  QR pages', s.qrPages ? `${n(s.qrPages)} made, one per browser` : '')}${row('  Time zones', n(s.timezones))}${row('  Stand on', top(s.place))}${row('  Door', top(s.door))}${row('  Paint', top(s.paint))}${row('  Extras', top(s.extras))}
Letters
${row('  Sent', `${n(s.letters)}${s.stillThere < s.letters ? `, and ${n(s.stillThere)} are still there` : ''}`)}${row('  Photo', `${n(s.photo)}${share(s.photo, s.letters)}`)}${row('  Voice note', `${n(s.voice)}${share(s.voice, s.letters)}`)}${row('  Scrapbook', s.pagesSince ? `${one(s.pages, 'page')} in ${one(s.scrapbooks, 'letter')}, counted since ${day(s.pagesSince)}` : '')}${row('  To self', n(s.self))}${row('  Capsules', s.capsules ? n(s.capsules) : '')}${row('  Opened', n(s.opened))}${row('  Per mailbox', s.written ? `${n(s.average)} on average, among the ${n(s.written)} that got any. The fullest has ${n(s.most)}` : '')}${row('  Busiest day', s.busiest ? `${day(s.busiest.day)}, with ${one(s.busiest.n, 'letter')}` : '')}${row('  Envelope', top(s.pattern))}${row('  Stamp', top(s.stamp))}${row('  Firework', top(s.shell))}${row('  Handwriting', top(s.hand))}${row('  Pages', s.kinds.length ? `${top(s.kinds)} (letters with at least one)` : '')}
${s.since ? `Letters and mailboxes are counted since ${day(s.since)}, also the ones deleted after counting began. ` : ''}Practice mailboxes are left out.\n`);
if (word) process.exit(0);

const name = test ? 'numbers/test' : 'numbers', out = `${root}/${name}`; await mkdir(out, { recursive: true }); for (const f of await readdir(out)) if (/^(story|feed)-.*\.png$|^numbers\.json$/.test(f)) await rm(`${out}/${f}`); // pictures from an earlier run would be mixed up with these
await writeFile(`${out}/numbers.json`, JSON.stringify({ ...(test && { test: 'made up, from a pretend database' }), ...s, days: raw.days }, null, 2));
// The pictures are painted by the site's own drawing code, in the Chrome or Edge on this laptop. Nothing goes online.
const files = { '.webp': 'dataurl', '.woff2': 'dataurl' }, [js, css] = await Promise.all([pack({ entryPoints: ['tools/numbers/cards.ts'] }, { format: 'iife', loader: files }), pack({ entryPoints: ['preview/fonts.css'] }, { loader: files })]);
const { chromium } = await import('playwright-core'); let browser; for (const channel of ['chrome', 'msedge']) try { browser = await chromium.launch({ channel }); break; } catch { /* the other one, then */ } if (!browser) stop(`Pictures need Chrome or Edge on this computer. The numbers are in ${name}/numbers.json.`);
try {
  const page = await browser.newPage(); page.on('console', (m) => m.type() === 'warning' && console.warn(m.text())); await page.setContent(`<!doctype html><style>${css}</style>`); await page.addScriptTag({ content: js }); const made = [], none = [];
  for (const [i, c] of (await page.evaluate(() => window.cards)).entries()) for (const tall of [true, false]) { const u = await page.evaluate(([c, s, tall, test]) => window.card(c, s, tall, test), [c, s, tall, test]), f = `${tall ? 'story' : 'feed'}-${i + 1}-${c}.png`; if (u) { await writeFile(`${out}/${f}`, Buffer.from(u.split(',')[1], 'base64')); made.push(f); } else if (tall) none.push(c); }
  console.log(`${made.length} pictures are in the folder ${name}: “story” for Instagram and Facebook stories, “feed” for posts.${none.length ? ` Left out because the numbers are still too small: ${none.join(', ')}.` : ''}\n`);
} finally { await browser.close(); }
