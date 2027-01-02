import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import { PassionTerminal } from './PassionTerminal';
import { LiveWall } from './LiveWall';
import { Center } from './Center';
import { GamePage } from './GamePage';
import { HubHome } from './HubHome';
import { useHub } from '../core/look';
import { useFocus } from '../core/focus';
import { useFocusLine } from '../components/focusLine';
import { CrewChip, MoveBanner, MoveLine, peekDates, peekEvent, peekPassion, peekPrimaries, peekRow, peekSeats, peekStory } from '../components/peeks';
import { astronauts, crewMoves, isNear } from '../core/orbit';
import { LiveTile, LiveWidget } from '../components/LiveWidget';
import { Score, Tag, Tbc, inOrder, useSpoiler } from '../components/common';
import { Theatre } from '../components/Theatre';
import { MobileNav } from '../components/MobileNav';
import { CATS, PASSION, PASSIONS, catColor, passionColor } from '../core/passions';
import { useData } from '../core/store';
import { DAY, HOUR, countdown, dayShort, hhmm, hhmmss, newsTime } from '../core/time';
import type { CatId, ObsEvent, PassionId, Standing } from '../core/types';
import { MarginDots } from '../components/charts';
import { ElectionNight, hasResults, isElectionNight, joinLive } from '../components/ElectionNight';
import { tally } from '../sources/electionsLive';
import { FIRST_CLOSE, STATE_NAME } from '../core/elections';

const CLOCKS: [string, string, boolean?][] = [
  ['ROME', 'Europe/Rome', true], ['LONDON', 'Europe/London'], ['NEW YORK', 'America/New_York'],
  ['AUSTIN', 'America/Chicago'], ['LOS ANGELES', 'America/Los_Angeles'], ['UTC', 'UTC'],
];

const isMineGame = (e: ObsEvent) => Boolean(e.home?.mine || e.away?.mine);

/**
 * Map and Live & latest together fill the screen: Live & latest takes the height of its two
 * rows of games, the theatre gets everything left down to the bottom of the window.
 */
function useRoomFit(dep?: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const map = el.querySelector<HTMLElement>('.map'), head = el.querySelector<HTMLElement>('.live .ph'), games = el.querySelector<HTMLElement>('.live .games');
      if (!map || !head || !games) return;
      // Wide layout only: on narrow screens the panels stack and keep their natural heights
      if (getComputedStyle(el).gridTemplateColumns.split(' ').length < 3) { el.style.removeProperty('--theatre-h'); el.style.removeProperty('--live-h'); return; }
      const liveH = head.offsetHeight + games.scrollHeight + 2;
      const top = map.getBoundingClientRect().top + window.scrollY;
      // top already includes the top bar with its safe-area padding; the bottom padding of .room
      // carries the home-indicator inset, so read it back instead of assuming 0
      const padBottom = parseFloat(getComputedStyle(el).paddingBottom) || 12;
      const theatre = Math.max(340, window.innerHeight - top - 8 - liveH - (padBottom - 2));
      el.style.setProperty('--live-h', `${liveH}px`);
      el.style.setProperty('--theatre-h', `${theatre}px`);
    };
    fit();
    const ro = new ResizeObserver(() => requestAnimationFrame(fit));
    const games = el.querySelector('.live .games');
    if (games) ro.observe(games);
    window.addEventListener('resize', fit);
    return () => { ro.disconnect(); window.removeEventListener('resize', fit); };
  }, [dep]);
  return ref;
}

