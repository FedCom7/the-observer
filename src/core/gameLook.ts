import type { Side } from './types';

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const light = (h: string) => { const [r, g, b] = rgb(h); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const near = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 70; };
/** Darkened until white lettering reads on it. */
const dark = (h: string) => { let c = rgb(h); while ((c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 > 0.42) c = c.map(v => v * 0.9); return `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`; };

/** The background colours of two teams: each its own, the second's alternate when the two look alike. */
export function widgetInk(a?: Side, b?: Side): [string, string] {
  // A white or almost black first colour says little of a team: the other one is used if it is better
  const own = (s: Side | undefined, back: string) => { const c = s?.color, d = s?.alt; if (!c) return d ?? back; return (light(c) > 0.85 || light(c) < 0.06) && d && light(d) < 0.85 && light(d) > 0.06 ? d : c; };
  const x = dark(own(a, '#2b3a55'));
  let y = dark(own(b, '#55303a'));
  if (near(x, y)) { const z = b?.alt && dark(b.alt); y = z && !near(x, z) ? z : near(x, '#3c4350') ? '#6a4b2a' : '#3c4350'; }
  return [x, y];
}

/** The same for a tile, whose halves touch: two alike become a light and a dark one, rather than one without colour. */
export function tileInk(a?: Side, b?: Side): [string, string] {
  const [x, y] = widgetInk(a, b), [r, g, bl] = rgb(y);
  if (!b?.color || Math.max(r, g, bl) - Math.min(r, g, bl) > 30 || near(y, dark(b.color))) return [x, y];
  return [x, `#${rgb(dark(b.color)).map(v => Math.round(v * 0.5).toString(16).padStart(2, '0')).join('')}`];
}

/** "9:29 - 1st" reads "1st 9:29", as on a scoreboard. */
export const clockText = (c?: string) => (c ?? '').replace(/^(\d+:\d+|\d+\.\d+) - (.+)$/, '$2 $1');

/** A team colour for bars and lines: an almost black one is lifted until it shows on a dark card. */
export const chartInk = (h: string) => { let c = rgb(h); while ((c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255 < 0.27) c = c.map(v => v + (255 - v) * 0.12); return `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`; };
