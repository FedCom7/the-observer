import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SeasonStrip } from '../components/charts';
import { Theatre } from '../components/Theatre';
import { PASSION } from '../core/passions';
import { useData } from '../core/store';
import type { PassionId } from '../core/types';
import { dakarRoute } from '../sources/dakar';
import { PassionBody } from './PassionSheet';
import { CyclingMap } from './CyclingPage';
import { useLanes, type LanePlan } from '../components/lanes';

/** Passions whose events happen in many places: the terminal keeps the map for them. */
const MAP_PASSIONS: Partial<Record<PassionId, 'atl' | 'world'>> = { space: 'world', wec: 'world', dakar: 'world', cicl: 'world', sci: 'atl', f1: 'world', more: 'world' };

/** Sections already reorganised: the year strip stays on their first screen, the others keep only their own subject. */
const REORGANISED = new Set<PassionId>(['milan', 'pats', 'texas', 'dodgers', 'nfl', 'cfb', 'mlb', 'nba', 'elez']);

/** Sections whose cards fill balanced columns, with no holes. Milan: the places the user chose for the first screen. */
const LANES = new Set<PassionId>(['milan', 'pats', 'texas', 'dodgers', 'nfl', 'cfb', 'mlb', 'nba']);
const PLAN: LanePlan = {
  when: '.tm-3',
  pins: [['.s-next, .s-last, .tm-1', [0, 0, 0]], ['.tm-2, .tm-7', [1, 1, 1]], ['.tm-3', [2, 1, 1]], ['.tm-5', [2, 1, null]], ['.tm-4', [3, 2, null]]],
  tracks: { 4: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.65fr) minmax(0, 1fr)', 3: 'minmax(0, 1fr) minmax(0, 1.75fr) minmax(0, 1fr)' },
};

function DakarMap({ open }: { open: (p: PassionId) => void }) {
  const { now, dakar } = useData();
  const r = useMemo(() => (dakar ? dakarRoute(dakar, now) : null), [dakar, Math.floor(now / 3600e3)]);
  return r && dakar ? <Theatre open={open} only="dakar" fit hosts={dakar.countries} route={r.stops} lines={r.lines} /> : null;
}

/**
 * One passion in the terminal: the same information as its page, laid out as dark panels
 * under the top bar (the map on top where the passion needs one).
 */
export function PassionTerminal({ id, open }: { id: PassionId; open: (p: PassionId) => void }) {
  useEffect(() => { window.scrollTo({ top: 0 }); }, [id]);
  const { now } = useData();
  const lanes = LANES.has(id);
  const masonry = useMasonry(id, !lanes), balanced = useLanes(lanes, PLAN);
  const body = lanes ? balanced : masonry;
  // Pages with screens (Space: ?tab=iss) keep the map on their overview only
  const [params] = useSearchParams();
  const tab = params.get('tab');
  const map = tab ? undefined : MAP_PASSIONS[id];
  return (
    <div className="term">
      <div key={lanes ? id : 'grid'} className={`obs term-body${lanes ? ' lanes' : ''}`} ref={body}>
        <PassionBody id={id} />
        {/* The map sits in the middle column, with the panels on either side */}
        {map && <section className="panel map term-map">{id === 'cicl' ? <CyclingMap open={open} /> : id === 'dakar' ? <DakarMap open={open} /> : <Theatre key={id} open={open} only={id} initial={map} />}</section>}
        {/* When in the year this passion is busiest (it was on the generic page before the dedicated ones) */}
        {!(REORGANISED.has(id) && tab) && <div className="ocard" data-fixed><div className="lab">The season ahead</div><SeasonStrip heat={PASSION[id].heat} now={now} /></div>}
      </div>
    </div>
  );
}

/**
 * Mosaic layout: the grid has 4 px rows and each panel spans as many as its height needs,
 * so tall panels do not leave holes next to them (CSS masonry is not available yet).
 */
function useMasonry(key: string, on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const items = () => [...el.querySelectorAll<HTMLElement>('.ocard, .s-hero')].filter(x => !x.parentElement?.closest('.ocard'));
    const fit = (x: HTMLElement) => { x.style.gridRowEnd = `span ${Math.ceil((x.getBoundingClientRect().height + 8) / 4)}`; };
    const ro = new ResizeObserver(entries => entries.forEach(e => fit(e.target as HTMLElement)));
    const watch = () => items().forEach(x => { fit(x); ro.observe(x); });
    watch();
    // Pages render more panels once their data arrives
    const mo = new MutationObserver(watch);
    mo.observe(el, { childList: true, subtree: true });
    return () => { ro.disconnect(); mo.disconnect(); };
  }, [key, on]);
  return ref;
}