export function ControlRoom() {
  const { events, now } = useData();
  const nav = useNavigate();
  // The passion shown in the terminal, if any; choosing the same one again goes back to the overview
  const selected = useMatch('/p/:id')?.params.id as PassionId | undefined;
  const current = selected && selected in PASSION ? selected : undefined;
  const wall = Boolean(useMatch('/live'));
  const center = Boolean(useMatch('/center'));
  const g = useMatch('/game/:sport/:league/:id')?.params, game = g ? `${g.sport}/${g.league}/${g.id}` : null;
  const open = (p: PassionId) => nav(p === current ? '/' : `/p/${p}`);
  useEffect(() => {
    if (!current && !wall && !center && !game) return;
    const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; if (game && window.history.state?.idx > 0) nav(-1); else nav('/'); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, wall, center, game, nav]);
  // Cmd+K or Ctrl+K opens the search from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); nav('/center'); document.querySelector<HTMLInputElement>('.ctr-search input')?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);
  const live = events.filter(e => e.state === 'in');
  const next72 = events.filter(e => e.state === 'pre' && e.start > now && e.start - now < 72 * HOUR);

  const hub = useHub();
  const room = useRoomFit(game ? 'game' : wall ? 'live' : center ? 'center' : current);

  if (game) {
    return (
      <div className="room room-term" id="room">
        <TopBar liveCount={live.length} next72={next72} />
        <Rail live={live} open={open} />
        <GamePage key={game} path={game} />
        <MobileNav live={live} open={open} />
      </div>
    );
  }

  if (wall) {
    return (
      <div className="room room-term" id="room">
        <TopBar liveCount={live.length} next72={next72} wall />
        <Rail live={live} open={open} wall />
        <LiveWall open={open} />
        <MobileNav live={live} open={open} wall />
      </div>
    );
  }

  if (center) {
    return (
      <div className="room room-term" id="room">
        <TopBar liveCount={live.length} next72={next72} center />
        <Rail live={live} open={open} center />
        <Center />
        <MobileNav live={live} open={open} center />
      </div>
    );
  }

  if (current) {
    return (
      <div className="room room-term" id="room">
        <TopBar liveCount={live.length} next72={next72} />
        <Rail live={live} open={open} active={current} />
        <PassionTerminal id={current} open={open} />
        <MobileNav live={live} open={open} active={current} />
      </div>
    );
  }

  if (hub) {
    return (
      <div className="room room-term" id="room">
        <TopBar liveCount={live.length} next72={next72} />
        <Rail live={live} open={open} />
        <HubHome open={open} elections={<Elections open={open} />} standings={<StandingsStrip open={open} />} />
        <MobileNav live={live} open={open} />
      </div>
    );
  }

  return (
    <>
      <div className="room" id="room" ref={room}>
        <TopBar liveCount={live.length} next72={next72} />
        <Rail live={live} open={open} />
        <FocusStrip open={open} />
        <Wire />
        <section className="panel map">
          <Theatre open={open} />
        </section>
        <TMinus />
        <LiveBoard open={open} />
        <Elections open={open} />
        <StandingsStrip open={open} />
        <OtherPassions open={open} />
        <Ticker />
        <MobileNav live={live} open={open} />
      </div>
    </>
  );
}

