import 'server-only'; import { ImageResponse } from 'next/og'; import { readFile } from 'node:fs/promises'; import { join } from 'node:path';
const size = { width: 1200, height: 630 };
/** The picture Messenger shows under a link: our real rooftop, with a note taped over the sky. */
export async function card(title: string, line: string) {
  const at = (f: string) => readFile(join(process.cwd(), 'src/assets', f)), [roof, bold, pen] = await Promise.all([at('rooftop.jpg'), at('familjen-700.woff'), at('kalam-400.woff')]);
  return new ImageResponse(<div style={{ display: 'flex', width: '100%', height: '100%', background: '#05070C' }}><img src={`data:image/jpeg;base64,${roof.toString('base64')}`} width={1200} height={630} style={{ position: 'absolute', top: 0, left: 0 }} />
    <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 64, top: 120, width: 560, padding: '46px 44px 40px', background: '#FBFAF5', color: '#1C1B22', transform: 'rotate(-1.6deg)' }}><div style={{ fontFamily: 'Familjen', fontSize: title.length > 18 ? 62 : 74, lineHeight: 1.02, letterSpacing: -2 }}>{title}</div><div style={{ fontFamily: 'Kalam', fontSize: 36, lineHeight: 1.3, marginTop: 18, color: '#2438A6' }}>{line}</div></div>
    <div style={{ position: 'absolute', left: 250, top: 96, width: 190, height: 50, background: '#E3A92B', opacity: 0.92, transform: 'rotate(-4deg)' }} /></div>, { ...size, headers: { 'Cache-Control': 'public, max-age=3600' }, fonts: [{ name: 'Familjen', data: bold, weight: 700 }, { name: 'Kalam', data: pen, weight: 400 }] });
}
