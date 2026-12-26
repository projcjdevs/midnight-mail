/** Browsers built into chat apps. Google refuses to sign anyone in there, and that's where our links get tapped. Used by the server and the page, so both agree. */
const APPS: [RegExp, string][] = [[/MessengerForiOS|MessengerLite|Orca-Android|\bMESSENGER\b/i, 'Messenger'], [/Instagram/i, 'Instagram'], [/Barcelona/i, 'Threads'], [/musical_ly|BytedanceWebview|TikTok|\btrill_/i, 'TikTok'], [/FBAN|FBAV|FB_IAB/i, 'Facebook'], [/Snapchat/i, 'Snapchat'], [/\bLine\//i, 'LINE'], [/Twitter/i, 'X'], [/Viber/i, 'Viber'], [/MicroMessenger/i, 'WeChat'], [/LinkedInApp/i, 'LinkedIn'], [/Pinterest\//i, 'Pinterest'], [/; wv\)/, 'this app']];
/** The app this page is trapped in, or null in a real browser. */
export const insideApp = (ua: string) => APPS.find(([r]) => r.test(ua))?.[1] ?? null;
/** Android lets a link ask for the phone's own browser. If nothing answers, the same page just opens here again. */
export const outside = (url: string) => { const u = new URL(url); return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url=${encodeURIComponent(u.href)};end`; };