function TopBar({ liveCount, next72, wall, center }: { liveCount: number; next72: ObsEvent[]; wall?: boolean; center?: boolean }) {
  const { now, status } = useData();
  const nav = useNavigate();
  const spoiler = useSpoiler();
  const tempo = Object.keys(CATS).map(c => [c, next72.filter(e => PASSION[e.passion].cat === c).length] as [CatId, number]);
  const failing = Object.entries(status).filter(([, s]) => !s.ok);
  const top = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = top.current;
    if (!el) return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--top-h', `${el.offsetHeight + (parseFloat(getComputedStyle(el).top) || 0)}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <header className="top" ref={top}>
      <div className="brand">
        <svg viewBox="50 76 412 360" aria-hidden="true">
          <mask id="orb-p"><rect width="512" height="512" fill="#fff" /><path d="M62 256A194 66 0 0 0 450 256" fill="none" stroke="#000" strokeWidth="50" /><circle cx="372" cy="309" r="46" /></mask>
          <mask id="orb-r"><rect width="512" height="512" fill="#fff" /><path d="M128 256A128 128 0 0 1 384 256Z" /><circle cx="372" cy="309" r="46" /></mask>
          <g transform="rotate(-24 256 256)">
          <circle cx="256" cy="256" r="112" fill="currentColor" mask="url(#orb-p)" />
          <ellipse cx="256" cy="256" rx="194" ry="66" fill="none" stroke="currentColor" strokeWidth="22" mask="url(#orb-r)" />
          <circle cx="372" cy="309" r="31" fill="var(--signal)" />
          </g>
        </svg>
        <b>OBSERVER</b><span>CONTROL ROOM</span>
      </div>
      <div className="clocks">
        {CLOCKS.map(([l, tz, home]) => (
          <div key={l} className={`clock${home ? ' home' : ''}`}><small>{l}</small><b>{hhmmss(now, tz)}</b></div>
        ))}
      </div>
      <div className="spacer" />
      <button className="stat stat-btn" aria-pressed={wall} title={wall ? 'Back to the overview' : 'Open the live wall: today and tomorrow'} onClick={() => nav(wall ? '/' : '/live')}>
        <small><span className="l-long">LIVE NOW</span><span className="l-short">LIVE</span> ›</small><b style={{ color: 'var(--signal)' }}>{liveCount}</b>
      </button>
      <div className="stat" title="Events in the next 72 hours"><small><span className="l-long">NEXT 72H</span><span className="l-short">72H</span></small><b>{next72.length}</b></div>
      <div className="stat stat-tempo" title="Events in the next 72 hours, by category">
        <small className="l-long">TEMPO 72H</small>
        <div className="tempo">{tempo.map(([c, v]) => <div key={c} title={`${CATS[c]}: ${v}`} style={{ height: 4 + Math.min(v, 9) * 2.4, background: catColor(c) }} />)}</div>
      </div>
      <div className="top-tools">
        <button className="btn btn-center" aria-pressed={Boolean(center)} title="Search, favourites and settings (⌘K)" onClick={() => nav(center ? '/' : '/center')}>Center</button>
        <button className="btn" aria-pressed={spoiler.on} onClick={spoiler.toggle}>Spoiler shield</button>
        <span className="sim" title={failing.map(([k, s]) => `${k}: ${s.error}`).join('\n') || 'All sources responding'}>
          {failing.length ? `${failing.length} source${failing.length > 1 ? 's' : ''} offline` : 'All feeds live'}
        </span>
      </div>
    </header>
  );
}

function Rail({ live, open, active, wall, center }: { live: ObsEvent[]; open: (p: PassionId) => void; active?: PassionId; wall?: boolean; center?: boolean }) {
  const liveP = new Set(live.map(e => e.passion));
  const nav = useNavigate();
  return (
    <nav className="rail" aria-label="Show a passion">
      <span className="rail-lab">{active || wall || center ? 'SHOWING' : 'OPEN'}</span>
      <button className="pchip pchip-live" aria-pressed={wall} title={wall ? 'Back to the overview' : 'Today and tomorrow, live'} onClick={() => nav(wall ? '/' : '/live')}>
        <span className="live-dot" />Live wall
      </button>
      {PASSIONS.map(p => (
        <button key={p.id} className="pchip" aria-pressed={p.id === active} title={p.id === active ? 'Back to the overview' : `Show ${p.name}`} onClick={() => open(p.id)}>
          {liveP.has(p.id) ? <span className="live-dot" /> : <i style={{ background: catColor(p.cat) }} />}
          {p.name}
        </button>
      ))}
    </nav>
  );
}

