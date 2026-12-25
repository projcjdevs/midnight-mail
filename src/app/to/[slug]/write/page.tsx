import type { Metadata } from 'next'; import { notFound, redirect } from 'next/navigation'; import { App } from '@/ui/App'; import { publicMailbox } from '@/lib/server/db';
export const dynamic = 'force-dynamic';
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const m = await publicMailbox((await params).slug); return { title: m ? `Write ${m.name} a letter` : 'No mailbox here', robots: { index: false } }; }
/** `?me` is the owner writing to themselves. It only counts if the server agrees when the letter is sent. */
export default async function Page({ params, searchParams }: P) { const m = await publicMailbox((await params).slug); if (!m) notFound(); if (!m.accepting) redirect(`/to/${m.slug}`); return <App key={m.slug} route="write" to={m} me={'me' in (await searchParams)} />; }
