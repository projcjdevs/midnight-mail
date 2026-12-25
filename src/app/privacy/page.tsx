import type { Metadata } from 'next'; import Link from 'next/link'; import { Scrap } from '@/ui/Paper';
export const metadata: Metadata = { title: 'Privacy', description: 'What Midnight Mail keeps, who can see it, and how to delete it.' };
export default function Privacy() {
  return <main className="indoors"><div className="write"><header><h1>What we keep</h1></header><Scrap seed={18} rot={-0.3} tape="#E3A92B"><div className="plain">
    <p>Midnight Mail is a small free project. No ads, no trackers, and nothing is sold or shared for marketing.</p>
    <h2>If you put up a mailbox</h2><p>You sign in with Google. We get your name, email address and profile picture link from Google, and use them only to know the mailbox is yours. We also keep the name and colour on the mailbox, your settings, and your timezone, so it opens at your midnight. Supabase, which runs our sign-in, also records the network address you signed in from, for security.</p>
    <h2>If you write a letter</h2><p>You don’t need an account. We keep what you put in the letter: your words, the name you sign with, drawings, photos and voice note. To stop spam we may also keep a scrambled code made from your network address, never the address itself.</p>
    <h2>Who can see it</h2><p>People with a mailbox’s link see its name, its colour, a few envelope designs, and how many letters are waiting unless the owner hides that. They never see who wrote.</p><p>The owner sees the outside of each envelope, including who it’s from. The letter inside stays locked until midnight. After that, only the owner can open it here.</p>
    <h2>Where it lives</h2><p>The site runs on Vercel and everything is stored with Supabase, in Singapore. Both handle it only to run Midnight Mail.</p>
    <h2>In your browser</h2><p>A cookie keeps mailbox owners signed in. Another one lasts half an hour while you sign in, and holds only a random number. Your sound setting and an unfinished letter or mailbox are remembered on your own phone.</p>
    <h2>Deleting it</h2><p>Open your mailbox, press “more”, then “Delete my mailbox”. That removes your account with us, the mailbox, and every letter in it, straight away. Supabase’s security logs can take longer to clear.</p></div></Scrap><Link className="btn" href="/">Go to the front page</Link></div></main>;
}
