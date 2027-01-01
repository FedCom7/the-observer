// A small card that opens over anything on a page: on hover with a mouse, pinned with a click, a tap
// or Enter, as a panel at the foot of the screen on a phone. One at a time, drawn by PeekHost.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

interface Open { at: Element; body: ReactNode; label: string; pinned: boolean; keys: boolean }
let shown: Open | null = null, timer = 0;
const subs = new Set<() => void>();
const set = (o: Open | null) => { clearTimeout(timer); if (o === shown) return; shown = o; subs.forEach(f => f()); };
const later = (ms: number, f: () => void) => { clearTimeout(timer); timer = window.setTimeout(f, ms); };
const leave = () => { if (shown?.pinned) return; later(180, () => { if (!shown?.pinned) set(null); }); };
export const closePeek = () => set(null);

/**
 * The attributes that make an element open a card. `door`: the element already leads somewhere, so a click
 * keeps doing that and the card only shows on hover.
 */
export function peek(label: string, body: () => ReactNode, door = false) {
  const hover = {
    'data-peek': '',
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType !== 'mouse' || shown?.pinned) return; const at = e.currentTarget; later(shown ? 60 : 160, () => { if (at.isConnected) set({ at, body: body(), label, pinned: false, keys: false }); }); },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') leave(); },
  };
  if (door) return hover;
  const pin = (at: Element, keys: boolean) => set(shown?.pinned && shown.at === at ? null : { at, body: body(), label, pinned: true, keys });
  return {
    ...hover, tabIndex: 0, 'aria-haspopup': 'dialog' as const,
    onClick: (e: MouseEvent) => { e.stopPropagation(); pin(e.currentTarget, false); },
    onKeyDown: (e: KeyboardEvent) => { if ((e.key !== 'Enter' && e.key !== ' ') || e.target !== e.currentTarget) return; e.preventDefault(); e.stopPropagation(); pin(e.currentTarget, true); },
  };
}

const PHONE = '(max-width: 720px)';

export function PeekHost() {
  const o = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => shown);
  const ref = useRef<HTMLDivElement>(null), loc = useLocation();
  useEffect(() => { set(null); }, [loc]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!o || !el) return;
    const place = () => {
      if (matchMedia(PHONE).matches) { el.style.left = el.style.top = ''; return; }
      const r = o.at.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = innerHeight, gap = 8;
      const fit = (v: number, size: number, max: number) => Math.max(gap, Math.min(v, max - size - gap));
      let x: number, y: number;
      // Small things open downwards; a row opens at its side, so the rows around it stay in sight
      if (r.width < 120 || (r.right + gap + w > W && r.left - gap - w < 0)) { x = fit(r.left, w, W); y = r.bottom + gap + h <= H || r.top < h + gap * 2 ? fit(r.bottom + gap, h, H) : r.top - gap - h; }
      else { x = r.right + gap + w <= W ? r.right + gap : r.left - gap - w; y = fit(r.top - 12, h, H); }
      el.style.left = `${x}px`; el.style.top = `${y}px`;
    };
    place();
    const ro = new ResizeObserver(() => requestAnimationFrame(place));
    ro.observe(el);
    if (o.keys) el.focus({ preventScroll: true });
    const close = (back: boolean) => { set(null); if (back && o.keys) (o.at as HTMLElement).focus?.({ preventScroll: true }); };
    const key = (e: globalThis.KeyboardEvent) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); close(true); };
    const down = (e: globalThis.PointerEvent) => { const t = e.target as Node; if (!el.contains(t) && !o.at.contains(t)) close(false); };
    // The card goes when what it belongs to has moved away, not for a nudge of the page
    const from = o.at.getBoundingClientRect();
    const scroll = () => { const r = o.at.getBoundingClientRect(); if (!matchMedia(PHONE).matches && Math.hypot(r.left - from.left, r.top - from.top) > 40) close(false); };
    window.addEventListener('keydown', key, true);
    document.addEventListener('pointerdown', down, true);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', place);
    return () => { ro.disconnect(); window.removeEventListener('keydown', key, true); document.removeEventListener('pointerdown', down, true); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', place); };
  }, [o]);

  if (!o) return null;
  return (
    <>
      {o.pinned && <div className="pk-back" />}
      <div className={`pk${o.pinned ? ' pinned' : ''}`} ref={ref} role="dialog" aria-label={o.label} tabIndex={-1}
        onPointerEnter={() => clearTimeout(timer)} onPointerLeave={e => { if (e.pointerType === 'mouse') leave(); }}>
        {o.pinned && <button className="pk-x" aria-label="Close" onClick={closePeek}>×</button>}
        {o.body}
      </div>
    </>
  );
}
