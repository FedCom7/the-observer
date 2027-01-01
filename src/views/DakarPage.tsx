import { Phased } from '../components/Phased';
import { Fragment, useMemo, type ReactNode } from 'react';
import { DakarPast } from '../components/Archives';
import { Score } from '../components/common';
import { Hero } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { Theatre } from '../components/Theatre';
import { useData } from '../core/store';
import { countdown, dayLong, dayShort, newsTime } from '../core/time';
import { dakarRoute, racing, type DakarData, type DakarStage } from '../sources/dakar';
import { Attrition, byCat, CAT_ORDER, DakarTally, DAKAR_TABS, gapText, HistoryScreen, HowScreen, ink, LastWinners, makeOfTeam, MakesCard, PowerScreen, ResultsScreen, RouteScreen, secs, useDakarSeason, type DakarTab } from './DakarScreens';

/** Country names as the map data spells them, for the text. */
const COUNTRY_NAME: Record<string, string> = { 'W. Sahara': 'Western Sahara' };
const km = (n: number) => n.toLocaleString('en-US');
const dayCode = (s: DakarStage) => (s.rest ? 'R' : s.transfer ? 'T' : s.num === 0 ? 'P' : String(s.num));
/** A stage that sleeps in (or leaves from) the marathon refuge, without the mechanics. */
const marathon = (s: DakarStage) => /refuge|marathon/i.test(`${s.from} ${s.to}`);

