/** What a page may ask of the rooftop, the envelope and the scrapbook, however they are made (today: src/three). */
import type { EnvelopeStyle, Hand, Letter, Shell } from './types'; import type { Page } from './pages'; import type { Look } from './mailbox';
export type View = 'mailbox' | 'close' | 'sky' | 'setup' | 'stack';
export type Bang = (kind: 'launch' | 'burst', power?: number, x?: number, shell?: string) => void;
export interface Shot { p: [number, number, number]; t: [number, number, number]; mail: number; bursts: { at: [number, number, number]; shell: Shell; color: string; r: number; age: number }[] }
export type Noise = 'paper' | 'page' | 'wax' | 'land' | 'tick' | 'chain' | 'lock' | 'slam' | 'suck';
/** The time capsule, standing in the night scene: an open chest, or a chained mailbox with a calendar beside it. */
export interface Vault { onNoise?: (n: Noise, gain?: number) => void; rest(s: 'empty' | 'sealed'): void; /** What goes in. */ load(l: Letter): Promise<void>; play(done: () => void): void; readonly seconds: number; unlock(done: () => void): void }
export interface Stage {
  /** Resolves when the first picture can be drawn. */ whenReady: Promise<void>; readonly active: boolean; /** Its own clock, in seconds. */ readonly time: number;
  onBang?: Bang; onLand?: () => void; /** A piece of paper was put down. */ onPiece?: () => void; onFrame?: (c: HTMLCanvasElement) => void;
  move(host: HTMLElement, o: { name: string; color: string; look: Look; letters: Letter[] }): void; setActive(on: boolean): void; dispose(): void; stop(): void;
  setName(n: string): void; setColor(c: string): void; /** Where it stands, its door, and what lies around it. */ setLook(l: Look): void; setLetters(ls: Letter[]): void;
  view(v: View, dur?: number): void; /** This many pixels at the bottom, or on the left, are covered by a panel: keep the mailbox out of them. */ room(px: number, side?: number): void; /** Fit the mailbox and its mail between two heights on the screen, to the right of `side`. */ between(top: number, bottom: number, most?: number, side?: number): void; ambient(rate: number): void; write(text: string | null, o?: { height?: number; y?: number; dur?: number }): void; volley(hex: string, shell: Shell, n?: number): void;
  playShow(cb: { headline: () => void; done: () => void }): void; readonly showSeconds: number; gather(done: () => void): void; untieAndOpen(done: () => void): void; tuck(done: () => void): void; beforeShow(): void; afterShow(): void;
  /** A few of them at once, for the picture of your year. */ salute(ls: Letter[]): void;
  photo(W: number, H: number, o: Shot): Promise<HTMLCanvasElement | null>;
  /** Clears the letters away and sets up the time capsule. It leaves by itself when the rooftop moves to another page. */ capsule(o: { ribbon: string; day: Date }): Promise<Vault | null>;
}
export interface Who { to: string; from: string; hand: Hand; ink: string }
export interface EnvelopeShow { onSound?: (s: 'paper' | 'wax' | 'page') => void; open(l: Letter, rect: { x: number; y: number; w: number; h: number }, done: () => void): void; hurry(): void; restyle(s: EnvelopeStyle, w: Who): void; nudge(): void; flip(back: boolean): void; send(done: () => void): void; dispose(): void }
/** Our own letter: a dark, restless envelope that goes off, then hangs in the air until it's asked who sent it. */
export interface Surprise extends Pick<EnvelopeShow, 'open' | 'hurry' | 'dispose' | 'onSound'> { onBang?: Bang; onPop?: () => void; /** Goes off. */ burst(done: () => void): void; /** Turns round once, and now says who it's from. */ name(front: HTMLCanvasElement, done: () => void): void }
export interface Book { playing: boolean; onTurn?: () => void; onPiece?: () => void; onReady?: (i: number, page: Page) => void; go(i: number): Promise<void>; dispose(): void }
export type MakeEnvelope = (c: HTMLCanvasElement, s: EnvelopeStyle, w: Who, o?: { cancelled?: boolean; reduced?: boolean }) => EnvelopeShow;
export type MakeSurprise = (c: HTMLCanvasElement, s: EnvelopeStyle, w: Who, o?: { reduced?: boolean }) => Surprise;
export type MakeBook = (c: HTMLCanvasElement, l: Letter, o?: { reduced?: boolean }) => Book;