function Wire() {
  const { news, now } = useData();
  const items = news.slice(0, 40);
  const [all, setAll] = useState(false);
  return (
    <section className={`panel feed${all ? ' all' : ''}`}>
      <div className="ph"><span className="live-dot" />Wire<span className="meta">{items.length} stories</span></div>
      <div className="feed-list">
        {items.length === 0 && <div className="empty">Loading the wire…</div>}
        {items.map((n, i) => (
          <div key={n.id} className={`item${now - n.time < 2 * HOUR && i < 3 ? ' new' : ''}`} data-p={n.passion} {...peekStory(n)}>
            <div className="h"><time>{newsTime(n.time, now).replace('Today ', '')}</time><Tag passion={n.passion} /></div>
            <p>{n.title}</p>
            <div className="src">{n.source}</div>
          </div>
        ))}
      </div>
      {items.length > 5 && <button className="more" onClick={() => setAll(a => !a)}>{all ? 'Show less' : `All ${items.length} stories`}</button>}
    </section>
  );
}

function TMinus() {
  const { events, now } = useData();
  // Headline and notable events first; minor ones only if they are close.
  const list = events.filter(e => e.state === 'pre' && e.start > now && ((e.weight ?? 1) >= 2 || e.start - now < 12 * HOUR)).slice(0, 12);
  const [all, setAll] = useState(false);
  return (
    <section className={`panel tminus${all ? ' all' : ''}`}>
      <div className="ph">T-minus<span className="meta">Rome time</span></div>
      <div>
        {list.length === 0 && <div className="empty">Loading schedules…</div>}
        {list.map(e => (
          <div key={e.id} className={`tm-row${e.start - now < 12 * HOUR ? ' soon' : ''}`} data-p={e.passion} {...peekEvent(e)}>
            <i style={{ background: passionColor(e.passion) }} />
            <div className="t"><b>{e.title}<Tbc e={e} /></b><small>{dayShort(e.start)} {e.approx ? '≈' : ''}{hhmm(e.start)} · {e.home && e.place ? e.place : PASSION[e.passion].name}{e.tv ? ` · ${e.tv}` : ''}</small></div>
            <div className="cd">{countdown(e.start - now)}<small>T-MINUS</small></div>
          </div>
        ))}
      </div>
      {list.length > 5 && <button className="more" onClick={() => setAll(a => !a)}>{all ? 'Show less' : `${list.length - 5} more`}</button>}
    </section>
  );
}

function GameCard({ e, now, open }: { e: ObsEvent; now: number; open: (p: PassionId) => void }) {
  const fin = e.state === 'post', pre = e.state === 'pre';
  const teams = inOrder(e);
  if (e.state === 'in') return teams && e.espn ? <LiveWidget e={e} /> : <LiveTile e={e} onOpen={() => open(e.passion)} />;
  return (
    <div className="game" data-p={e.passion} {...peekEvent(e)}
      style={isMineGame(e) ? { boxShadow: 'inset 2px 0 0 var(--now)' } : undefined}>
      <div className="gh"><Tag passion={e.passion} /><span className={`st${fin ? ' fin' : pre ? ' next' : ''}`}>{fin ? `FINAL · ${dayShort(e.start)}` : pre ? `${dayShort(e.start)} ${e.approx ? '≈' : ''}${hhmm(e.start)} · T-${countdown(e.start - now)}` : e.clock ?? 'LIVE'}</span></div>
      {teams ? teams.map(t => (
        <div key={t.abbr + t.name} className={`team${fin && t.winner === false ? ' lose' : ''}`}>
          <span>{t.name}</span>{!pre && <Score as="b">{t.score ?? '–'}</Score>}
        </div>
      )) : (
        <>
          <div className="team"><span>{e.title}</span></div>
          {e.sub && <Score className="note">{e.sub}</Score>}
        </>
      )}
      {teams && (e.sub || e.place) && <div className="note">{[e.sub, e.place].filter(Boolean).join(' · ')}</div>}
    </div>
  );
}

/** At most `max` events of each passion, in the order given. */
const perPassion = (list: ObsEvent[], max: number, taken: Map<PassionId, number>) => list.filter(e => {
  const n = taken.get(e.passion) ?? 0;
  if (n >= max) return false;
  taken.set(e.passion, n + 1);
  return true;
});

