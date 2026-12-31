# Roadmap

Today is Friday, December 25. People need days to write their letters, so **real mailboxes go out to friends on Monday the 28th, not the 31st.**

Rule for every milestone: it's done when it was tried on a real phone at the live address, not when the code is written.

## 0. Ground (Fri 25)
- [x] Design, 3D, sounds, writing and reading screens
- [x] Database, midnight lock and its tests
- [x] Git, `npm install`, `npm run build` clean on this laptop
- [x] Public GitHub repository, first deploy on Vercel: https://midnightmail.online (first at https://midnight-mail.vercel.app, which still works)
- [x] Supabase made, SQL run, **All lock tests passed**
- **Done when:** the current app opens at our real address

## 1. A real mailbox (Sat 26)
Real Google sign-in worked on an iPhone and an Android phone on Dec 25.
- [x] Welcome page that explains the site, with sign-in on it, in English
- [x] Security review of server, database and browser code (Dec 25)
- [x] Second migration, `20261225120000_tighter_lock.sql`, run on the real database, and the lock tests pass there
- [x] Sign-in without a popup (it hung on iPhones), sound that ignores the iPhone's silent switch
- [x] Google sign-in on "Put it up"; name and colour typed before signing in are kept
- [x] Mailbox saved, `/mailbox` loads it on any device, sign out
- [x] `/to/[slug]`, share sheet, copy link, QR you can save as an image
- [x] `/privacy`, `/peek`, link preview picture for Messenger
- [x] After the phone tests: a way back from the example, the first tap on the speaker no longer turns sound off, lighter rooftop
- **Done when:** you make a mailbox on your laptop, and it opens on your phone from the QR

## 2. Real letters (Sun 27)
Built on Dec 25. The owner sent a real letter to themselves and saw it in the pile. What's still open needs friends' phones. The writing form was then rebuilt in five clearer steps, with a loading picture and faster pages.
- [x] From the security review: the send route rebuilds the envelope and letter from known fields only; strips broken characters; never takes a photo or voice address from the writer; never logs a database error's details; salted rate limits on letters and uploads; a cap on unsent uploads
- [ ] Writing page tied to a mailbox; photos and voice upload straight to storage
- [ ] Safe retries, kept drafts, clear message when something fails
- [x] Owner's pile shows real envelopes; visitors never see names
- [ ] "Write to someone else" keeps the sender's details
- **Done when:** three friends send letters with a photo and a voice note, one of them from inside Messenger

## 3. Midnight (Mon 28)
Built on Dec 26 and rehearsed in two browsers on the laptop, one with its internet cut at 10 seconds. The owner then ran it on real phones: "opened" carries over. Still to confirm there: the internet cut at 10 seconds.
- [x] Opening a letter is a POST from our own page and checks the session is still signed in (`owner(true)`)
- [x] Reading goes through `read_letter()`; opened status follows you to another device
- [x] Countdown on server time, show from envelopes already loaded, resume and "keep for later" saved
- [x] Fix the 14-letter limit in the show
- [x] `npm run rehearse`: makes a test mailbox with 40 letters that opens in 3 minutes
- [x] After the phone rehearsal (Dec 26): the mailbox is home after midnight, with the gallery one tap away; a picture of the mailbox to post before or after midnight; a picture of any envelope's outside
- [x] Google app set to In production; sign in with an account that isn't yours (Dec 26)
- **Done when:** a full rehearsal works on two phones, one with the internet cut at 10 seconds to go. Then **share with friends**

