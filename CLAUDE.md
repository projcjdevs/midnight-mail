Read PRODUCT.md (what it is), DESIGN.md (how it looks) and docs/PLAN.md (how it gets built) before changing anything. Work in the order of docs/ROADMAP.md. The owner is in Manila (UTC+8).

## Never break these
- **The midnight lock.** Letter text comes only from `read_letter()` in the database. Never return a letter, photo link or voice link another way, never cache one, never log one.
- The browser never queries the database. It calls our `/api` routes. `SUPABASE_SECRET_KEY` is used only in server code.
- Secrets live in `.env.local`, typed in by the owner. Never ask for one in chat, print that file, or commit it.
- Free plans only. Vercel Hobby is non-commercial: no ads, no payments.
- Visitors never see who wrote. Writers never need an account.
- Whatever a person typed is shown as text, never as HTML.
- Change the database only with a new file in `supabase/migrations`, and keep `supabase/tests/lock_test.sql` passing.
- This project stays in its own folder. Don't touch other folders on this laptop.

## Working on the code

- Next.js App Router, React, plain Three.js (no React Three Fiber), GSAP, Zustand. Hosting: Vercel Hobby and Supabase free, both in Singapore.
- 3D classes own their canvas and expose a few methods. React only calls those methods; never set React state per frame.
- Always `dispose()` on unmount. Pause the night scene when it is hidden.
- Test on a real mid-range Android phone. `Night.adapt()` lowers resolution, then bloom, when frames are slow.
- Sample letters are fictional. Never present them as real users.
- Paper pieces are painted in `src/lib/draw.ts` and used both as 3D textures and as page images. Change them there, once.

## Commands
`npm run dev`, `npm run typecheck`, `npm run build`, `npm run preview`.

`npm run rehearse` makes a practice mailbox with 40 letters that opens in 3 minutes, on the real database, for the only account there is (add the email address when there are more). Open `/mailbox?rehearsal` on the phones. `npm run rehearse 5 12` means 5 minutes and 12 letters, `npm run rehearse clean` removes it. Use these plain words, not `--` options: the owner uses PowerShell, which drops the `--`. It never touches a real mailbox.

`/capsule?rehearsal` is a practice time capsule: it opens after 90 seconds. Its four sounds are made by `tools/make_capsule_sounds.py`.

`npm run status` shows mailboxes, letters and storage, without names or letters.

`npm run numbers` is for the wrap-up after New Year: how many browsers came by, letters sent, what was picked most. Only totals. It also puts pictures to post in `numbers/` (not in git). `npm run numbers words` skips the pictures. Nothing a person typed may ever become a thing we count (`src/lib/server/count.ts`).

## Skills
In `.claude/skills`. Use the ones that fit, not only impeccable, and keep impeccable's telemetry off (the owner opted out). Three.js (threejs-*), GSAP (gsap-*), motion (emil-design-eng, animate, choreograph, review-animations, animation-performance), design (impeccable, taste-skill, taste-copywriting, apple-design, mobile-native), and working method (brainstorming, writing-plans, systematic-debugging, verification-before-completion), plus Vercel's React and deploy guides. taste-skill is trimmed: its 120 MB example library and its automatic Stop hook were removed, so its scripts that need the library won't run.
