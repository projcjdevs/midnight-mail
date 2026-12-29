# Design

**Two places.** Outside is New Year's Eve in the Philippines, on a Manila rooftop unless the owner picks another place: dark, smoky, lit by a parol and whatever just burst. Inside is the Media Noche table: mint polka-dot cloth under a warm lamp, with a scrapbook on it. You wait and watch outside; you read, write and remember inside.

**Handmade, not interface.** Notes are torn paper held by washi tape. Main buttons are embossed label tape; small actions are strips of paper tape. The gallery is a black album page. If something could be paper, tape, ink or thread, it is.

**Flat to 3D.** Scrapbook pieces start printed flat on the page, then lift, stand or spin. The envelope, the book and the bundle are real 3D objects wearing painted 2D paper.

**Colour comes from things.** Enamel `#C8321F` (mailbox, main action). Paper `#FBFAF5` (only ever paper). Cloth mint. Night `#05070C`. Other colours belong to the letters: an envelope's colour is its firework's colour, and its scrapbook is cut from the same papers.

**Type.** Familjen Grotesk for what the app says. Four handwritings (Kalam, Nanum Pen, La Belle Aurore, Gaegu) for what a person wrote.

**Who it's from** is free text: "Bea", "your SHS friend", "everyone at Team Bluebird". Always write it after "from". Never add 's to it.

**Closeness of every kind.** Friends, family, coworkers, classmates, yourself. Copy and samples never assume romance.

**Avoid:** small capitals above headings, pill buttons, card grids, glass, gradients as decoration, glow that isn't fire, dot-separated labels, arrows on buttons.

**Motion.** Physics or cause and effect, never decoration. Reduced motion goes straight to the result. **Sound** starts on the first tap and can always be muted. Voice notes never play by themselves.

**Loading.** Never a black screen. Outside starts as a still picture of the empty rooftop (`public/roof.webp`, `roof-wide.webp`, made from the real scene) with bulbs that come on as the page really gets ready; the live rooftop fades in over it. Every place has its own pair (`street`, `farm`, `beach`). If a place, its camera or its lights change, make its pictures again.

**Writing.** Each step has a title, one sentence saying what the reader will see, one main thing to do, and a bar at the bottom with back and one red button. Only one red button per screen, everywhere. The scrapbook is made by looking at it: small pictures of its real pages in order, tap one to change it below. An empty scrapbook step shows three easy pages first and asks for one; skipping stays possible.

**The QR page.** The owner's own scrapbook page to share: a tall picture that starts half made from one of four layouts, never blank. Everything on it is a paper piece you can drag, pinch, turn and take off. New pieces land on the emptiest spot, never on the code. The panel shows one thing at a time: seven tools, or what one tool offers, or the choices for the piece you tapped. Choices are small pictures of the real thing, every row fits the width, and nothing scrolls sideways. On a phone the panel never changes height, so the page never jumps; with room beside the page it becomes a side panel with names on everything. The code is one of the pieces, and the finished picture is scanned before it is shared: if it can't be read, the page says why and offers to fix it.

**Making a mailbox** happens on the mailbox itself. The panel stays low, one small step per tab, and the camera moves the mailbox into the space above it (`Dress.tsx`, `Night.room()`). On a phone held sideways the panel stands beside it. Nothing you're choosing may be hidden by the thing you choose it with.

**Every mailbox screen** follows the same rule through `useGap()`: on a laptop the note and its buttons lie on the left and the mailbox stands to the right of them.

**The front page** leaves a gap for the mailbox and the mail around it, and the camera fits them into it (`Night.between()`), so no note covers them. On a phone the gap is between the two notes. On a laptop the notes lie on either side and the mailbox comes closer, with envelopes and photos of the places around them.

**Places and extras.** Rooftop, street with a jeepney, province, beach (`places.ts`); door designs (`drawDoor`); things around the box (`extras.ts`). They're built from simple solid shapes with one colour each, in one drawing call per material, and every place uses the same number of lights, so changing place never makes a phone stutter. Signs, food and patterns come from real Filipino streets and New Year's tables, never from souvenir clichés. Nothing may stand between the camera and the name on the door, or where the letters fly. A mailbox holds three extras at most (`EXTRAS_MAX`), so it stays a mailbox and not a sari-sari store. Real brands are never copied: the beer is our own “Pulang Kabayo” with our own horse. A new choice goes in the lists in `mailbox.ts`; the server refuses anything not on them.

**Centred.** Titles, notes, labels, fields and buttons are centred, on every screen size. Left stays left where people read or compare rows: letters, numbered steps, the privacy page, and rows with a picture or switch beside the words. Wrapped lines are balanced, so no word sits alone. The sound button lies on the top right corner of the note and one strip (more, back or skip) on the left.

**Small things to press** are a snip of yellow or cream tape. Never an underlined word.

**The owner's menu** (`More.tsx`) is a note called “My mailbox”: change the design first, then yes-or-no choices shown as a little mailbox with its flag up or down, then leaving or deleting.

**The mailbox is home.** After the show, `/mailbox` opens on the rooftop with the mail lying around the box; one red button leads to the gallery, and the gallery always has a way back.

**The time capsule** (`three/capsule.ts`, `Capsule.tsx`) is a guest on the same rooftop: the star lantern leaves, its light stays, and the bulbs' light becomes a lamp by the crate. Parchment instead of white paper, a real wooden chest, iron, brass. Everything in it has weight: it crouches before it jumps, lands with dust and makes what it lands on give way. The chain round the mailbox runs behind the door and the lock hangs from its handle, so neither covers the name. When it's locked, a calendar of wooden blocks says until when.

**Pictures people post** are 1080 by 1920 and look like the real screens: torn note, washi tape, label tape for the address. Words stay clear of the top and bottom strips where Instagram puts its buttons. The mailbox picture never shows a sender’s name, and follows “hide the count”. An envelope’s picture shows only its outside, in front of its own firework; the name can be switched off. Letter text is never in a picture. Practice mailboxes say so instead of showing an address. The wrap-up pictures (`tools/numbers`) follow the same rules: big true numbers on torn paper, choices shown as the real doors, paints and envelopes, never as a chart. A number too small to mean anything stays out.

**Readable first.** White words need a solid dark backing, never bare polka dots. On coloured paper, use dark ink unless the paper is deep; on brown paper, always dark ink. Never grey something out by fading it. Paper stays paper on phones in dark mode: the page opts out of being repainted (`color-scheme` in globals.css and layout.tsx). Choices people should notice have a title and words, not only coloured dots.
