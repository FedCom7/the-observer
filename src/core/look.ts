// How the app looks: the style (colours and type), how pages are laid out, and the pinned passions.
// Kept on this device; applied as attributes on <html>, which the stylesheet reads.
import { useSyncExternalStore } from 'react';
import { PASSION } from './passions';
import type { PassionId } from './types';

export const STYLES = [
  { id: 'control', name: 'Control room', note: 'The original: a dark operations wall, small type, one glance for everything.' },
  { id: 'daylight', name: 'Daylight', note: 'White cards on light grey, rounded corners, soft shadows. Easy to read in full sun.' },
  { id: 'gazette', name: 'Gazette', note: 'A printed newspaper: cream paper, serif headlines, thin rules instead of boxes.' },
  { id: 'hub', name: 'Stadium', note: 'Pitch black and cards everywhere: games split in the two teams\u2019 colours, a drawn card for every passion, big numbers.' },
] as const;
export const LAYOUTS = [
  { id: 'mosaic', name: 'Mosaic', note: 'The original: panels side by side, filling the screen.' },
  { id: 'reading', name: 'Reading', note: 'One column, larger type, one thing after the other.' },
  { id: 'compact', name: 'Compact', note: 'More columns, tighter panels, no explanatory text: the most on one screen.' },
] as const;
export type StyleId = (typeof STYLES)[number]['id'];
export type LayoutId = (typeof LAYOUTS)[number]['id'];
export interface Look { style: StyleId; layout: LayoutId; pins: PassionId[] }

const KEY = 'obs:look';
const DEFAULT: Look = { style: 'control', layout: 'mosaic', pins: ['milan', 'pats', 'texas', 'dodgers'] };
const BAR: Record<StyleId, string> = { control: '#06080b', daylight: '#f5f5f7', gazette: '#f5efe2', hub: '#000000' };
/** The styles on a light background */
const LIGHT: StyleId[] = ['daylight', 'gazette'];

function read(): Look {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Look>;
    return {
      style: STYLES.find(s => s.id === j.style)?.id ?? DEFAULT.style,
      layout: LAYOUTS.find(l => l.id === j.layout)?.id ?? DEFAULT.layout,
      pins: Array.isArray(j.pins) ? j.pins.filter(p => p in PASSION) : DEFAULT.pins,
    };
  } catch { return DEFAULT; }
}

let look = read();
const subs = new Set<() => void>();

export function applyLook() {
  const d = document.documentElement;
  d.dataset.style = look.style;
  d.dataset.layout = look.layout;
  // The page palette follows the system theme unless a light style is chosen
  if (look.style === 'control') delete d.dataset.theme; else d.dataset.theme = isLight() ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[look.style]);
}

export function setLook(p: Partial<Look>) {
  look = { ...look, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* storage blocked: it lasts until the page closes */ }
  applyLook();
  subs.forEach(f => f());
}
export const togglePin = (id: PassionId) => setLook({ pins: look.pins.includes(id) ? look.pins.filter(p => p !== id) : [...look.pins, id] });
export const useLook = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => look);
/** True when the current style has a light background (to pick the right version of a logo). */
export const isLight = () => LIGHT.includes(look.style);
/** The card style: games are drawn as tiles, sections open with a drawn banner, the home goes by chapters. */
export const useHub = () => useLook().style === 'hub';
/** Space between the cards of a page, in px (the columns are laid out by hand). */
export const pageGap = () => (look.style === 'hub' ? 14 : 8);
