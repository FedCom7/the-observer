import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CATS, PASSIONS, catColor } from '../core/passions';
import { useData } from '../core/store';
import { HOUR } from '../core/time';
import type { CatId, ObsEvent, PassionId } from '../core/types';

/**
 * Phones only: a floating glass bar at the thumb (Home, Live wall, Center, Passions) in place of the chip rail.
 * "Passions" opens a sheet with all of them by category, the 72 h count and the feeds status.
 */
// Where the lens was: each page draws its own bar, so the new one starts there and slides on
let lensAt: number | null = null;

export function MobileNav({ live, open, active, wall, center }: { live: ObsEvent[]; open: (p: PassionId) => void; active?: PassionId; wall?: boolean; center?: boolean }) {
  const nav = useNavigate();
  const { events, status, now } = useData();
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    if (!sheet) return;
    // On document, so Escape closes the sheet without also going back home (a window listener)
    const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); setSheet(false); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [sheet]);

  const tab = sheet || active ? 3 : wall ? 1 : center ? 2 : 0;
  const [lens, setLens] = useState(lensAt ?? tab);
  useEffect(() => {
    lensAt = tab;
    const id = requestAnimationFrame(() => setLens(tab));
    return () => cancelAnimationFrame(id);
  }, [tab]);

  const go = (to: string) => { setSheet(false); nav(to); window.scrollTo({ top: 0 }); };
  const liveP = new Set(live.map(e => e.passion));
  const next72 = events.filter(e => e.state === 'pre' && e.start > now && e.start - now < 72 * HOUR).length;
  const failing = Object.values(status).filter(s => !s.ok).length;

  return (
    <>
      {sheet && (
        <div className="msheet-back" onClick={() => setSheet(false)}>
          <div className="msheet" role="dialog" aria-modal="true" aria-label="All passions" onClick={e => e.stopPropagation()}>
            <div className="msheet-head"><b>Passions</b><button className="btn" onClick={() => setSheet(false)}>Close</button></div>
            {(Object.keys(CATS) as CatId[]).map(c => (
              <section key={c}>
                <h4><i style={{ background: catColor(c) }} />{CATS[c]}</h4>
                <div className="msheet-grid">
                  {PASSIONS.filter(p => p.cat === c).map(p => (
                    <button key={p.id} className="pchip" aria-pressed={p.id === active} onClick={() => { setSheet(false); if (p.id !== active) open(p.id); }}>
                      {liveP.has(p.id) && <span className="live-dot" />}{p.name}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <div className="msheet-foot">{next72} events in the next 72 h · {failing ? `${failing} source${failing > 1 ? 's' : ''} offline` : 'all feeds live'}</div>
          </div>
        </div>
      )}
      <nav className="mbar" aria-label="Main">
        <i className="mbar-lens" style={{ transform: `translateX(${lens * 100}%)` }} aria-hidden="true" />
        <button aria-current={!wall && !center && !active && !sheet ? 'page' : undefined} onClick={() => go('/')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V20h-5v-5H9v5H4z" /></svg>Home
        </button>
        <button aria-current={wall && !sheet ? 'page' : undefined} onClick={() => go('/live')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2.5" /><path d="M7.5 16.5a6.4 6.4 0 0 1 0-9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.6 19.4a10.5 10.5 0 0 1 0-14.8M19.4 4.6a10.5 10.5 0 0 1 0 14.8" /></svg>
          Live{live.length > 0 && <em>{live.length}</em>}
        </button>
        <button aria-current={center && !sheet ? 'page' : undefined} onClick={() => go('/center')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.2" /><path d="m15.8 15.8 4.4 4.4" /></svg>Center
        </button>
        <button aria-current={sheet || active ? 'page' : undefined} aria-expanded={sheet} onClick={() => setSheet(s => !s)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z" /></svg>Passions
        </button>
      </nav>
    </>
  );
}
