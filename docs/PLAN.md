# The plan

Goal: strangers can put up a mailbox, share it, get letters, and open them at midnight on January 1, 2027. Free to run.

## How it works

    phone  ->  Next.js on Vercel (Singapore)  ->  Supabase (Postgres, sign-in, private files)
       \____ photos and voice go straight to Supabase storage with a one-time upload link

- **The browser never touches the database.** It only calls our own `/api` routes, which use the secret key on the server.
- **The midnight lock is in the database.** Letter text can only come out of `read_letter()`, which checks the database's own clock. Even our server can't read a letter's words early. (Photos and voice notes are private files that only our server can link to, and it only does so for an opened letter. Whoever owns the Supabase project can still see everything in its dashboard.) Already written and tested: `supabase/migrations` and `supabase/tests/lock_test.sql`.
- **Nothing has to run at 12:00.** There is no midnight job that could be late. The time simply passes.

## Decisions
| Question | Decision | Why |
|---|---|---|
| Where files live | Supabase Storage, private | Replaces the earlier Cloudflare R2 idea. R2 needs a subscription checkout; this is one less account. `media.store` lets new files move to R2 later without touching old ones. |
| Sign-in | A full-page trip to Google and back to `/api/session/google`, then `signInWithIdToken` with a nonce | Google's popup hangs on iPhones. Supabase's own redirect shows a `xxxx.supabase.co` address on Google's screen, which looks fishy. |
| Who signs in | Mailbox owners only | Writers just write. |
| What visitors see | Envelope designs and the count. **Never the sender names.** | Who wrote to you is private. If the count is hidden, they get at most 3 envelopes and no number. |
| What the owner sees early | The outside of each envelope, "from" included | That's what a mailbox is. |
| Timezone | Taken from the owner's phone, shown when they make the mailbox, then locked. Refused if it reaches midnight over 2 hours before the place the connection comes from | Otherwise you could "move" to an earlier midnight. |
| Link preview picture | One ready-made picture for every link; the title still says whose mailbox it is | Drawing one per link let anyone use up the free plan with made-up links |
| Letters after midnight | Still accepted; they arrive openable, sealed, in the album | People will be late. |
| Time capsule | Its own tables, one per mailbox. Writing closes at 11 PM on December 31, one hour before the letters open (`capsules_close()`, by the mailbox's own clock). The database works out its day (December 31 of the mailbox's year, at its owner's midnight) and nobody can move it. We send no emails, so the page offers a reminder for their own calendar | It never touches the letters, the count or the midnight show |
| One mailbox per person per year | Yes | It becomes a yearly thing. |

## Pages and links
| Page | Who | What |
|---|---|---|
| `/` | anyone | Welcome page: what this is, how it works, and one Google button. Signing in opens your mailbox, or lets you name and paint a new one |
| `/mailbox` | owner | Countdown, show, bundle, album |
| `/capsule` | owner | The time capsule: write a scroll to yourself, watch the mailbox swallow it, and open it on December 31, 2027 |
| `/to/[slug]` | visitor | The mailbox and its pile, then "Write Bea a letter" |
| `/to/[slug]/write` | writer | Five steps: name, envelope, letter, scrapbook (with the voice note and last line in it), send |
| `/peek` | anyone | The example mailbox, clearly marked as made up, with "Skip to midnight". Letters written from here are practice and are never sent |
| `/privacy` | anyone | What we keep, how to delete it. Google asks for this |

Slug: the name plus 5 random characters, like `bea-7k2fq`, with no look-alike letters.

## API
| Route | Uses |
|---|---|
| `POST /api/mailbox`, `PATCH`, `DELETE` | make, change (name, colour, look, count, accepting, show state), delete everything |
| `GET /api/mailbox` | `owner_mailbox()`. `?rehearsal` (here and on `PATCH`) means your practice mailbox instead of the real one |
| `GET /api/session/google`, `POST` | off to Google; back again, trading its token for our own HttpOnly cookie |
| `GET /api/session`, `DELETE` | first name of whoever is signed in; sign out |
| the `/to/[slug]` page itself | `public_mailbox()`, on the server, so no extra request |
| `POST /api/to/[slug]/media` | makes `media` rows and one-time upload links, up to 6 files at once. 90 requests an hour per address, 60 unsent files per mailbox |
| `POST /api/to/[slug]/letters` | rebuilds the letter from known fields, checks its files really arrived, then `drop_letter()` |
| `POST /api/letters/[id]` | `read_letter()`, then links for its photos and voice that die after 2 minutes. `{open:true}` marks it opened, `{words:false}` sends nothing back. Before midnight: 423 and the time left, nothing else. A POST, so no other site or link preview can open a letter |
| `POST /api/letters/[id]/hide` | `set_hidden()`. `{ hidden }` puts a letter out of sight or back |
| `DELETE /api/letters/[id]` | `shred_letter()`, then its files. Can't be undone, so the screen asks, wants the word typed, and has to be held |
| `GET /api/capsule`, `POST`, `DELETE` | `my_capsule()`: that there is one and when it opens, never what's in it; `seal_capsule()`; `drop_capsule()`. Reading it on its day is `POST /api/letters/[id]`, like any letter, because `read_letter()` is the only way out. `?rehearsal` uses the practice mailbox, where it opens after 90 seconds |
| `POST /api/hello` | a browser that was never here before says where it landed: the front page, a mailbox (never which one) or the example. 300 an hour per address |
| `GET /api/cron/daily` | Once a day at 4 AM Manila, only with `CRON_SECRET`: delete uploads never sent and files whose mailbox is gone, clear old rate counts, note storage used. Also keeps the free database from being paused |

Every response about letters is `Cache-Control: no-store`. Check every input on the server: patterns, colours, handwriting and slide types must be from our lists; the doodle must match `^[MLl0-9 -]*$`; everything a person typed is only ever shown as text.

## The midnight rush
Everyone in the Philippines hits 12:00 in the same second, on a free database.
- The owner's page already has every envelope before midnight, so **the countdown and fireworks need no internet at all**.
- Letter contents load one at a time when opened. The first one is fetched during the show, after a random wait of 0 to 15 seconds, with retries.
- The countdown follows the server's clock (`now` is in every response), not the phone's.

## Lots of letters
- Up to 300 letters per mailbox. Covers are small, so the whole pile loads at once. Album images are drawn only when scrolled near.
- In the show the oldest 12 fly as envelopes, every other letter goes off in its own colour in the finale, and the oldest letter ends on top. So "40 letters, 40 fireworks" is true. From 15 letters on (`CROWD`), they launch and burst in pairs or more, so 40 letters take about as long as 10.
- Letters are read into the page's memory only, never the phone's storage. Closing the page forgets them.
- Sending: `client_key` is made once per letter, so a retry on bad signal never sends twice. The draft is kept until the server says "sent".
- "Write to someone else" keeps the sender's name, handwriting and envelope.

## Links opened inside Messenger and Instagram
Google blocks its sign-in inside in-app browsers, and that's exactly where our links get tapped.
- **Writing must work there**, without sign-in. Photo picker and microphone can fail there; say so kindly and let them send anyway.
- **Putting up or opening a mailbox:** detect the in-app browser and show "Open this in Chrome/Safari", with a copy-link button. On Android, an `intent://` link can open Chrome directly.

## The numbers
For a wrap-up post after New Year. `public.tallies` holds a day in Manila, a plain word and a number, and nothing that points to a person, a mailbox or a letter.
- **Counted as it happens:** mailbox made; letter sent, with its pattern, stamp, firework and handwriting, whether it has a photo (anywhere in it) or a voice note, how many scrapbook pages, and whether it's to yourself; a letter opened for the first time; a browser's first visit; a browser's first finished QR page. Practice mailboxes never count.
- **Once each.** `tally_letter()` leaves a mark in `rate_hits`, so a letter sent twice on bad signal counts once. The daily job clears the marks.
- **Never in the way.** Counting starts after the answer is sent (`after()`), a failure is only logged by name, and without the migration nothing changes.
- **"People reached" means browsers.** Each remembers in its own storage that it was counted. Someone with a phone and a laptop is two; someone who blocks storage is none.
- Everything else (places, doors, paint, extras, time zones, letters per mailbox) is added up from the live tables by `numbers()`, so only totals leave the database.

## Free limits, checked December 25, 2026
| | Free | Means |
|---|---|---|
| Supabase database | 500 MB | Text only, so tens of thousands of letters |
| Supabase files | 1 GB | About 3,000 letters at an estimated 300 KB each |
| Supabase downloads | 5 GB, plus 5 GB cached, a month | About 16,000 letter openings at 300 KB |
| Supabase pause | After 1 week without activity | The daily job prevents this |
| Vercel traffic | 100 GB a month | About 40,000 first visits at an estimated 2.5 MB |
| Vercel scheduled jobs | Once a day, any time within the hour | So nothing important depends on them |

Files run out first. Shrink photos to 1100 px WebP (JPEG where the phone can't make WebP), about 150 KB. At 900 MB new photos and voice notes are refused, words still go. At 700 MB: move new uploads to R2, or stop accepting photos but keep accepting letters.

## Abuse
Anyone with a link can write, so: rate limits by salted hash of the address (generous, since many Filipino phones share one address: 30 letters an hour per address, 60 per mailbox), "hide" (can be undone) and "shred" (can't) for owners, "stop accepting letters", and delete my mailbox. Turnstile only if needed.

## What could go wrong
| Risk | What we do |
|---|---|
| Sign-in breaks for strangers | Test on Dec 28 with an account that isn't yours |
| Weak phones stutter | `Night.adapt()` already lowers quality; test on a cheap Android |
| Something breaks on Dec 31 | Code freeze the night before. Only fixes that stop a real break |
| We go viral | Text still works when photos are paused |
