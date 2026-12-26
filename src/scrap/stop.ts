/** Stop motion. Everything moves the way a hand would move it: ten held pictures a second, and no two pictures quite in line. */
import gsap from 'gsap';
export const FPS = 10;
/** The same small nudge for the same piece in the same picture, from -1 to 1. */
export const nudge = (id: number, pose: number) => { const s = Math.sin(id * 127.1 + pose * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
interface Line { tl: gsap.core.Timeline; at: number; rate: number }
export class Shutter {
  /** Seconds since it started, always a whole number of pictures. */ time = 0; pose = 0;
  private real = 0; private lines = new Set<Line>();
  /** A timeline that only moves when a picture is taken. */
  line(o: gsap.TimelineVars = {}) { const tl = gsap.timeline({ ...o, paused: true }); this.lines.add({ tl, at: 0, rate: 1 }); return tl; }
  after(s: number, fn: () => void) { return this.line().call(fn, [], s); }
  hurry(tl: gsap.core.Timeline | undefined, rate: number) { for (const l of this.lines) if (l.tl === tl) l.rate = rate; }
  drop(tl?: gsap.core.Timeline) { if (!tl) return; tl.kill(); for (const l of this.lines) if (l.tl === tl) this.lines.delete(l); }
  clear() { for (const l of this.lines) l.tl.kill(); this.lines.clear(); }
  /** Lets time pass. True when a new picture is due. */
  tick(dt: number) {
    this.real += dt; const p = Math.floor(this.real * FPS + 1e-6); if (p === this.pose) return false; const step = (p - this.pose) / FPS; this.pose = p; this.time = p / FPS;
    for (const l of [...this.lines]) { if (!this.lines.has(l)) continue; l.at += step * l.rate; const end = l.tl.duration(); l.tl.time(Math.min(l.at, end)); if (l.at >= end && this.lines.has(l) && l.tl.duration() <= l.at) { this.lines.delete(l); l.tl.kill(); } } return true;
  }
  get busy() { return this.lines.size > 0; }
}
