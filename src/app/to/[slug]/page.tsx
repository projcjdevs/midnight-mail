import type { Metadata } from 'next'; import { notFound } from 'next/navigation'; import { App } from '@/ui/App'; import { publicMailbox } from '@/lib/server/db';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const m = await publicMailbox((await params).slug); return m ? { title: `${m.name}’s mailbox`, description: `Write ${m.name} a letter. It stays sealed until midnight on New Year.`, robots: { index: false } } : { title: 'No mailbox here', robots: { index: false } }; }
export default async function Page({ params }: P) { const m = await publicMailbox((await params).slug); if (!m) notFound(); return <App key={m.slug} route="to" to={m} />; }