/**
 * Six cards across the passions: what is live (two per passion at most), what has just finished,
 * then what comes next, then older results; one card per passion beyond the live ones, so no
 * league fills the panel. Everything else is on the live wall.
 */
function pickBoard(events: ObsEvent[], now: number, score: Map<PassionId, number>, slots = 6): ObsEvent[] {
  const notable = (e: ObsEvent) => isMineGame(e) || (e.weight ?? 1) >= 2;
  const taken = new Map<PassionId, number>();
  const live = perPassion(events.filter(e => e.state === 'in'), 2, taken);
  const shown = new Set(live.map(e => e.passion));
  const once = (list: ObsEvent[]) => list.filter(e => (shown.has(e.passion) ? false : (shown.add(e.passion), true)));
  const finals = events.filter(e => e.state === 'post' && notable(e)).sort((a, b) => b.start - a.start);
  const fresh = once(finals.filter(e => now - e.start < 8 * HOUR));
  const next = once(events.filter(e => e.state === 'pre' && e.start > now && e.start - now < 72 * HOUR && !e.tbc && notable(e)));
  const older = once(finals.filter(e => now - e.start < 2 * DAY));
  const by = (list: ObsEvent[]) => [...list].sort((a, b) => (score.get(b.passion) ?? 0) - (score.get(a.passion) ?? 0));
  const first = [...by(live), ...by(fresh)].slice(0, slots), coming = by(next).slice(0, slots - first.length).sort((a, b) => a.start - b.start);
  return [...first, ...coming, ...older].slice(0, slots);
}

function LiveBoard({ open }: { open: (p: PassionId) => void }) {
  const { events, now } = useData();
  const nav = useNavigate();
  const score = new Map(useFocus().map(f => [f.id, f.score]));
  const cards = pickBoard(events, now, score);
  const n = (s: ObsEvent['state']) => cards.filter(e => e.state === s).length;
  return (
    <section className="panel live">
      <div className="ph"><span className="live-dot" />Live, latest &amp; next<span className="meta">{n('in')} live · {n('post')} final · {n('pre')} next · <button className="lw-link" onClick={() => nav('/live')}>live wall ›</button></span></div>
      <div className="games">
        {cards.map(e => <GameCard key={e.id} e={e} now={now} open={open} />)}
        {cards.length === 0 && <div className="empty">Nothing live or coming up.</div>}
      </div>
    </section>
  );
}

const ROOM_TOKENS = { ink: 'var(--ink)', ink2: 'var(--ink-2)', ink3: 'var(--ink-3)', grid: 'var(--grid)', dem: 'var(--dem)', rep: 'var(--rep)', surface: 'var(--panel)' };

