import { Phased } from '../components/Phased';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { HomeTop, Mark, NewsCard, Rank, Src, cut, flow, headTo, ink3, line, num } from '../components/cards';
import { Chips, ScreenTabs, useTab } from '../components/tabs';
import { BrandsScreen, CITY, CitiesScreen, CollectionsScreen, DayBars, FASHION_TABS, HowScreen as FashionHow, Milestones, Reviewed, type FashionFile } from './FashionScreens';
import { ocol, Hero } from '../components/sheet';
import { Tbc } from '../components/common';
import { useData } from '../core/store';
import { DAY, countdown, dayShort, fmt, hhmm } from '../core/time';
import { CITIES, KIND_NAME, weekEnd, weekName, weekStart, weekState, type FashionCity, type FashionWeek } from '../sources/fashion';

const dayRange = (w: FashionWeek) => `${dayShort(weekStart(w)).replace(/^\w+ /, '')} – ${dayShort(weekEnd(w) - DAY).replace(/^\w+ /, '')}`;
const CITY_TZ: Record<FashionCity, string> = { 'New York': 'America/New_York', London: 'Europe/London', Milan: 'Europe/Rome', Paris: 'Europe/Paris' };
const KIND_MARK = { women: 'W', men: 'M', couture: 'C' } as const;
const caps = (s: string) => s.toLowerCase().replace(/(^|[\s'’(.-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** The season as WWD writes it in its addresses: "Spring/Summer 2027" → "spring-2027". */
const slugOf = (w: FashionWeek) => `${w.kind === 'men' ? 'mens-' : w.kind === 'couture' ? 'couture-' : ''}${/Spring/.test(w.season) ? 'spring' : 'fall'}-${w.season.match(/\d{4}/)?.[0]}`;
const shortWeek = (w: FashionWeek) => `${w.city}${w.kind === 'men' ? ' men' : w.kind === 'couture' ? ' couture' : ''}`;
const shortSeason = (w: FashionWeek) => w.season.replace(/^Haute Couture /, '').replace(/^Spring\/Summer\s*/, 'SS ').replace(/^Autumn\/Winter\s*/, 'FW ').replace(/(\d{4})-\d{4}/, '$1');

/** Fashion weeks of the Big 4: when each one runs, who shows and when. */
export function FashionPage() {
  const { fashion, news, now } = useData();
  const [pick, setPick] = useState<string>();
  const [onlyShows, setOnlyShows] = useState(true);
  const [all, setAll] = useState(false);
  const [tab, setTab] = useTab(FASHION_TABS);

  const weeks = useMemo(() => fashion?.weeks ?? [], [fashion]);
  const current = weeks.filter(w => weekState(w, now) === 'in');
  const upcoming = weeks.filter(w => weekState(w, now) === 'pre');
  const past = weeks.filter(w => weekState(w, now) === 'post');
  const next = upcoming[0];
  const withShows = useMemo(() => weeks.filter(w => fashion?.shows.some(s => s.week === w.id)), [weeks, fashion]);
  // The week on now, then the first one coming whose calendar is out, then the last one held
  const shown = weeks.find(w => w.id === pick) ?? current.find(w => withShows.includes(w)) ?? withShows.find(w => weekState(w, now) === 'pre') ?? withShows.at(-1);
  const shows = useMemo(() => (fashion?.shows ?? []).filter(s => s.week === shown?.id && (!onlyShows || s.type === 'show')).sort((a, b) => a.start.localeCompare(b.start)), [fashion, shown, onlyShows]);
  const myNews = news.filter(n => n.passion === 'fashion').slice(0, 16);
  if (!fashion) return <Hero id="fashion" dek="Loading the fashion calendar…" />;

  const file = fashion as unknown as FashionFile;
  const Head = headTo(setTab);
  const tz = shown ? CITY_TZ[shown.city] : 'Europe/Rome';
  const days = new Map<string, typeof shows>();
  shows.forEach(s => { const k = fmt(Date.parse(s.start), { weekday: 'long', day: 'numeric', month: 'long' }, tz); days.set(k, [...(days.get(k) ?? []), s]); });
  const coming = [...current, ...upcoming];
  const year = weeks.filter(w => weekEnd(w) > now && weekStart(w) < now + 365 * DAY);
  const houses = new Set(fashion.shows.map(s => s.brand.toLowerCase().replace(/[^a-z0-9]/g, ''))).size;
  const first = withShows.find(w => weekState(w, now) !== 'post');

  const nextCard = (
    <section className="ocard s-next" data-first>
      <div className="lab">{current.length ? 'On now' : 'Next fashion week'}</div>
      {coming[0] ? (() => {
        const w = coming[0], on = weekState(w, now) === 'in';
        return (
          <>
            <h3>{weekName(w)}{w.tbc && <Tbc e={{ tbc: true }} />}</h3>
            <div className="when">{w.season} · {dayRange(w)}{w.tbc ? ' · expected window' : ''}</div>
            <div className="s-cd">{on ? `Day ${Math.floor((now - weekStart(w)) / DAY) + 1}` : countdown(weekStart(w) - now)}<small>{on ? `of ${Math.round((weekEnd(w) - weekStart(w)) / DAY)}` : 'T-minus'}</small></div>
          </>
        );
      })() : <div>Nothing scheduled.</div>}
    </section>
  );
  const capitals = (head: ReactNode) => (
    <section className="ocard">
      {head}
      {CITIES.map(c => {
        const w = coming.find(x => x.city === c);
        return (
          <div key={c} style={{ ...line, gridTemplateColumns: '80px minmax(0, 1fr) auto' }}>
            <b><Mark c={CITY[c]} />{c}</b>
            <span style={cut}>{w ? <>{KIND_NAME[w.kind]} <small style={ink3}>{shortSeason(w)}</small></> : <span style={ink3}>—</span>}</span>
            <span style={{ ...num, whiteSpace: 'nowrap' }}>{w ? <>{dayRange(w)}{w.tbc && <> <Tbc e={{ tbc: true }} /></>}</> : ''}</span>
          </div>
        );
      })}
    </section>
  );
  const sizes = (head: ReactNode) => (
    <section className="ocard">
      {head}
      <Rank first="150px" last="34px" rows={[...withShows].reverse().map(w => ({ k: w.id, label: <>{shortWeek(w)} <small style={ink3}>{shortSeason(w)}</small></>, v: fashion.shows.filter(s => s.week === w.id && s.type === 'show').length, color: CITY[w.city], title: `${weekName(w)}, ${w.season}` }))} />
      <Src>Runway shows on the organiser's calendar</Src>
    </section>
  );
  const calendar = (head: ReactNode, shownRows: number) => (
    <section className="ocard">
      {head}
      <div className="olist">
        {coming.map((w, i) => (
          <div key={w.id} data-more={i >= shownRows || undefined} className="r" style={{ gridTemplateColumns: '112px minmax(0, 1fr) auto' }}>
            <time>{dayRange(w)}<small>{fmt(weekStart(w), { year: 'numeric' })}</small></time>
            <div><b>{weekName(w)}</b><Tbc e={w} /><small>{w.season}{w.official ? ` · ${w.official}` : ''}</small></div>
            <span className="x">{weekState(w, now) === 'in' ? <span className="tag-live">ON NOW</span> : w.link ? <a href={w.link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>in {countdown(weekStart(w) - now).split(' ')[0]}</a> : `in ${countdown(weekStart(w) - now).split(' ')[0]}`}</span>
          </div>
        ))}
      </div>
    </section>
  );
  const yearCard = (head: ReactNode) => (
    <section className="ocard" data-full>
      {head}
      <Year weeks={weeks} now={now} />
      <Src>W womenswear, M menswear, C haute couture; hatched: expected, not announced yet. Source: CFDA (New York), British Fashion Council (London), Camera Nazionale della Moda Italiana (Milan), FHCM (Paris)</Src>
    </section>
  );
  const last = past.at(-1);

  return (
    <>
      <Hero id="fashion" dek={current.length
        ? `On now: ${current.map(weekName).join(' and ')}.${next ? ` Next: ${weekName(next)}, ${dayRange(next)}.` : ''}`
        : next ? `Next: ${weekName(next)}, ${dayRange(next)}${next.tbc ? ' (dates expected, not announced yet)' : ''}.` : 'The four capitals of fashion: New York, London, Milan and Paris.'} />
      <ScreenTabs tabs={FASHION_TABS} tab={tab} set={setTab} label="Fashion screens" />
      {tab === 'cities' ? <CitiesScreen d={file} now={now} /> : tab === 'brands' ? <BrandsScreen d={file} /> : tab === 'collections' ? <CollectionsScreen d={file} /> : tab === 'how' ? <FashionHow />
        : tab === 'now' ? <>
          {nextCard}
          {capitals(<h2>Next in each capital</h2>)}
          {last && <section className="ocard">
            <div className="lab">Last week held</div>
            <h3 style={{ margin: 0, fontSize: 18 }}>{weekName(last)}</h3>
            <div className="when" style={{ color: 'var(--o-ink2)', fontSize: 13 }}>{last.season} · {dayRange(last)}</div>
            <div className="kpis" style={{ marginTop: 12 }}>
              <div className="kpi"><b>{fashion.shows.filter(s => s.week === last.id && s.type === 'show').length || '—'}</b><span>Runway shows</span></div>
              <div className="kpi"><b>{fashion.shows.filter(s => s.week === last.id && s.type !== 'show').length || '—'}</b><span>Presentations</span></div>
              <div className="kpi"><b>{fashion.collections.filter(c => c.city === last.city && c.season === slugOf(last)).length || '—'}</b><span>Reviewed (WWD)</span></div>
            </div>
          </section>}
          {calendar(<h2>Coming up, all four capitals</h2>, 6)}
          {sizes(<h2>How big each week is</h2>)}
          <NewsCard news={myNews} now={now} shown={4} head={<h2>From the wire</h2>} />
          {yearCard(<><h2>The fashion year</h2><p className="dek">Every week of the Big 4, from a month back to a year ahead.</p></>)}
          <section className="ocard" data-full>
            <h2>Runway schedule{shown ? ` · ${weekName(shown)}, ${shown.season}` : ''}</h2>
            {shown ? (
              <>
                <Chips label="Week" items={[...withShows].reverse().map(w => ({ k: w.id, label: `${shortWeek(w)} · ${shortSeason(w)}` }))} value={shown.id} set={id => { setPick(id); setAll(false); }} />
                <p className="dek">{dayRange(shown)}. {fashion.shows.filter(s => s.week === shown.id && s.type === 'show').length} runway shows and {fashion.shows.filter(s => s.week === shown.id && s.type === 'presentation').length} presentations on the organiser's calendar. Times are {tz === 'Europe/Rome' ? 'Rome' : `${shown.city} local`} time.</p>
                <label style={{ fontSize: 13, color: 'var(--o-ink2)', display: 'inline-flex', gap: 6, marginBottom: 8 }}>
                  <input type="checkbox" checked={onlyShows} onChange={e => setOnlyShows(e.target.checked)} /> Runway shows only
                </label>
                <div style={flow(300)}>{[...days.entries()].slice(0, all ? undefined : 6).map(([d, list]) => (
                  <div key={d} style={{ marginBottom: 12 }}>
                    <div className="lab" style={{ breakAfter: 'avoid' }}>{d}</div>
                    {list.map(s => (
                      <div key={s.id} style={{ ...line, gridTemplateColumns: '44px minmax(0, 1fr) auto', padding: '4px 0', breakInside: 'avoid' }}>
                        <span style={ink3}>{hhmm(Date.parse(s.start), tz)}</span>
                        <span style={cut} title={[s.place, s.note].filter(Boolean).join(' · ')}><b>{s.link ? <a href={s.link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{caps(s.brand)}</a> : caps(s.brand)}</b>{(s.place || (s.note && s.note !== 'by invitation')) && <small style={ink3}> · {[s.place, s.note].filter(x => x && x !== 'by invitation').join(' · ')}</small>}</span>
                        <small style={ink3}>{s.live ? 'live' : s.type === 'show' ? '' : 'presentation'}</small>
                      </div>
                    ))}
                  </div>
                ))}</div>
                {days.size > 6 && <button className="btn" onClick={() => setAll(!all)} style={{ color: 'var(--o-ink)', borderColor: 'var(--o-line)', textTransform: 'none', letterSpacing: 0 }}>{all ? 'Show fewer days' : `Show all ${days.size} days`}</button>}
                {!shows.length && <div style={{ color: 'var(--o-ink2)' }}>No listing for this week.</div>}
                <Src>Source: {shown.city === 'Paris' ? 'FHCM calendar' : shown.city === 'Milan' ? 'Camera Nazionale della Moda Italiana calendar' : 'British Fashion Council schedule'}. Show-by-show schedules come out two to three weeks before each week. New York's detailed calendar is a CFDA subscription, so only its dates are tracked; its collections show up among the reviews.</Src>
              </>
            ) : <p className="dek">No show schedule yet.</p>}
          </section>
          <CollectionsScreen d={file} />
        </> : <Phased id="fashion">
          <HomeTop title="The fashion weeks" facts={[
            [current.length ? 'On now' : 'Next', coming[0] ? weekName(coming[0]) : '–'],
            ['Dates', coming[0] ? `${dayRange(coming[0])} ${fmt(weekStart(coming[0]), { year: 'numeric' })}` : '–'],
            ['Season on the runway', coming[0]?.season ?? '–'],
            ['Capitals', CITIES.join(', ')],
          ]} honours={[[year.length, 'weeks in the next year'], [fashion.shows.filter(s => s.type === 'show').length, 'shows on file'], [houses, 'houses on file']]} />
          <Fragment key="next">{nextCard}</Fragment>
          {capitals(<Head to="cities" label="Cities">Next in each capital</Head>)}
          {first && <section className="ocard">
            <Head to="now" label="Calendar">{`Who opens ${weekName(first).replace(/ (?:Fashion|Haute Couture) Week$/, '')}`}</Head>
            {fashion.shows.filter(s => s.week === first.id && s.type === 'show').sort((a, b) => a.start.localeCompare(b.start)).slice(0, 24).map((s, i) => <div key={s.id} data-more={i >= 7 || undefined} style={{ ...line, gridTemplateColumns: '132px minmax(0, 1fr)' }}><span style={ink3}>{dayShort(Date.parse(s.start))} {hhmm(Date.parse(s.start), CITY_TZ[first.city])}</span><b style={cut}>{caps(s.brand)}</b></div>)}
          </section>}
          {sizes(<Head to="brands" label="Brands">How big each week is</Head>)}
          <Reviewed d={file} shown={6} head={<Head to="collections" label="Collections">The latest reviews</Head>} />
          <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="Calendar">Headlines</Head>} />
          <Milestones shown={5} head={<Head to="how" label="How it works">How the weeks were born</Head>} />
          {yearCard(<Head to="now" label="Calendar">The fashion year</Head>)}
          <DayBars d={file} now={now} head={<Head to="cities" label="Cities">Shows per day, week by week</Head>} />
        </Phased>}
    </>
  );
}

/** One row per capital on a shared time axis, from 30 days back to a year ahead. */
function Year({ weeks, now }: { weeks: FashionWeek[]; now: number }) {
  const a = now - 30 * DAY, b = now + 365 * DAY;
  const pct = (t: number) => `${(Math.min(Math.max(t, a), b) - a) / (b - a) * 100}%`;
  const months: number[] = [];
  for (let d = new Date(a); d < new Date(b); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) if (+d > a) months.push(+d);
  const color = ocol('fashion');
  return (
    <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '74px 1fr', rowGap: 8, fontSize: 12 }}>
      <div />
      <div style={{ position: 'relative', height: 16 }}>
        {months.filter(m => m < b - 12 * DAY).map(m => <span key={m} style={{ position: 'absolute', left: pct(m), color: 'var(--o-ink3)', transform: 'translateX(-1px)' }}>{new Date(m).getMonth() === 0 ? `’${String(new Date(m).getFullYear()).slice(2)}` : fmt(m, { month: 'narrow' })}</span>)}
      </div>
      {CITIES.map(c => (
        <div key={c} style={{ display: 'contents' }}>
          <div style={{ color: 'var(--o-ink2)', alignSelf: 'center' }}>{c}</div>
          <div style={{ position: 'relative', height: 26, borderRadius: 6, background: 'var(--o-line)', opacity: 1, overflow: 'hidden' }}>
            {months.map(m => <i key={m} style={{ position: 'absolute', left: pct(m), top: 0, bottom: 0, width: 1, background: 'var(--o-card)' }} />)}
            {weeks.filter(w => w.city === c && weekEnd(w) > a && weekStart(w) < b).map(w => {
              const l = (Math.max(weekStart(w), a) - a) / (b - a) * 100;
              const wd = Math.max((Math.min(weekEnd(w), b) - Math.max(weekStart(w), a)) / (b - a) * 100, 1.3);
              return (
                <span key={w.id} title={`${weekName(w)} · ${w.season} · ${dayRange(w)}${w.tbc ? ' (expected)' : ''}`}
                  style={{ position: 'absolute', left: `${l}%`, width: `${wd}%`, top: 3, bottom: 3, borderRadius: 4, display: 'grid', placeItems: 'center', fontSize: 10.5, fontWeight: 700, color: '#fff',
                    background: w.tbc ? `repeating-linear-gradient(45deg, ${color}, ${color} 3px, transparent 3px, transparent 6px)` : color, opacity: weekState(w, now) === 'post' ? 0.45 : 1, boxShadow: w.tbc ? `inset 0 0 0 1px ${color}` : undefined }}>
                  <span style={{ color: w.tbc ? color : '#fff', background: w.tbc ? 'var(--o-card)' : 'transparent', borderRadius: 3, padding: w.tbc ? '0 3px' : 0 }}>{KIND_MARK[w.kind]}</span>
                </span>
              );
            })}
            <i style={{ position: 'absolute', left: pct(now), top: 0, bottom: 0, width: 2, background: '#ff453a' }} />
          </div>
        </div>
      ))}
    </div>
  );
}


