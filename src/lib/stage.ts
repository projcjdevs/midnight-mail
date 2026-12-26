/** What a page may ask of the rooftop, the envelope and the scrapbook, whichever way they are made: in 3D (src/three) or cut from paper (src/scrap). */
import type { EnvelopeStyle, Hand, Letter, Shell } from './types'; import type { Page } from './pages';
export type View = 'mailbox' | 'close' | 'sky' | 'setup' | 'stack';
export type Bang = (kind: 'launch' | 'burst', power?: number, x?: number, shell?: string) => void;
export interface Shot { p: [number, number, number]; t: [number, number, number]; mail: number; bursts: { at: [number, number, number]; shell: Shell; color: string; r: number; age: number }[] }
export interface Stage {
  /** Resolves when the first picture can be drawn. */ whenReady: Promise<void>; readonly active: boolean; /** Its own clock, in seconds. */ readonly time: number;
  onBang?: Bang; onLand?: () => void; /** A piece of paper was put down. */ onPiece?: () => void; onFrame?: (c: HTMLCanvasElement) => void;
  move(host: HTMLElement, o: { name: string; color: string; letters: Letter[] }): void; setActive(on: boolean): void; dispose(): void; stop(): void;
  setName(n: string): void; setColor(c: string): void; setLetters(ls: Letter[]): void;
  view(v: View, dur?: number): void; ambient(rate: number): void; clock(left: number): void; write(text: string | null, o?: { height?: number; y?: number; dur?: number }): void; volley(hex: string, shell: Shell, n?: number): void;
  playShow(cb: { headline: () => void; done: () => void }): void; readonly showSeconds: number; gather(done: () => void): void; untieAndOpen(done: () => void): void; tuck(done: () => void): void; beforeShow(): void; afterShow(): void;
  /** After midnight: the fireworks these letters became. Does nothing where fireworks burn out. */ keepsake(ls: Letter[]): void;
  /** A few of them at once, for the picture of your year. */ salute(ls: Letter[]): void;
  photo(W: number, H: number, o: Shot): Promise<HTMLCanvasElement | null>;
  /** The whole page with every firework on it. Only where fireworks stay. */ whole?(W: number, H: number, ls: Letter[]): Promise<HTMLCanvasElement | null>;
}
export interface Who { to: string; from: string; hand: Hand; ink: string }
export interface EnvelopeShow { onSound?: (s: 'paper' | 'wax' | 'page') => void; open(l: Letter, rect: { x: number; y: number; w: number; h: number }, done: () => void): void; hurry(): void; restyle(s: EnvelopeStyle, w: Who): void; nudge(): void; flip(back: boolean): void; send(done: () => void): void; dispose(): void }
export interface Book { playing: boolean; onTurn?: () => void; onPiece?: () => void; onReady?: (i: number, page: Page) => void; go(i: number): Promise<void>; dispose(): void }
export type MakeEnvelope = (c: HTMLCanvasElement, s: EnvelopeStyle, w: Who, o?: { cancelled?: boolean; reduced?: boolean }) => EnvelopeShow;
export type MakeBook = (c: HTMLCanvasElement, l: Letter, o?: { reduced?: boolean }) => Book;
