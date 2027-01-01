// A page without holes: the cards go into columns that always end on the same line.
// Some cards have a fixed place, the others go wherever they balance the columns best, and the
// space left is filled: more rows in the lists, taller charts, lists that open up. Tables and other full-width cards close the page.
import { useLayoutEffect, useRef } from 'react';
import { pageGap } from '../core/look';

const ROW = 4;
/** Below this a column is too narrow for a chart with its labels on the side (`data-wide`) */
const WIDE = 400;

/** `data-first` on a card: always at the top of the first column. `data-phased="n"` on a page's phase card: the first n cards of the page open the columns, one each;
 *  `data-keep` more follow in their order, and the rest (history, what can wait) goes where it fills the columns best. */

/** Which column a card belongs to, with 4, 3 and 2 columns; no entry (or null) = wherever it fits best. */
export type Pins = [selector: string, lanes: [number | null, number | null, number | null]][];
export interface LanePlan { when: string; pins: Pins; tracks: Record<number, string> }

const equal = (n: number) => `repeat(${n}, minmax(0, 1fr))`;

/** Tries every column for the free cards and keeps the shortest page (then the most even one). */
function spread(base: number[], free: { h: number; ok: number[] }[]): number[] {
  let best: number[] = [], top = Infinity, even = Infinity;
  const h = [...base], pick: number[] = [], EXACT = 9;
  // Many cards: the tallest go one by one to the shortest column, the last nine are tried every way
  const early = Math.max(0, free.length - EXACT);
  for (let i = 0; i < early; i++) { const l = free[i].ok.reduce((a, b) => (h[b] < h[a] ? b : a)); h[l] += free[i].h; pick[i] = l; }
  const go = (i: number) => {
    if (Math.max(...h) > top) return;
    if (i === free.length) {
      const m = Math.max(...h), e = h.reduce((a, x) => a + (m - x) ** 2, 0);
      if (m < top || e < even) { top = m; even = e; best = [...pick]; }
      return;
    }
    for (const l of free[i].ok) { h[l] += free[i].h; pick[i] = l; go(i + 1); h[l] -= free[i].h; }
  };
  go(early);
  return best;
}

