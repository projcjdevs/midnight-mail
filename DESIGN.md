# Design

**Two places.** Outside is a Manila rooftop on New Year's Eve: dark, smoky, lit by a parol and whatever just burst. Inside is the Media Noche table: mint polka-dot cloth under a warm lamp, with a scrapbook on it. You wait and watch outside; you read, write and remember inside.

**A second look is being tried** (`src/scrap/`, only with `?look=scrap`): all scrapbook, no 3D. The mailbox stands on a brown page with a torn night sky, held down with tape: cut-out houses, a parol, a paper clock, bunting, a jeepney that carries the mail. Everything has a white cut edge and a small shadow, and moves in held steps, ten a second, like stop motion (`stop.ts`). A letter's firework is petals of its own envelope around its stamp. It stays on the page, sewn to the mailbox with thread, so the finished page is the year. No glow, no smoke, no smooth sliding.

**Handmade, not interface.** Notes are torn paper held by washi tape. Main buttons are embossed label tape; small actions are strips of paper tape. The gallery is a black album page. If something could be paper, tape, ink or thread, it is.

**Flat to 3D.** Scrapbook pieces start printed flat on the page, then lift, stand or spin. The envelope, the book and the bundle are real 3D objects wearing painted 2D paper.

**Colour comes from things.** Enamel `#C8321F` (mailbox, main action). Paper `#FBFAF5` (only ever paper). Cloth mint. Night `#05070C`. Other colours belong to the letters: an envelope's colour is its firework's colour, and its scrapbook is cut from the same papers.

**Type.** Familjen Grotesk for what the app says. Four handwritings (Kalam, Nanum Pen, La Belle Aurore, Gaegu) for what a person wrote.

**Who it's from** is free text: "Mika", "your SHS friend", "everyone at Team Bluebird". Always write it after "from". Never add 's to it.

**Closeness of every kind.** Friends, family, coworkers, classmates, yourself. Copy and samples never assume romance.

**Avoid:** small capitals above headings, pill buttons, card grids, glass, gradients as decoration, glow that isn't fire, dot-separated labels, arrows on buttons.

**Motion.** Physics or cause and effect, never decoration. Reduced motion goes straight to the result. **Sound** starts on the first tap and can always be muted. Voice notes never play by themselves.

**Loading.** Never a black screen. Outside starts as a still picture of the empty rooftop (`public/roof.webp`, `roof-wide.webp`, made from the real scene) with bulbs that come on as the page really gets ready; the live rooftop fades in over it. If the rooftop's camera or lights change, make the pictures again.

**Writing.** Each step has a title, one sentence saying what the reader will see, one main thing to do, and a bar at the bottom with back and one red button. Only one red button per screen, everywhere. The scrapbook is made by looking at it: small pictures of its real pages in order, tap one to change it below.

**The mailbox is home.** After the show, `/mailbox` opens on the rooftop with the mail lying around the box; one red button leads to the gallery, and the gallery always has a way back.

**Pictures people post** are 1080 by 1920 and look like the real screens: torn note, washi tape, label tape for the address. Words stay clear of the top and bottom strips where Instagram puts its buttons. The mailbox picture never shows a sender’s name, and follows “hide the count”. An envelope’s picture shows only its outside, in front of its own firework; the name can be switched off. Letter text is never in a picture. Practice mailboxes say so instead of showing an address.

**Readable first.** White words need a solid dark backing, never bare polka dots. On coloured paper, use dark ink unless the paper is deep; on brown paper, always dark ink. Never grey something out by fading it. Paper stays paper on phones in dark mode: the page opts out of being repainted (`color-scheme` in globals.css and layout.tsx). Choices people should notice have a title and words, not only coloured dots.