/** Dakar Rally: the route around the map, the leaders and the makes that win it. */
export function DakarPage() {
  const { dakar, news, now } = useData();
  const [tab, setTab] = useTab(DAKAR_TABS);
  const ds = useDakarSeason();
  if (!dakar) return <Hero id="dakar" dek="Loading the Dakar…" />;
  const stages = dakar.stages;
  const days = stages.filter(racing);
  const start = days[0] ? Date.parse(days[0].date) : null;
  const end = days.length ? Date.parse(days[days.length - 1].date) : null;
  const running = start !== null && end !== null && now >= start - 8 * 3600e3 && now <= end + 12 * 3600e3;
  const total = stages.reduce((a, s) => a + (s.totalKm ?? 0), 0), special = stages.reduce((a, s) => a + (s.specialKm ?? 0), 0);
  const first = stages[0], last = stages[stages.length - 1];
  const myNews = news.filter(n => n.passion === 'dakar').slice(0, 16);
  const countries = (dakar.countries ?? []).map(c => COUNTRY_NAME[c] ?? c);

  const dek = `Dakar ${dakar.edition}: ${days.length} days of racing${first && last ? ` from ${first.from} to ${last.to}` : ''}${countries.length ? ` across ${countries.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : ''}, ${km(total)} km in all, ${km(special)} km against the clock.${!running && start && start > now ? ` The prologue starts in ${Math.ceil((start - now) / 86400e3)} days.` : ''}`;

  const next = <NextCard dk={dakar} now={now} running={running} />;
  const Headlines = ({ head, shown }: { head: ReactNode; shown: number }) => myNews.length > 0 ? <section className="ocard">{head}<div className="onews">{myNews.map((n, i) => <a key={n.id} data-more={i >= shown || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div></section> : null;
  const Head = ({ children, to, label }: { children: ReactNode; to: DakarTab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => setTab(to)}>{label} →</button></div>;
  const r = dakar.rankings, live = r?.edition === dakar.edition, held = ds?.winners.filter(x => !x.cancelled) ?? [];
  const best = (k: 'car' | 'bike') => Object.entries(held.reduce<Record<string, number>>((a, x) => { const n = x[k]?.name; if (n) a[n] = (a[n] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])[0];
  const route = (head: ReactNode) => (
    <section className="ocard" data-full>
      {head}
      <div className="tm-pair" style={{ gap: 24, alignItems: 'stretch' }}>
        <RouteMap dk={dakar} now={now} />
        <DayByDay stages={stages} now={now} />
      </div>
      <div className="osrc">Source: dakar.com · start times approximate</div>
    </section>
  );

  return (
    <>
      <Hero id="dakar" dek={dek} />
      <ScreenTabs tabs={DAKAR_TABS} tab={tab} set={setTab} label="Dakar screens" />
      {tab === 'route' ? <RouteScreen dk={dakar} />
        : tab === 'how' ? <HowScreen />
        : tab === 'power' || tab === 'history' ? (!ds ? <section className="ocard"><p className="dek">Loading…</p></section> : tab === 'power' ? <PowerScreen dk={dakar} s={ds} /> : <><HistoryScreen s={ds} /><DakarPast /></>)
        : tab === 'now' ? <>
          {next}
          <NumbersCard stages={stages} head={<div className="lab">The route in numbers</div>} />
          <LeadersCard dk={dakar} />
          {r?.evolution && <Attrition ev={r.evolution} edition={r.edition} />}
          <Headlines shown={5} head={<h2>From the wire</h2>} />
          {live && <ResultsScreen dk={dakar} />}
          {route(<h2>The {dakar.edition} route, day by day</h2>)}
          {!live && <ResultsScreen dk={dakar} />}
        </> : <Phased id="dakar">
          <section className="ocard" data-full>
            <div className="tm-club">
              <div>
                <h2>Dakar Rally</h2>
                <dl>{([['First edition', '1979'], ['Edition', String(dakar.edition)], ['Dates', first && last ? `${dayShort(Date.parse(first.date))} – ${dayShort(Date.parse(last.date))}` : '–'], ['Route', first && last ? `${first.from} – ${last.to}` : '–'], ['Countries', countries.join(', ') || '–']] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              </div>
              {ds && <div className="tm-honours">{([[held.length, 'editions held'], ...(['car', 'bike'] as const).map(k => [best(k)?.[1], `${best(k)?.[0]}, most wins by ${k}`])] as [number, string][]).map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
            </div>
          </section>
          <Fragment key="next">{next}</Fragment>
          <LeadersCard key="leaders" dk={dakar} head={<Head to="now" label="This edition">{live ? `Leaders after ${r?.stage ? `stage ${r.stage}` : 'the prologue'}` : `Champions of ${r?.edition}`}</Head>} />
          <NumbersCard stages={stages} head={<Head to="route" label="Route">The route in numbers</Head>} />
          {live && r?.evolution && <Attrition key="attrition" ev={r.evolution} edition={r.edition} />}
          {ds && <>
            <MakesCard s={ds} since={2009} head={<Head to="power" label="Manufacturers">The winning makes</Head>} />
            <DakarTally s={ds} k="car" by="make" shown={6} head={<Head to="power" label="Manufacturers">Car wins by make</Head>} />
            <DakarTally s={ds} k="car" by="name" shown={6} head={<Head to="history" label="History">Most wins by car</Head>} />
            <DakarTally s={ds} k="bike" by="name" shown={6} head={<Head to="history" label="History">Most wins by bike</Head>} />
            <LastWinners s={ds} shown={3} head={<Head to="history" label="History">The last winners</Head>} />
          </>}
          <Headlines shown={4} head={<Head to="now" label="This edition">Headlines</Head>} />
          {route(<Head to="route" label="Route">The {dakar.edition} route</Head>)}
        </Phased>}
    </>
  );
}

/** The whole route on the map: bivouacs and the line of every stage. */
function RouteMap({ dk, now }: { dk: DakarData; now: number }) {
  const r = useMemo(() => dakarRoute(dk, now), [dk, Math.floor(now / 3600e3)]);
  return <div className="map f1-map"><Theatre open={() => {}} only="dakar" fit hosts={dk.countries} route={r.stops} lines={r.lines} /></div>;
}

/** The next day of racing with its countdown, and the whole fortnight as a strip of days. */
function NextCard({ dk, now, running }: { dk: DakarData; now: number; running: boolean }) {
  const st = dk.stages;
  const next = st.find(s => racing(s) && Date.parse(s.date) > now - 8 * 3600e3);
  const isNext = (s: DakarStage) => s === next;
  return (
    <section className="ocard s-next" data-first>
      <div className="lab">{running ? 'Rally under way · next stage' : `Dakar ${dk.edition} · the start`}</div>
      {next ? (
        <>
          <h3>{next.label}{marathon(next) ? ' · marathon' : ''}</h3>
          <div className="when">{dayLong(Date.parse(next.date))} · {next.from}{next.to !== next.from ? ` → ${next.to}` : ''}</div>
          <div className="s-cd">{countdown(Date.parse(next.date) - now)}<small>approximate start · {next.specialKm ?? '?'} km special of {next.totalKm ?? '?'}</small></div>
        </>
      ) : <div>The {dk.edition} rally is over.</div>}
      <div className="dk-strip" style={{ gridTemplateColumns: `repeat(${st.length}, minmax(0, 1fr))` }}>
        {st.map((s, i) => {
          const done = !isNext(s) && Date.parse(s.date) < now - 12 * 3600e3;
          const off = s.rest || s.transfer;
          return (
            <span key={i} title={`${dayShort(Date.parse(s.date))} · ${s.label} · ${s.from}${s.to !== s.from ? ` → ${s.to}` : ''}`}
              className={`${off ? 'off' : ''} ${isNext(s) ? 'hot' : ''} ${done ? 'done' : ''}`}>{dayCode(s)}</span>
          );
        })}
      </div>
      {st.length > 0 && <div className="dk-ends"><span>{dayShort(Date.parse(st[0].date))} · {st[0].from}</span><span>{st[st.length - 1].to} · {dayShort(Date.parse(st[st.length - 1].date))}</span></div>}
    </section>
  );
}

/** The route in a few numbers, and how much of it is raced against the clock. */
function NumbersCard({ stages, head }: { stages: DakarStage[]; head: ReactNode }) {
  const days = stages.filter(racing);
  const total = stages.reduce((a, s) => a + (s.totalKm ?? 0), 0), special = stages.reduce((a, s) => a + (s.specialKm ?? 0), 0);
  const longSp = days.reduce<DakarStage | null>((a, s) => ((s.specialKm ?? 0) > (a?.specialKm ?? 0) ? s : a), null);
  const longDay = days.reduce<DakarStage | null>((a, s) => ((s.totalKm ?? 0) > (a?.totalKm ?? 0) ? s : a), null);
  const share = Math.round((special / (total || 1)) * 100);
  return (
    <section className="ocard">
      {head}
      <div className="kpis">
        <div className="kpi"><b>{days.length}</b><span>Racing days</span></div>
        <div className="kpi"><b>{km(special)}</b><span>km timed</span></div>
        <div className="kpi"><b>{km(total)}</b><span>km in all</span></div>
        {longSp && <div className="kpi"><b>{longSp.specialKm}</b><span>km, longest special ({longSp.label})</span></div>}
        {longDay && <div className="kpi"><b>{km(longDay.totalKm ?? 0)}</b><span>km, longest day ({longDay.label})</span></div>}
        <div className="kpi"><b>{share}%</b><span>against the clock</span></div>
      </div>
      <div className="dk-split" aria-label={`${share}% of the distance is timed`}><i style={{ flex: special }} /><i style={{ flex: total - special }} /></div>
      <div className="dk-ends"><span>Specials {km(special)} km</span><span>Liaisons {km(total - special)} km</span></div>
    </section>
  );
}

/** Who leads each category now, or who won it last time, with the margin over the second. */
function LeadersCard({ dk, head }: { dk: DakarData; head?: ReactNode }) {
  const r = dk.rankings;
  if (!r) return null;
  const live = r.edition === dk.edition;
  // The five main categories (the Classic and Future Mission are further down, on Now)
  const cats = Object.keys(r.general).filter(c => CAT_ORDER.indexOf(c) >= 0 && CAT_ORDER.indexOf(c) < 5).sort(byCat);
  return (
    <section className="ocard">
      {head ?? <div className="lab">{live ? `Leaders after ${r.stage ? `stage ${r.stage}` : 'the prologue'}` : `Defending champions · ${r.edition}`}</div>}
      <div className="dk-lead">
        {cats.map(c => {
          const [a, b] = r.general[c] ?? [];
          if (!a) return null;
          const gap = b ? secs(b.gap) : 0;
          const make = makeOfTeam(a.team);
          return (
            <div key={c}>
              <i style={{ background: ink(make) }} />
              <span><small>{c}</small><Score as="b">{a.crew.join(' / ')}</Score> <small>{a.nation} · {make}</small></span>
              {gap > 0 && <Score className="m">{live ? 'leads' : 'won'} by<br /><b>{gapText(gap)}</b></Score>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Every day of the rally as a bar: the timed special dark, the liaison light. */
function DayByDay({ stages, now }: { stages: DakarStage[]; now: number }) {
  const max = Math.max(1, ...stages.map(s => s.totalKm ?? 0));
  const next = stages.find(s => racing(s) && Date.parse(s.date) > now - 8 * 3600e3);
  return (
    <div>
      <p className="dek">Each day's distance: the special against the clock in colour, the liaison on open roads light.</p>
      <div className="dk-days">
        {stages.map((s, i) => {
          const done = s !== next && Date.parse(s.date) < now - 12 * 3600e3;
          const off = s.rest || s.transfer;
          return (
            <div key={i} className={`${s === next ? 'hot' : ''} ${done ? 'done' : ''}`}>
              <span className="d"><b>{dayCode(s)}</b><small>{dayShort(Date.parse(s.date)).split(' ').slice(1).join(' ')}</small></span>
              <span className="b">
                {off ? <em>{s.rest ? `Rest day · ${s.from}` : `Transfer · ${s.from} → ${s.to}`}</em> : (
                  <span className="bar" style={{ width: `${((s.totalKm ?? 0) / max) * 100}%` }} title={`${s.label}: ${s.specialKm ?? '?'} km special of ${s.totalKm ?? '?'} km`}>
                    <i style={{ flex: s.specialKm ?? 0 }} /><i style={{ flex: (s.totalKm ?? 0) - (s.specialKm ?? 0) }} />
                  </span>
                )}
                {!off && <small>{s.from === s.to ? `Loop · ${s.from}` : `${s.from} → ${s.to}`}{marathon(s) ? ' · marathon' : ''}</small>}
              </span>
              <span className="k">{off ? '' : <><b>{s.specialKm ?? '–'}</b>/{s.totalKm ?? '–'}</>}</span>
            </div>
          );
        })}
      </div>
      <div className="olegend"><span><i style={{ background: 'var(--o-s4)', height: 10 }} />Special (km timed)</span><span><i style={{ background: 'color-mix(in srgb, var(--o-s4) 30%, var(--o-card))', height: 10 }} />Liaison (km in all)</span></div>
    </div>
  );
}
