# Kickoff prompt

Open a terminal in `Documents\midnight-mail`, run `claude`, and paste everything below the line.

---

We're building Midnight Mail for real now. The design is approved and the front end already works. Your job is to make it real: accounts, real mailboxes, real letters, and a midnight lock that can't be broken.

Read these first, in this order: CLAUDE.md, PRODUCT.md, DESIGN.md, docs/PLAN.md, docs/ROADMAP.md, docs/SETUP.md, supabase/migrations/20261225000000_init.sql. Then read src/lib/store.ts, src/lib/types.ts, src/ui/Mailbox.tsx and src/ui/Write.tsx, because that's where the backend plugs in.

It has to be live for friends on December 28 and frozen on December 30 at 9 PM Manila time. Budget is zero: free plans only, nothing that asks for a card.

How to work:
- Go one milestone at a time from docs/ROADMAP.md. Tell me the plan for the milestone in a few lines, then build it. I trust you with the technical choices; only ask me when it changes what people see, costs money, or can't be undone.
- Keep the look and the 3D exactly as they are. Don't centre the UI yet, that's milestone 5.
- Never weaken the midnight lock. Letter text comes only from read_letter(). If you change the SQL, add a new migration and extend supabase/tests/lock_test.sql.
- Secrets live in .env.local and I type them in myself. Never ask me to paste one here, never print that file, never commit it.
- Check current docs before using Supabase, Google sign-in or Next.js APIs. Don't go from memory.
- When a milestone is built: run the type check and the build, try it in a browser at phone size, commit, tick the boxes in docs/ROADMAP.md, and tell me exactly what to test on my phone.
- Say so plainly when something isn't tested or doesn't work.

Start with milestone 0:
1. Delete preview/dist/source.zip, a leftover. Run npm install, npm run typecheck and npm run build. Fix anything that fails.
2. Set up git with a first commit. Check that no secrets or node_modules are in it.
3. Copy .env.example to .env.local for me to fill in.
4. Go through docs/SETUP.md with me one step at a time, and wait for me at each step.
5. Ask me before creating the GitHub repository or deploying.

While I'm making the accounts, start on milestone 1 with whatever doesn't need the keys yet.
