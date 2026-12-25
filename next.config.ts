import type { NextConfig } from 'next';
const dev = process.env.NODE_ENV === 'development';
// Photos and voice notes go straight from the phone to our private storage, so that one address is allowed.
const storage = (() => { try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin; } catch { return ''; } })();
// Only our own files may run or load. Pages are prebuilt, so inline scripts can't carry a one-time code.
const csp = [`default-src 'self'`, `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`, `style-src 'self' 'unsafe-inline'`, `connect-src 'self' blob: data: ${storage}`.trim(), `frame-src 'none'`, `img-src 'self' data: blob:`, `media-src 'self' data: blob:`, `font-src 'self' data:`, `worker-src 'self' blob:`, `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`].join('; ');
export default {
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: Object.entries({
    'Content-Security-Policy': csp, 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), payment=(), microphone=(self)', 'Cross-Origin-Opener-Policy': 'same-origin',
  }).map(([key, value]) => ({ key, value })) }],
} satisfies NextConfig;
