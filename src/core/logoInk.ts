// A team's colour when the source does not give it: the strongest colour of its crest, read once and kept on this device.
import { useSyncExternalStore } from 'react';
import type { Side } from './types';

const KEY = 'obs:ink';
let known: Record<string, string> = {};
try { known = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* storage blocked */ }
const asked = new Set<string>(), subs = new Set<() => void>();
let version = 0, queued = false;

/** Crests from ESPN's image server, small enough to be read quickly. */
const small = (logo: string) => { const m = logo.match(/^https:\/\/a\.espncdn\.com(\/i\/teamlogos\/[^?]+)/); return m ? `https://a.espncdn.com/combiner/i?img=${m[1].replace('500-dark', '500')}&w=40&h=40` : null; };

function read(img: HTMLImageElement): string | null {
  const c = document.createElement('canvas');
  c.width = c.height = 40;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(img, 0, 0, 40, 40);
  const px = g.getImageData(0, 0, 40, 40).data, bins = new Map<number, [n: number, r: number, g: number, b: number]>();
  for (let i = 0; i < px.length; i += 4) {
    const [r, gr, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]], hi = Math.max(r, gr, b), lo = Math.min(r, gr, b);
    if (a < 200 || hi - lo < 40) continue;
    const k = (r >> 5) * 64 + (gr >> 5) * 8 + (b >> 5), x = bins.get(k) ?? [0, 0, 0, 0];
    bins.set(k, [x[0] + 1, x[1] + r, x[2] + gr, x[3] + b]);
  }
  const top = [...bins.values()].sort((a, b) => b[0] - a[0])[0];
  // Black and white crests have no colour of their own
  return top && top[0] > 20 ? `#${[1, 2, 3].map(i => Math.round(top[i] / top[0]).toString(16).padStart(2, '0')).join('')}` : '#3c4350';
}

function ask(logo: string) {
  const src = small(logo);
  if (!src || asked.has(logo)) return;
  asked.add(logo);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try { const c = read(img); if (c) known[logo] = c; } catch { return; }
    if (queued) return;
    queued = true;
    // Many crests arrive together: one redraw for all
    setTimeout(() => { queued = false; version++; try { localStorage.setItem(KEY, JSON.stringify(known)); } catch { /* storage blocked */ } subs.forEach(f => f()); }, 120);
  };
  img.src = src;
}

/** The two sides with a colour each, as soon as it is known. */
export function useInks(a?: Side, b?: Side): [Side | undefined, Side | undefined] {
  useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => version);
  const fill = (s?: Side) => { if (!s || s.color || !s.logo) return s; const c = known[s.logo]; if (!c) ask(s.logo); return c ? { ...s, color: c } : s; };
  return [fill(a), fill(b)];
}
