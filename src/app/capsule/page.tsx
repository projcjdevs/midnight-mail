import type { Metadata } from 'next'; import { App } from '@/ui/App';
export const metadata: Metadata = { title: 'My time capsule', robots: { index: false } };
export default function Page() { return <App route="capsule" />; }
