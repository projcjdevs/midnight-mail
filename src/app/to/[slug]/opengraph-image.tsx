import { card } from '@/lib/server/card'; import { publicMailbox } from '@/lib/server/db';
export const alt = 'A mailbox on a rooftop at night', size = { width: 1200, height: 630 }, contentType = 'image/png', dynamic = 'force-dynamic';
export default async function Image({ params }: { params: Promise<{ slug: string }> }) { const m = await publicMailbox((await params).slug); return m ? card(`${m.name}’s mailbox`, `Write ${m.name} a letter. It stays sealed until midnight on New Year.`) : card('Midnight Mail', 'Letters that wait for midnight on New Year.'); }
