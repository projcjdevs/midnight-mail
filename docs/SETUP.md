# What we need from you

Everything here is free and none of it should ask for a card. If a page asks for one, stop and pick the free plan.

**Two rules.** Never paste a secret key or password into a chat, Claude Code included. Put them in `.env.local` yourself. And use one Google account for all of this so nothing gets lost.

## 1. GitHub
- [ ] Have an account and be signed in. Claude Code can make the private repository when you say yes.

## 2. Supabase (letters, photos, voice notes, accounts)
The free plan allows two active projects. If you already have two, pause one first.

- [ ] Go to supabase.com, then New project. Name: `midnight-mail`. Region: **Southeast Asia (Singapore)**. Plan: Free.
- [ ] Save the database password somewhere safe.
- [ ] In Settings, then API Keys, copy these into `.env.local`:
  - Project URL into `NEXT_PUBLIC_SUPABASE_URL`
  - Publishable key (`sb_publishable_...`) into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
  - Secret key (`sb_secret_...`) into `SUPABASE_SECRET_KEY`
- [ ] In SQL Editor, paste all of `supabase/migrations/20261225000000_init.sql` and run it. Once only.
- [ ] Then paste `supabase/tests/lock_test.sql` and run it. It should say **All lock tests passed**.

## 3. Vercel (hosting)
- [ ] Sign in at vercel.com with GitHub, on the Hobby plan.
- [ ] After the first push, import the repository. Pick the address you want, for example `midnight-mail.vercel.app`. If it's taken, choose another now: Google needs the final address in step 4.
- [ ] In Settings, then Environment Variables, add everything from `.env.local`, but set `NEXT_PUBLIC_SITE_URL` to the real address and leave `ALLOW_TEST_MAILBOXES` out of Production.

Hobby is for non-commercial use only. No ads, no selling anything on it.

## 4. Google sign-in
- [ ] Go to console.cloud.google.com and make a project called `Midnight Mail`.
- [ ] Open **Google Auth Platform** and get started. App name: Midnight Mail. Support email: yours. Audience: **External**.
- [ ] Under Branding, add the home page (`https://YOUR-ADDRESS`), privacy page (`https://YOUR-ADDRESS/privacy`) and the authorized domain. **Don't upload a logo.** A logo starts a review that usually takes 2 to 3 business days, and we don't have them.
- [ ] Under Data Access, keep only `openid`, `email` and `profile`. Anything more can trigger a longer review.
- [ ] Under Clients, create a client of type **Web application**. Authorized JavaScript origins:
  - `http://localhost`
  - `http://localhost:3000`
  - `https://YOUR-ADDRESS`
  - Authorized redirect URIs: `https://YOUR-ADDRESS/api/session/google` (sign-in needs this one, exactly) and `http://localhost:3000/api/session/google` for this laptop.
- [ ] Put the Client ID into `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
- [ ] In Supabase, open Authentication, then the Google provider. Turn it on and paste the Client ID and Client Secret. Leave "Skip nonce check" off.
- [x] In Supabase, open Authentication, then Rate Limits, and turn on **IP address forwarding**. Without it, everybody who signs in counts as one address, and at midnight most of them would be told to wait.
- [ ] Under Audience, press **Publish app** so it says **In production**. Do this before you share the site with anyone.

## 5. The small stuff
- [ ] `CRON_SECRET` and `RATE_SALT`: two long random strings. Run this twice and paste each result:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- [ ] Two phones for testing, at least one Android and one iPhone if you can borrow it.
- [ ] A few friends who'll write real letters on December 28 and 29.

## 6. Optional, only if spam shows up
- [ ] Cloudflare Turnstile keys (free). The code should run fine without them.
