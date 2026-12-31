import type { Keepsake } from './keepsake';
export type Pattern = 'sampaguita' | 'banig' | 'gingham' | 'kraft' | 'airmail' | 'night';
export type StampArt = '2026' | 'firework' | 'moon' | 'heart';
export type Hand = 'kalam' | 'nanum' | 'aurore' | 'gaegu';
export type Shell = 'peony' | 'chrysanthemum' | 'willow' | 'palm' | 'ring' | 'crackle' | 'heart';
export type SlideType = 'num' | 'photo' | 'moment' | 'song' | 'top3' | 'months' | 'word' | 'thanks' | 'joke' | 'wish';
export interface Slide { type: SlideType; a: string; b?: string; c?: string; d?: string; photo?: string }
export interface EnvelopeStyle { color: string; pattern: Pattern; stamp: StampArt; stampColor: string }
export interface Letter {
  id: string;
  /** Free text, up to 36 characters: a name, or "your SHS friend". Always write it after the word "from"; never add 's. */
  from: string;
  to: string; greeting: string; message: string; signoff: string; hand: Hand; ink: string;
  /** Finger drawing, as SVG path data in a 300 by 150 box. */
  doodle?: string;
  photo?: string; caption?: string; intro: string; slides: Slide[]; voice?: string; voiceSeconds?: number;
  closing: string; style: EnvelopeStyle; shell: Shell; receivedAt: string; self?: boolean; sample?: boolean;
  /** The inside has arrived from the server. */ full?: boolean; /** …but one of its photos, or the voice note, didn't. */ missing?: boolean;
  /** This letter is a whole scrapbook of its own. Its `packs` are addresses in this page, like `photo`. */ keep?: Keepsake;
}
/** Who signed it. A letter to yourself from before midnight has its own words; a time capsule carries the month it was written. */
export const signed = (l: Pick<Letter, 'from' | 'self'>) => (l.self && !l.from.startsWith('me, ') ? 'me, December 2026' : l.from);
export const SHELLS: Shell[] = ['peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'crackle'];
export const HANDS: Record<Hand, { name: string; family: string; size: number }> = {
  kalam: { name: 'Neat', family: 'Kalam', size: 18 }, nanum: { name: 'Quick', family: '"Nanum Pen Script"', size: 25 }, aurore: { name: 'Cursive', family: '"La Belle Aurore"', size: 23 }, gaegu: { name: 'Round', family: 'Gaegu', size: 21 },
};
export const INKS = ['#2438A6', '#1C1B22', '#8A1F3D', '#1D5B45'];