function Elections({ open }: { open: (p: PassionId) => void }) {
  const { now, elections: e, live } = useData();
  const c = e?.model?.chambers;
  const gb = e?.polls?.generic, ap = e?.polls?.approval;
  const night = isElectionNight(now) || hasResults(live);
  // The count is over: the seats of the new Congress and the next date
  const fin = !night && now > FIRST_CLOSE ? e?.final : null;
  const nextVote = e?.calendar?.find(x => Date.parse(x.date) > now);
  const top = (k: 'D' | 'R') => { const x = e?.race2028?.[k]?.avg[0]; return x ? `${x.name.split(' ').slice(-1)[0]} ${Math.round(x.pct)}%` : null; };
  const lead = top('D') && top('R') ? [top('D'), top('R')] : null;
  const senate = (e?.model?.races ?? []).filter(r => r.office === 'senate');
  const close = senate.filter(r => Math.abs(r.margin) < 8).sort((a, b) => b.margin - a.margin);
  const called = live ? { D: (c?.senate.notUp?.D ?? 34) + tally(live.senate).D + tally(live.senate).I, R: (c?.senate.notUp?.R ?? 31) + tally(live.senate).R } : null;
  return (
    <section className="panel elex" data-p="elez" onClick={() => open('elez')}>
      <div className="ph"><i style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--c-pol)' }} />{fin ? 'US elections · road to 2028' : 'Midterms 2026'}<span className="meta">{e ? `auto ${hhmm(Date.parse(e.updated))} · ` : ''}open ›</span></div>
      <div className="elex-body">
        <div className="big-row">
          {fin && nextVote ? <div {...peekDates((e?.calendar ?? []).filter(x => Date.parse(x.date) > now))}><div className="k">Next election</div><div className="v">{dayShort(Date.parse(`${nextVote.date}T12:00:00Z`))} {nextVote.date.slice(0, 4)}</div></div>
            : <div><div className="k">First polls close</div><div className="v">{now < FIRST_CLOSE ? `T-${countdown(FIRST_CLOSE - now)}` : 'Results night'}</div></div>}
          {fin && lead ? <div {...peekPrimaries(e!.race2028!.D!.avg, e!.race2028!.R!.avg)} style={{ textAlign: 'right' }}><div className="k">Primary polls · leaders</div><div className="v"><span style={{ color: 'var(--dem)' }}>{lead[0]}</span> <span style={{ color: 'var(--rep)' }}>{lead[1]}</span></div></div>
            : <div style={{ textAlign: 'right' }}><div className="k">Generic ballot · approval</div><div className="v"><span style={{ color: (gb?.margin ?? 0) >= 0 ? 'var(--dem)' : 'var(--rep)' }}>{gb?.marginText ?? '–'}</span> <span style={{ color: 'var(--ink-3)', fontSize: '0.7em' }}>{ap ? `Trump ${ap.marginText}` : ''}</span></div></div>}
        </div>
        {night && called ? (
          <div>
            <div className="big-row"><div className="k" style={{ color: 'var(--signal)' }}>● Senate seats called</div><div className="k">51 for control</div></div>
            <div className="prob" style={{ marginTop: 6 }}><div style={{ flex: called.D, background: 'var(--dem)' }} /><div style={{ flex: Math.max(0, 100 - called.D - called.R), background: 'var(--grid)' }} /><div style={{ flex: called.R, background: 'var(--rep)' }} /></div>
            <div className="prob-lab"><span>DEM {called.D}</span><span>{100 - called.D - called.R} open</span><span>REP {called.R}</span></div>
          </div>
        ) : fin ? (
          <div>
            <div className="big-row"><div className="k">2026 result · seats</div><div className="k">D / R</div></div>
            {([['SENATE', fin.senate, c?.senate.notUp ?? { D: 34, R: 31 }, 51], ['HOUSE', fin.house, { D: 0, R: 0 }, 218], ['GOVERNORS', fin.governor, c?.governor.notUp ?? { D: 6, R: 8 }, 0]] as const).map(([name, t, held, maj]) => {
              const d = t.D + t.I + held.D, r = t.R + held.R;
              return (
                <div key={name} className="pk-row" {...peekSeats(name[0] + name.slice(1).toLowerCase(), t, held, maj)}>
                  <div className="prob"><div style={{ flex: d, background: 'var(--dem)' }} />{t.open > 0 && <div style={{ flex: t.open, background: 'var(--grid)' }} />}<div style={{ flex: r, background: 'var(--rep)' }} /></div>
                  <div className="prob-lab"><span>{name} D {d}</span><span>{t.open ? `${t.open} open` : maj ? `${maj} for control` : ''}</span><span>R {r}</span></div>
                </div>
              );
            })}
          </div>
        ) : c && (
          <div>
            <div className="big-row"><div className="k">Chance of control · On Point</div><div className="k">D / R</div></div>
            {(['senate', 'house'] as const).map(k => (
              <div key={k} style={{ marginTop: 6 }}>
                <div className="prob"><div style={{ flex: c[k].dem, background: 'var(--dem)' }} /><div style={{ flex: 1 - c[k].dem, background: 'var(--rep)' }} /></div>
                <div className="prob-lab"><span>{k.toUpperCase()} D {Math.round(c[k].dem * 100)}%</span><span>avg {Math.round(c[k].demSeats)}–{Math.round(c[k].total - c[k].demSeats)}</span><span>R {Math.round((1 - c[k].dem) * 100)}%</span></div>
              </div>
            ))}
          </div>
        )}
        {night ? (
          <div className="races"><div className="big-row"><div className="k" style={{ color: 'var(--signal)' }}>● Results · closest Senate races</div></div>
            <ElectionNight rows={joinLive(close, live?.senate)} now={now} variant="room" />
          </div>
        ) : !fin && <div className="races"><div className="big-row"><div className="k">Closest Senate races · projected margin</div></div>
          {close.length ? <MarginDots races={close.map(r => ({ state: STATE_NAME[r.st], seat: r.incParty ?? 'open', margin: r.margin, dem: r.dem, rep: r.gop, rating: `${Math.round(r.pDem * 100)}% D` }))} tokens={ROOM_TOKENS} compact /> : <div className="foot" style={{ padding: 0 }}>Loading…</div>}
        </div>}
      </div>
    </section>
  );
}