export function useLanes(on: boolean, plan: LanePlan) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const place = new Map<HTMLElement, number>();
    let sig = '', gap = 0, tries = 0, frame = 0, count = 0;
    const cards = () => [...el.querySelectorAll<HTMLElement>('.ocard, .s-hero')].filter(x => !x.parentElement?.closest('.ocard') && getComputedStyle(x).display !== 'none');
    const GAP = pageGap();
    const isFull = (x: HTMLElement) => x.matches('.s-hero, nav, [data-full]') || Boolean(x.querySelector('.rs-grid, table.otable th:nth-child(8)'));
    /** Height without what its charts have already grown */
    const natural = (x: HTMLElement) => x.getBoundingClientRect().height - [...x.querySelectorAll<HTMLElement>('[data-grow]')].reduce((a, c) => a + (Number(c.dataset.grow) || 0), 0);
    const span = (x: HTMLElement) => Math.ceil((natural(x) + GAP) / ROW);
    /** Tells the charts of a card how much taller to draw */
    const grow = (x: HTMLElement, px: number) => { const v = String(Math.max(0, Math.floor(px / Math.max(1, x.querySelectorAll('[data-grow]').length)))); if ((x.dataset.extra ?? '0') !== v) { x.dataset.extra = v; x.dispatchEvent(new Event('lanes')); } };

    const arrange = () => {
      const list = cards();
      list.forEach(x => { x.style.minHeight = ''; });
      el.querySelectorAll('[data-on]').forEach(x => x.removeAttribute('data-on'));
      // Phone and the "reading" layout are a plain column
      if (getComputedStyle(el).display !== 'grid') { list.forEach(x => { x.style.gridColumn = x.style.gridRow = ''; grow(x, 0); }); el.style.gridTemplateColumns = ''; return; }
      const W = el.clientWidth, custom = Boolean(el.querySelector(plan.when));
      const most = W < 690 ? 1 : custom ? (W >= 1350 ? 4 : W >= 1000 ? 3 : 2) : W >= 2000 ? 4 : W >= 1250 ? 3 : 2;
      const first = list.findIndex(x => !isFull(x));
      const head = first < 0 ? list : list.slice(0, first), rest = first < 0 ? [] : list.slice(first);
      const body = rest.filter(x => !isFull(x)), foot = rest.filter(isFull);
      [...head, ...foot].forEach(x => { x.style.gridColumn = '1 / -1'; });

      const phased = custom ? null : el.querySelector<HTMLElement>('[data-phased]'), opening = Number(phased?.dataset.phased ?? 0), keep = Number(phased?.dataset.keep ?? 0);
      const pin = (x: HTMLElement, n: number) => { if (!phased && !custom && x.matches('[data-first]')) return 0; if (!custom || n < 2) return null; const p = plan.pins.find(([s]) => x.matches(s)); return p ? p[1][4 - n] : null; };
      const columns = (n: number) => { el.style.gridTemplateColumns = custom && plan.tracks[n] ? plan.tracks[n] : equal(n); };
      const put = (x: HTMLElement, l: number) => { place.set(x, l); x.style.gridColumn = String(l + 1); };
      const totals = (n: number) => { const t = Array<number>(n).fill(0); body.forEach(x => { t[place.get(x)!] += span(x); }); return t; };
      /** How much of the page would be empty */
      const waste = (t: number[]) => { const m = Math.max(1, ...t); return 1 - t.reduce((a, b) => a + b, 0) / (m * t.length); };
      const solve = (n: number): number => {
        if (!phased || n < 2) return fill(n, 0);
        // The order of the moment as far as it goes, as long as the page stays full
        const tried = [...new Set([keep, opening, Math.min(n, opening)])].map(k => [k, fill(n, k)] as const);
        const best = tried.find(t => t[1] < 0.06) ?? tried.reduce((a, b) => (b[1] < a[1] ? b : a));
        return fill(n, best[0]);
      };
      const fill = (n: number, inOrder: number) => {
        columns(n);
        const tracks = getComputedStyle(el).gridTemplateColumns.split(' ').map(parseFloat);
        const all = tracks.map((_, i) => i), wide = all.filter(i => tracks[i] >= WIDE);
        const base = all.map(() => 0), free: { x: HTMLElement; h: number; ok: number[] }[] = [];
        body.forEach((x, i) => {
          // One card for each column, then always the shortest
          const p = i < inOrder ? (i < n ? i : base.indexOf(Math.min(...base))) : pin(x, n), ok = p != null ? [p] : x.matches('[data-wide]') && wide.length ? wide : all;
          put(x, ok[0]);
          if (ok.length === 1) base[ok[0]] += span(x); else free.push({ x, h: span(x), ok });
        });
        // The tallest first: the search gives up earlier on the bad roads
        free.sort((a, b) => b.h - a.h);
        spread(base, free).forEach((l, i) => put(free[i].x, l));
        return waste(totals(n));
      };

      const s = `${most}|${Math.round(W / 40)}|${body.length}|${phased?.dataset.order ?? ''}`;
      if (s !== sig) { sig = s; gap = Infinity; tries = 0; }
      const kept = gap !== Infinity && body.every(x => place.has(x));
      if (kept) { columns(count); body.forEach(x => put(x, place.get(x)!)); }
      if (body.length && (!kept || (tries < 8 && waste(totals(count)) > gap + 0.02))) {
        tries++;
        // A page with few cards may be more even with fewer columns
        const options = custom ? [most] : Array.from({ length: Math.max(1, most - 1) }, (_, i) => most - i);
        const tried: [number, number][] = [];
        for (const n of options) { tried.push([n, solve(n)]); if (tried[tried.length - 1][1] < 0.05) break; }
        const [n, w] = tried.reduce((a, b) => (b[1] < a[1] - 0.02 ? b : a));
        if (tried[tried.length - 1][0] !== n) solve(n);
        count = n; gap = w;
      }

      let row = 1;
      const full = (x: HTMLElement) => { const k = span(x); x.style.gridRow = `${row} / span ${k}`; row += k; };
      head.forEach(full);
      const end = body.length ? Math.max(...totals(count)) : 0;
      for (let l = 0; l < count && body.length; l++) {
        const mine = body.filter(x => place.get(x) === l);
        const sum = () => mine.reduce((a, x) => a + span(x), 0);
        // First the lists show more rows, then the few pixels left are shared
        const lists = mine.map(x => [...x.querySelectorAll('[data-more]')]).filter(r => r.length);
        while (lists.length) {
          for (const r of [...lists]) {
            const next = r.shift();
            next?.setAttribute('data-on', '');
            if (next && sum() > end) { next.removeAttribute('data-on'); r.length = 0; }
            if (!r.length) lists.splice(lists.indexOf(r), 1);
          }
        }
        const spans = mine.map(span), size = mine.map(natural), charts = mine.map(x => Boolean(x.querySelector('[data-grow]')));
        let extra = end - spans.reduce((a, b) => a + b, 0), at = row;
        // Charts grow first (up to half their card), then the lists open up; short notes keep their size
        const give = (to: number[], most: (i: number) => number) => to.forEach((i, k) => { const more = Math.min(most(i), Math.ceil(extra / (to.length - k))); extra -= more; spans[i] += more; });
        const which = (f: (x: HTMLElement, i: number) => boolean) => mine.flatMap((x, i) => (f(x, i) ? [i] : []));
        give(which((_, i) => charts[i]), i => Math.floor(spans[i] / 2));
        const open = which((x, i) => !charts[i] && !x.matches('[data-fixed]'));
        give(open.length ? open : mine.map((_, i) => i), () => Infinity);
        mine.forEach((x, i) => {
          const h = spans[i] * ROW - GAP;
          x.style.gridRow = `${at} / span ${spans[i]}`; x.style.minHeight = `${h}px`; at += spans[i];
          if (charts[i]) grow(x, h - size[i]);
        });
      }
      row += end;
      foot.forEach(full);
    };

    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(arrange); };
    const ro = new ResizeObserver(later);
    const watch = () => { ro.observe(el); cards().forEach(x => ro.observe(x)); };
    arrange(); watch();
    const mo = new MutationObserver(() => { tries = 0; watch(); later(); });
    mo.observe(el, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(frame); ro.disconnect(); mo.disconnect(); };
  }, [on, plan]);
  return ref;
}
