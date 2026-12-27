/** Plays the files in public/sfx. Browsers only allow sound after a first tap, so everything waits for that. */
const BASE = process.env.NEXT_PUBLIC_SFX ?? '/sfx/';
export type Sfx = 'boom1' | 'boom2' | 'boom3' | 'crackle' | 'launch' | 'page' | 'paper' | 'wax' | 'land' | 'tick' | 'chain' | 'lock' | 'slam' | 'suck';
export type Scene = 'roof' | 'count' | 'show' | 'table' | 'off';
type Bed = 'night' | 'auld-lang-syne';
let ctx: AudioContext | null = null, master: GainNode, on = true, scene: Scene = 'off', hushed = false; const buf = new Map<string, Promise<AudioBuffer | null>>(), beds: Partial<Record<Bed, GainNode>> = {};
const LEVEL: Record<Scene, Record<Bed, number>> = { roof: { night: 0.5, 'auld-lang-syne': 0.36 }, count: { night: 0.6, 'auld-lang-syne': 0 }, show: { night: 0.35, 'auld-lang-syne': 0 }, table: { night: 0.09, 'auld-lang-syne': 0.42 }, off: { night: 0, 'auld-lang-syne': 0 } };
let taping = false, woke = -1e9, waking = false;
/** The tap that starts the sound may land on the speaker button. That one shouldn’t switch it straight off again. */
export const justWoke = () => performance.now() - woke < 700;
/** iPhones treat web sound like a ringtone and mute it with the side switch. Saying "playback" makes it act like a video. With our sound off, hand the speaker back. */
const claim = () => { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) try { s.type = taping ? 'play-and-record' : on ? 'playback' : 'ambient'; } catch { /* an older iPhone: it follows the switch */ } };
export function audio() { if (!ctx) { claim(); ctx = new AudioContext(); const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.attack.value = 0.004; c.release.value = 0.3; master = ctx.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(c).connect(ctx.destination); } if (ctx.state !== 'running') /* iPhones also say "interrupted", after a call */ void ctx.resume().catch(() => {}); return ctx; }
function load(n: string) { let p = buf.get(n); if (!p) { p = fetch(`${BASE}${n}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then((b) => audio().decodeAudioData(b)).catch(() => { buf.delete(n); return null; }); buf.set(n, p); // no signal just now: the next tap tries again
  } return p; }
export function sfx(n: Sfx, o: { gain?: number; rate?: number; delay?: number; pan?: number; max?: number } = {}) { if (!ctx || !on || ctx.state !== 'running') return; const a = ctx, due = a.currentTime + (o.delay ?? 0); void load(n).then((b) => { if (!b || a.currentTime - due > 0.35) return; const s = a.createBufferSource(), g = a.createGain(), p = a.createStereoPanner(); s.buffer = b; s.playbackRate.value = (o.rate ?? 1) * (0.95 + Math.random() * 0.1); g.gain.value = o.gain ?? 0.6; p.pan.value = Math.max(-0.8, Math.min(0.8, o.pan ?? 0)); s.connect(g).connect(p).connect(master); s.start(Math.max(due, a.currentTime)); }); }
/** Fetches sounds that only one page uses, before they're needed. */
export const ready = (...n: Sfx[]) => { if (ctx) for (const x of n) void load(x); };
/** Light reaches you before the sound does. */
export function bang(kind: 'launch' | 'burst', power = 1, x = 0, shell?: string) { if (kind === 'launch') return sfx('launch', { gain: 0.2, pan: x }); sfx((['boom1', 'boom2', 'boom3'] as const)[Math.floor(Math.random() * 3)], { gain: 0.62 * power, delay: 0.24, pan: x, rate: 1.12 - power * 0.12 }); if (shell === 'crackle' || shell === 'willow' || shell === 'palm') sfx('crackle', { gain: shell === 'crackle' ? 0.5 : 0.2, delay: 0.75, pan: x }); }
function bed(n: Bed) { const a = audio(); void load(n).then((b) => { if (!b || beds[n]) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; if (n === 'night') { /* mostly bass, which small phone speakers can't play: lift the part they can */ const f = a.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 700; f.gain.value = 12; s.connect(f).connect(g).connect(master); } else s.connect(g).connect(master); s.start(); beds[n] = g; mix(); }); }
function mix() { if (!ctx) return; for (const n of Object.keys(beds) as Bed[]) beds[n]!.gain.setTargetAtTime(LEVEL[scene][n] * (hushed ? 0.12 : 1), ctx.currentTime, 0.9); }
export function setScene(s: Scene) { scene = s; mix(); }
export function hush(v: boolean) { hushed = v; mix(); }
export function setSound(v: boolean) { on = v; if (ctx) claim(); if (ctx) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.08); }
/** Around recording a voice note: iPhones refuse the microphone while the page is set to only play sound. */
export function mic(v: boolean) { taping = v; if (ctx || v) claim(); }
/** Call from every tap or key press: the first starts the sound, later ones bring it back if the phone paused it. */
export function unlock() { if (ctx?.state === 'running') waking = false; else if (!waking) { waking = true; woke = performance.now(); } try { audio(); } catch { return; } bed('night'); bed('auld-lang-syne'); for (const n of ['boom1', 'boom2', 'boom3', 'launch', 'crackle', 'paper', 'page', 'land', 'tick', 'wax']) void load(n); }
export function pauseAll(v: boolean) { if (!ctx) return; void (v ? ctx.suspend() : ctx.resume()).catch(() => {}); }
/** Stand-in for the sample letters, which have no real recording: a few notes on the music box. */
export function sampleTune() { const a = audio(), out = a.createGain(); out.gain.value = 0.2; out.connect(master); [0, 0, 4, 7, 9, 7, 4, 4, 0, 2, 0, 2, 4, 0, -3, -5, 0].forEach((s, i) => { const t = a.currentTime + 0.05 + i * 0.5; for (const [m, v, d] of [[2, 1, 1.4], [4.01, 0.2, 0.7], [10.8, 0.06, 0.15]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 349.2 * Math.pow(2, s / 12) * m * 0.5; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.1); } }); return { stop: () => { out.gain.setTargetAtTime(0, a.currentTime, 0.05); setTimeout(() => out.disconnect(), 300); } }; }