function StandingTable({ s, open, limit = 8 }: { s?: Standing; open: (p: PassionId) => void; limit?: number }) {
  if (!s) return <section className="panel"><div className="empty">Loading…</div></section>;
  const mineIdx = s.rows.findIndex(r => r.mine);
  // Always show my team, even when it sits below the cut.
  const rows = mineIdx >= limit ? [...s.rows.slice(0, limit - 1), s.rows[mineIdx]] : s.rows.slice(0, limit);
  return (
    <section className="panel" data-p={s.passion} tabIndex={0} onClick={() => open(s.passion)} onKeyDown={k => k.key === 'Enter' && open(s.passion)}>
      <div className="ph"><i style={{ width: 8, height: 8, borderRadius: 2, background: passionColor(s.passion) }} />{s.title}<span className="meta">{s.meta ? `${s.meta} · ` : ''}open ›</span></div>
      <table>
        <tbody>
          {rows.map(r => (
            <tr key={String(r.rank) + r.name} className={r.mine ? 'me' : ''} {...peekRow(r, s.passion)}>
              <td className="r">{r.rank}</td>
              <td>{r.name} {r.move ? <span className={`mv ${r.move > 0 ? 'up' : 'dn'}`}>{r.move > 0 ? '▲' : '▼'}{Math.abs(r.move)}</span> : null}</td>
              <td className="n"><Score>{r.values[r.values.length - 1]}</Score></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

const TOP = 6;
/** The passions of the moment, across the top of the room. */
function FocusStrip({ open }: { open: (p: PassionId) => void }) {
  const focus = useFocus(), line = useFocusLine();
  return (
    <section className="focus" aria-label="In focus now">
      {focus.slice(0, TOP).map(f => (
        <button key={f.id} className="panel" data-p={f.id} {...peekPassion(f)} onClick={() => open(f.id)} style={{ borderTopColor: passionColor(f.id) }}>
          <span><b>{PASSION[f.id].name}</b><small>{f.phase.name}</small></span>
          <em>{f.live && <i className="live-dot" />}{f.next ? line(f.next) : f.phase.say}</em>
        </button>
      ))}
    </section>
  );
}

/** All the others, the busiest first: the phase they are in and their next date. */
function OtherPassions({ open }: { open: (p: PassionId) => void }) {
  const focus = useFocus(), line = useFocusLine();
  return (
    <section className="panel others">
      <div className="ph">Everything else<span className="meta">the busiest first</span></div>
      <div className="others-in">
        {focus.slice(TOP).map(f => (
          <button key={f.id} className={f.phase.kind === 'off' ? 'quiet' : ''} {...peekPassion(f)} onClick={() => open(f.id)}>
            <i style={{ background: passionColor(f.id) }} /><b>{PASSION[f.id].name}</b><small>{f.phase.name}</small>
            <em>{f.next ? line(f.next) : f.phase.then[0] ? `${f.phase.then[0].name} from ${f.phase.then[0].when}` : ''}</em>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Who is up there: flag and initials, a card for each. Close to a launch or a return the flight takes the top. */
function InOrbitPanel({ open }: { open: (p: PassionId) => void }) {
  const { space, now } = useData();
  const all = space ? astronauts(space, now) : [], moves = space ? crewMoves(space, now) : [];
  const near = moves.filter(m => isNear(m, now)).slice(0, 2), home = near.filter(m => m.kind === 'down').flatMap(m => m.crew);
  // Far from any flight: the next crew up and the next one home, as two quiet lines
  const rest = (['up', 'down'] as const).flatMap(k => (near.some(m => m.kind === k) ? [] : moves.find(m => m.kind === k) ?? []));
  const groups = ([['ISS', all.filter(a => a.iss)], ['Tiangong', all.filter(a => !a.iss)]] as const).filter(g => g[1].length);
  return (
    <section className={`panel orb${near.length ? ' near' : ''}`} data-p="space" tabIndex={0} onClick={() => open('space')} onKeyDown={k => k.key === 'Enter' && open('space')}>
      <div className="ph"><i style={{ width: 8, height: 8, borderRadius: 2, background: catColor('spa') }} />In orbit<span className="meta">{all.length || '–'} · open ›</span></div>
      <div className="orb-in">
        {near.map(m => <MoveBanner key={m.kind + m.name} m={m} now={now} />)}
        {!space && <div className="empty">Loading…</div>}
        {groups.map(([name, list]) => <div key={name} className="orb-g"><small>{name} · {list.length}</small><div className="crs">{list.map(a => <CrewChip key={a.name} a={a} leaving={home.includes(a.name)} />)}</div></div>)}
        {rest.length > 0 && <div className="orb-next">{rest.map(m => <MoveLine key={m.kind + m.name} m={m} now={now} />)}</div>}
      </div>
    </section>
  );
}

function StandingsStrip({ open }: { open: (p: PassionId) => void }) {
  const { standings } = useData();
  // The tables of the passions that matter now come first
  const rank = new Map(useFocus().map((f, i) => [f.id, i]));
  return (
    <section className="stand">
      {([['milan', 'seriea'], ['f1', 'f1d'], ['pats', 'afceast'], ['cfb', 'ap'], ['mlb', 'mlb'], ['nba', 'nba'], ['space', null]] as const)
        .map(x => x).sort((a, b) => (rank.get(a[0]) ?? 99) - (rank.get(b[0]) ?? 99))
        .map(([id, key]) => (key ? <StandingTable key={id} s={standings[key]} open={open} /> : <InOrbitPanel key={id} open={open} />))}
    </section>
  );
}

function Ticker() {
  const { events, now } = useData();
  const finals = events.filter(e => e.state === 'post' && now - e.start < 3 * DAY && (e.weight ?? 1) >= 2).slice(-8);
  const next = events.filter(e => e.state === 'pre' && e.start > now && (e.weight ?? 1) >= 3).slice(0, 8);
  const { on } = useSpoiler();
  const items = [
    ...finals.map(e => <span key={e.id}><b>{PASSION[e.passion].name.toUpperCase()}</b> {on ? e.title : inOrder(e) ? inOrder(e)!.map(s => `${s.name} ${s.score}`).join(' – ') : `${e.title} ${e.sub ?? ''}`}</span>),
    ...next.map(e => <span key={e.id}><b>{PASSION[e.passion].name.toUpperCase()}</b> {e.title} · {dayShort(e.start)} {hhmm(e.start)}</span>),
  ];
  if (!items.length) return <div className="tick" />;
  return <div className="tick" aria-label="Headline ticker"><div className="tick-in">{items}{items.map(it => <span key={'2' + it.key}>{it.props.children}</span>)}</div></div>;
}
