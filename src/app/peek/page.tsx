import type { Metadata } from 'next'; import { App } from '@/ui/App';
export const metadata: Metadata = { title: 'A sample mailbox', description: 'Ana and her letters are made up, to show you how Midnight Mail works.' };
export default function Page() { return <App route="peek" />; }