## 4. Safe for strangers (Tue 29)
Built on Dec 26. What's still open needs the real apps and the Supabase dashboard.
- [x] The daily job (4 AM Manila) removes uploads never sent (older than 3 hours), files whose mailbox is gone, and old rate counts
- [ ] In-app browser screen (Messenger, Instagram, Facebook, TikTok). Built: Android gets a button that opens the phone's browser, iPhones get told where the app's menu is, both can copy the link, and the server stops a too-early tap on the Google button. **Not yet tried in the real apps**
- [x] The owner tried it (Dec 26): the link shows whose mailbox it is in Discord, a friend has a mailbox of their own, and signing in works from other apps
- [x] In Supabase: turn off email sign-in
- [x] Rate limits, hide (can be undone), shred (can't, and asks three times), stop accepting, hide the count, delete my mailbox
- [x] Storage at a glance with `npm run status`; error pages in our own voice
- [x] The maker's credit, taped under the title
- [x] Remove the preview menu and sample letters from the real mailbox
- **Done when:** the checks in PLAN.md under "Abuse" and "Links opened inside" pass. Then **open to everyone**

## The look, decided (Dec 26)
**The 3D rooftop stays.** People the owner asked preferred it over the all-scrapbook try-out, which is gone from the code (it's in the history, commit `1ac0fab`).
- [x] The panel for making a mailbox no longer covers the mailbox on phones
- [x] More Filipino, and more to choose: four places for the mailbox to stand (rooftop, street with a jeepney, province, beach), painted doors, up to three things around it (a case of beer and unlit fireworks came last), and changing all of it later. Live since Dec 26 and tried on the live site from the laptop; **not yet on real phones**

## 5. Polish and freeze (Wed 30)
- [x] **Centre-align the UI** (everything handwritten inside a letter stays as written)
- [x] The owner's menu, redone: change the design later, yes-or-no choices, no more underlined words to press
- [ ] Cheap Android and small iPhone in the hand. On the laptop: phones from 320 to 412 wide, sideways, desktop and reduced motion are checked
- [ ] Second full rehearsal, back up the database
- [x] Final checks (Dec 26): break-in tests, load test, every screen. Fixed after it: one stranger could block a mailbox or fill the storage, giant pictures, letters like g and p cut off in scrapbook words
- [x] After the screen check (Dec 26): notes and buttons never lie on the mailbox or its letters, on a laptop they lie beside it; the phone's Back button closes what's open or goes one step back; dialogs work with a keyboard; late letters say so; a full mailbox stops inviting
- [x] Counting (`tallies`) runs on the real database since Dec 26, 7:50 PM, and the lock test passed there. The storage limit per mailbox (`supabase/later/real_sizes.sql`) stays off, the owner's choice: check storage in a few days. To turn it on, move that file to `supabase/migrations` under a new date, run it, then the lock test
- [x] Turn on IP address forwarding in Supabase (see SETUP.md)
- [x] **Frozen** on the night of Dec 26, earlier than planned: the owner shipped the final version. Only bug fixes from here

## The time capsule (Dec 27, asked for by the owner after the freeze)
- [x] Database, its lock and the lock test; writing, the animation, opening day, a reminder, throwing it away. Checked on the laptop at phone, small phone, sideways and desktop sizes and with reduced motion
- [x] `20261227090000_time_capsule.sql` runs on the real database since Dec 27, after a backup (`backups/`, encrypted for this Windows account, not in git). No record changed, lock test passed there
- [x] `20261227150000_capsules_close.sql` (writing closes at 11 PM on December 31, 2026) runs on the real database, lock test passed there, and the site is published (Dec 27, afternoon)
- [x] On a real phone: the owner tried a practice capsule on Dec 27 and it works
- [ ] **Renew midnightmail.online before December 26, 2027**, or capsules can only be opened at the vercel.app address

## Sharing and the scrapbook (Dec 29, asked for by the owner after the freeze)
- [x] A QR page the owner decorates like a scrapbook: four half-made layouts, photos as a print, torn or cut out, notes, tape, stickers, doodles, and the look of the code. It stays on the phone, and the finished picture is scanned before it is shared
- [x] The scrapbook step in a letter asks for one page and shows three easy ones first. It can still be skipped
- [x] A way back: someone with a mailbox who writes to a friend gets "back to my mailbox", and anyone else can sign in from there
- [x] Checked on the laptop at phone, small phone, sideways and desktop sizes, in Chrome and in Safari's engine
- [x] The owner has seen it and it is published (Dec 29)
- [ ] On real phones: pinching, picking a photo on an iPhone, sharing to Instagram and Messenger, scanning the page with a phone's camera

## Our thank-you letter (Dec 31, asked for by the owner)
The last letter in every mailbox put up by New Year's Day, from @projcjdevs. It is the same for everyone, so it is part of the site (`src/ui/Ours.tsx`), not of the database, and it needs no signal at midnight. Whether it was opened is kept in the browser.
- [x] Locked and restless in the gallery, last in the pile and in the show, goes off when pressed, then says who sent it. Mailboxes nobody wrote to get it as their one letter
- [x] Checked on the laptop: phone, small phone, sideways and desktop sizes, Safari's engine, reduced motion, no 3D, no signal at midnight, 40 letters
- [ ] The owner has seen it and it is published. Set `PEOPLE` in `Ours.tsx` to the right number first
- [ ] On a real phone, with `npm run rehearse`

## 6. New Year's Eve (Thu 31)
- [ ] No other new features. Watch errors, storage and traffic
- [ ] 11:30 PM: open your own mailbox and enjoy it

## January
- [ ] The wrap-up post: `npm run numbers`, then post the pictures from `numbers/`. Counting runs since Dec 26

Thank-you replies from inside a letter, take back a letter before midnight, save everything as a keepsake file, move files to R2 if we grow, 2027's mailbox.

## If we run out of time
Cut in this order: QR image download, video sharing, doodles. **Never cut:** the lock, safe retries, the in-app browser screen, the rehearsal.
