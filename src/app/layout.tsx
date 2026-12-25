import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/familjen-grotesk/wght.css'; import '@fontsource/kalam/latin-400.css'; import '@fontsource/nanum-pen-script/latin-400.css'; import '@fontsource/la-belle-aurore/latin-400.css'; import './hands.css'; import './globals.css';
export const metadata: Metadata = { metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'), title: { default: 'Midnight Mail', template: '%s | Midnight Mail' }, description: 'Letters that wait for midnight on New Year, then go off as your own fireworks.', openGraph: { siteName: 'Midnight Mail', type: 'website' }, twitter: { card: 'summary_large_image' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#05070c' };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
