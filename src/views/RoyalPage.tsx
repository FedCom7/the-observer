import { Phased } from '../components/Phased';
import { Fragment, useState, type ReactNode } from 'react';
import { HomeTop, NewsCard, Rank, Src, cut, flow, headTo, ink3, line } from '../components/cards';
import { useWidth } from '../components/charts';
import { Tbc } from '../components/common';
import { RoyalMap, type Pin } from '../components/RoyalMap';
import { Hero } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { RoyalTreeScreen } from './RoyalTree';
import { CeremoniesScreen, FamilyScreen, LongestReigns, ModernHistory, PatronagesScreen, ROYAL, ROYAL_TABS, ReignBand, RoyalHistoryScreen, TravelsScreen, TripsPerYear, WorkloadScreen, first, sum, useRoyalArchive } from './RoyalScreens';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, fmt, hhmm } from '../core/time';
import type { RoyalEvent, RoyalPerson, RoyalWhere } from '../sources/royal';

const TRAVELLERS: [string, string][] = [['king', 'The King'], ['william', 'Prince of Wales'], ['catherine', 'Princess of Wales']];
const KIND_LABEL: Record<RoyalEvent['kind'], string> = { 'state-visit': 'State visit abroad', 'state-visit-in': 'State visit to the UK', trip: 'Official trip', ceremony: 'Ceremony', engagement: 'Engagement', birthday: 'Birthday', anniversary: 'Anniversary' };
const ROYAL_DIARY = 'https://www.royal.uk/media-centre/future-engagements';
const COURT_CIRCULAR = 'https://www.royal.uk/media-centre/court-circulars';

const ageOn = (born: [number, number, number], t: number) => { const d = new Date(t); return d.getFullYear() - born[0] - (d.getMonth() + 1 < born[1] || (d.getMonth() + 1 === born[1] && d.getDate() < born[2]) ? 1 : 0); };
/** Whole days from today: these events have a day, not an hour. */
const inDays = (t: number, now: number) => {
  const d = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;
};
const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/** The Royal Family: the official diary, who is working, the ceremonial year, travels and anything extraordinary. */
export function RoyalPage() {
  const { royal, news, now } = useData();
  const [who, setWho] = useState('all');
  const [all, setAll] = useState(false);
  const [tab, setTab] = useTab(ROYAL_TABS);
  const archive = useRoyalArchive();
  if (!royal) return <Hero id="royal" dek="Loading the royal diary…" />;

  const roster = royal.roster ?? [];
  const byId = new Map(roster.map(p => [p.id, p]));
  const working = roster.filter(p => p.working);
  const retired = roster.filter(p => p.id === 'kent' || p.id === 'alexandra');
  const mine = (people?: string[]) => who === 'all' || !!people?.includes(who);
  const events = royal.events.map(e => ({ ...e, t: Date.parse(e.start) }));
  const upcoming = events.filter(e => e.t > now - 6 * 3600e3);
  const diary = upcoming.filter(e => e.kind !== 'birthday' && e.kind !== 'anniversary');
  const next = diary.find(e => (e.weight ?? 1) >= 2 || e.kind !== 'engagement') ?? diary[0];
  const nextBig = diary.find(e => (e.weight ?? 1) >= 3);
  const today = events.filter(e => e.kind === 'engagement' && sameDay(e.t, now));
  const dates = upcoming.filter(e => e.kind === 'birthday' || e.kind === 'anniversary').slice(0, 12);
  const recent = (royal.recent ?? []).map(r => ({ ...r, t: Date.parse(r.start) })).filter(r => mine(r.people));
  const abroad = events.filter(e => (e.kind === 'trip' || e.kind === 'state-visit') && e.t <= now && now - e.t < 5 * DAY);
  const myNews = news.filter(n => n.passion === 'royal').slice(0, 14);

  const shownDiary = diary.filter(e => mine(e.people) && (all || e.t - now < 45 * DAY));
  const months = new Map<string, typeof shownDiary>();
  shownDiary.forEach(e => { const k = fmt(e.t, { month: 'long', year: 'numeric' }); months.set(k, [...(months.get(k) ?? []), e]); });

  const pins: Pin[] = [
    ...upcoming.filter(e => e.loc && mine(e.people) && e.kind !== 'birthday' && e.kind !== 'anniversary' && e.t - now < 200 * DAY)
      .map(e => ({ id: e.id, t: e.t, who: e.who, title: e.title, place: e.place ?? e.country, loc: e.loc!, weight: e.weight, rough: e.locPrecise === false })),
    ...recent.filter(r => r.loc).map(r => ({ id: r.id, t: r.t, who: r.who, title: r.title, place: r.place, loc: r.loc!, done: true, rough: r.locPrecise === false })),
  ];
  const mostActive = Math.max(1, ...Object.values(royal.activity ?? {}));

  const Head = headTo(setTab);
  const king = byId.get('king');
  const reign = Math.floor((now - Date.UTC(2022, 8, 8)) / (365.25 * DAY));
  const nextCard = (
    <section className="ocard s-next" data-first>
      <div className="lab">Next big occasion</div>
      {nextBig ? (
        <>
          <h3>{nextBig.title}<Tbc e={nextBig} /></h3>
          <div className="when">{dayLong(nextBig.t)}{nextBig.place ? ` · ${nextBig.place}` : ''}</div>
          <div className="s-cd">{countdown(nextBig.t - now)}<small>T-minus</small></div>
        </>
      ) : <div>Nothing announced.</div>}
    </section>
  );
  const alerts = royal.alerts.length > 0 && (
    <section className="ocard" data-full style={{ boxShadow: 'inset 3px 0 0 #ff453a, var(--o-shadow)' }}>
      <div className="lab" style={{ color: '#ff6a60' }}>● Extraordinary news</div>
      <div className="onews">{royal.alerts.map(a => <a key={a.url} className="r" href={a.url} target="_blank" rel="noreferrer"><time>{dayShort(Date.parse(a.time))} · {a.source}</time><p>{a.title}</p></a>)}</div>
    </section>
  );
  const datesCard = (head: ReactNode, shown: number) => (
    <section className="ocard">
      {head}
      <div className="olist">{dates.map((e, i) => <div key={e.id} data-more={i >= shown || undefined} className="r" style={{ gridTemplateColumns: '78px minmax(0, 1fr) auto' }}><time>{dayShort(e.t)}</time><div><b>{e.title}</b></div><span className="x">{inDays(e.t, now)}</span></div>)}</div>
    </section>
  );
  const travels = (head: ReactNode) => (
    <section className="ocard" data-full>
      {head}
      <TravelChart events={events.filter(e => e.kind === 'trip' || e.kind === 'state-visit' || e.kind === 'state-visit-in')} now={now} />
      <Src>State visits and official trips, two months back and the year ahead, as announced · Wikipedia</Src>
    </section>
  );
  const todayCard = (head: ReactNode, coming: number) => (
    <section className="ocard">
      {head}
      {today.map(e => <div key={e.id} style={{ marginBottom: 8, fontSize: 13 }}><b>{e.who}</b> <small style={{ color: ROYAL }}>today</small><br /><span style={{ color: 'var(--o-ink2)' }}>{e.title}{e.place ? ` · ${e.place}` : ''}</span></div>)}
      {!today.length && <p className="dek">No engagement in the Royal Diary today. The King and Queen’s days are often added at short notice.</p>}
      {abroad.map(e => <div key={e.id} style={{ marginBottom: 8, fontSize: 13 }}><b>{e.who}</b><br /><span style={{ color: 'var(--o-ink2)' }}>Abroad: {e.title} · since {dayShort(e.t)}</span></div>)}
      <div className="olist">{diary.filter(e => !today.includes(e)).slice(0, 14).map((e, i) => <div key={e.id} data-more={i >= coming || undefined} className="r" style={{ gridTemplateColumns: '78px minmax(0, 1fr)' }}><time>{dayShort(e.t)}</time><div><b style={{ display: 'block', ...cut }}>{e.title}</b><small>{e.who}{e.place ? ` · ${e.place}` : ''}</small></div></div>)}</div>
    </section>
  );
  const palace = (royal.news ?? []).filter(n => n.image).slice(0, 4);

  return (
    <>
      <Hero id="royal" dek={next ? `Next: ${next.title}${next.who !== 'The Royal Family' ? ` (${next.who})` : ''}, ${dayLong(next.t)}.${nextBig && nextBig !== next ? ` The next big occasion is ${nextBig.title.replace(/ \(.*\)$/, '')} on ${dayShort(nextBig.t)}.` : ''}` : 'No engagements announced.'} />
      <ScreenTabs tabs={ROYAL_TABS} tab={tab} set={setTab} label="Royal Family screens" />
      {tab === 'family' ? <FamilyScreen royal={royal} now={now} />
        : tab === 'tree' ? <RoyalTreeScreen />
        : tab === 'ceremonies' ? <CeremoniesScreen royal={royal} now={now} />
        : tab === 'history' ? <RoyalHistoryScreen now={now} />
        : tab === 'workload' || tab === 'travels' || tab === 'patronages' ? (!archive ? <section className="ocard"><p className="dek">Loading…</p></section>
          : tab === 'workload' ? <WorkloadScreen royal={royal} a={archive} />
          : tab === 'travels' ? <TravelsScreen a={archive} now={now} />
          : <PatronagesScreen royal={royal} a={archive} />)
        : tab === 'now' ? <>
          {alerts}
          {nextCard}
          {todayCard(<h2>In the diary</h2>, 3)}
          {datesCard(<h2>Birthdays and anniversaries</h2>, 5)}
          {(royal.press?.length ?? 0) > 0 && (
            <section className="ocard">
              <h2>Announced in the press</h2>
              <div className="onews">{royal.press!.map(a => <a key={a.url} className="r" href={a.url} target="_blank" rel="noreferrer"><time>{dayShort(Date.parse(a.time))} · {a.source}</time><p>{a.title}</p></a>)}</div>
            </section>
          )}
          <NewsCard news={myNews} now={now} shown={4} head={<h2>From the wire</h2>} />
          <section className="ocard" data-full>
            <h2>Where the royals are</h2>
            <p className="dek">Every engagement in the official Royal Diary (published up to eight weeks ahead), the state visits and trips, and what the Court Circular says they did in the last weeks.</p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '0 0 12px' }}>
              <Chip on={who === 'all'} onClick={() => setWho('all')}>Everyone</Chip>
              {working.map(p => <Chip key={p.id} on={who === p.id} onClick={() => setWho(p.id)}>{p.title.replace(/^The /, '')}</Chip>)}
            </div>
            <div className="tm-pair" style={{ gap: 24 }}>
              <div><RoyalMap pins={pins} now={now} /></div>
              <div>
                <div className="lab">Done recently · Court Circular</div>
                <div className="olist">{recent.slice(0, 9).map(r => (
                  <div key={r.id} className="r" style={{ gridTemplateColumns: '78px minmax(0, 1fr)' }}>
                    <time>{dayShort(r.t)}</time>
                    <div><b>{r.who.replace(/The /g, '')}</b><small style={{ color: 'var(--o-ink2)' }}>{r.title}{cleanPlace(r.place) ? ` · ${cleanPlace(r.place)}` : ''}</small></div>
                  </div>
                ))}{!recent.length && <div style={{ color: 'var(--o-ink2)' }}>Nothing recorded.</div>}</div>
              </div>
            </div>
            <Src>Sources: The Royal Diary and the <a href={COURT_CIRCULAR} target="_blank" rel="noreferrer">Court Circular</a> (royal.uk), Wikipedia. Locations from OpenStreetMap.</Src>
          </section>
          <section className="ocard" data-full>
            <h2>The diary</h2>
            <p className="dek">The Royal Diary gives the day and the place, not the hour. {royal.diaryFetched ? `Read from royal.uk ${dayShort(Date.parse(royal.diaryFetched))}. ` : ''}<a href={ROYAL_DIARY} target="_blank" rel="noreferrer">Official diary</a></p>
            <div style={flow(400)}>{[...months.entries()].map(([m, list]) => <div key={m}>
              <div className="lab" style={{ marginTop: 8 }}>{m}</div>
              <div className="olist">{list.map(e => <div key={e.id} style={{ breakInside: 'avoid' }}><DiaryRow e={e} now={now} /></div>)}</div>
            </div>)}</div>
            {!shownDiary.length && <div style={{ color: 'var(--o-ink2)' }}>Nothing announced{who !== 'all' ? ` for ${byId.get(who)?.title}` : ''} yet.</div>}
            {!all && diary.filter(e => mine(e.people)).length > shownDiary.length && <button className="btn" onClick={() => setAll(true)} style={{ color: 'var(--o-ink)', borderColor: 'var(--o-line)', marginTop: 8 }}>Show everything announced</button>}
          </section>
          <section className="ocard" data-full>
            <h2>The working royals, one by one</h2>
            <p className="dek">Where each of them is today or was last seen (Court Circular), and how many engagements they did in the last three weeks.</p>
            <div style={flow(400)}>{working.map(p => <div key={p.id} className="olist" style={{ breakInside: 'avoid' }}><Person p={p} n={royal.activity?.[p.id] ?? 0} max={mostActive} now={now} where={royal.whereabouts?.[p.id]} today={today.filter(e => e.people?.includes(p.id))} /></div>)}</div>
            {retired.length > 0 && <p className="dek" style={{ fontSize: 13, marginTop: 10 }}>No longer full-time: {retired.map(p => `${p.title} (${p.role.split(';')[1]?.trim() ?? p.role})`).join(' · ')}.</p>}
          </section>
          {travels(<h2>Royal travels</h2>)}
        </> : <Phased id="royal">
          {alerts}
          <HomeTop title="The Royal Family" facts={[
            ['Sovereign', king?.name ?? 'King Charles III'],
            ['On the throne since', '8 September 2022'],
            ['Heir', byId.get('william')?.name ?? '–'],
            ['Next big occasion', nextBig ? `${nextBig.title.replace(/ \(.*\)$/, '').replace(/ at the .*$/, '')}, ${dayShort(nextBig.t)}` : '–'],
          ]} honours={[
            [reign, 'years of Charles III'],
            [working.length, 'working royals'],
            ...(archive?.since ? [[archive.total, `engagements since ${dayShort(Date.parse(archive.since)).split(' ').slice(1).join(' ')}`] as [number, string]] : []),
          ]} />
          <Fragment key="next">{nextCard}</Fragment>
          {todayCard(<Head to="now" label="Diary">In the diary</Head>, 3)}
          {archive && <section className="ocard">
            <Head to="workload" label="Workload">Who works the most</Head>
            <Rank first="190px" last="36px" color={ROYAL} shown={9} rows={Object.keys(archive.kinds).sort((x, y) => sum(archive.kinds[y]) - sum(archive.kinds[x])).map(id => ({ k: id, label: first(byId.get(id)) || id, v: sum(archive.kinds[id]) }))} />
            <Src>Engagements in the Court Circular{archive.since ? ` since ${dayShort(Date.parse(archive.since))}` : ''}</Src>
          </section>}
          <section className="ocard">
            <Head to="family" label="Family & succession">The line of succession</Head>
            {(royal.succession ?? []).map((h, i) => { const id = typeof h === 'string' ? h : h.id, p = id ? byId.get(id) : undefined, name = p?.name ?? (typeof h === 'string' ? h : h.name); return <div key={name} style={{ ...line, gridTemplateColumns: '18px 34px minmax(0, 1fr) auto' }}><b style={{ color: ROYAL }}>{i + 1}</b>{p?.photo ? <img src={p.photo} alt="" loading="lazy" style={{ width: 34, height: 34, objectFit: 'cover', objectPosition: 'top', borderRadius: '50%' }} /> : <span style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--o-grid)', display: 'grid', placeItems: 'center', fontWeight: 700, color: 'var(--o-ink2)' }}>{name.replace(/^(King|Queen|Prince|Princess) /, '')[0]}</span>}<span style={cut}>{name}</span><small style={ink3}>{p ? ageOn(p.born, now) : typeof h === 'string' ? '' : h.years}</small></div>; })}
          </section>
          {datesCard(<Head to="now" label="Diary">Birthdays and anniversaries</Head>, 5)}
          <LongestReigns now={now} shown={8} head={<Head to="history" label="History">The longest reigns</Head>} />
          <NewsCard news={myNews} now={now} shown={4} head={<Head to="now" label="Diary">Headlines</Head>} />
          {palace.length > 0 && <section className="ocard" data-full>
            <h2>From the Palace</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>{palace.map(n => <a key={n.url} href={n.url} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}><img src={n.image!} alt={n.alt ?? ''} loading="lazy" style={{ width: '100%', aspectRatio: '3 / 2', objectFit: 'cover', borderRadius: 8, background: 'var(--o-grid)' }} /><small style={{ ...ink3, display: 'block', margin: '6px 0 2px' }}>{dayShort(Date.parse(n.date))}</small><b style={{ fontSize: 13.5, lineHeight: 1.35 }}>{n.title}</b></a>)}</div>
            <Src>Source: royal.uk</Src>
          </section>}
          {archive && <TripsPerYear a={archive} who="king" head={<Head to="travels" label="Travels">The King’s travels, year by year</Head>} />}
          <ReignBand now={now} head={<Head to="history" label="History">A thousand years of sovereigns</Head>} />
          <ModernHistory head={<Head to="history" label="History">From Elizabeth II to Charles III</Head>} />
        </Phased>}
    </>
  );
}

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button className="btn" aria-pressed={on} onClick={onClick} style={{ color: 'var(--o-ink)', background: on ? 'var(--o-accent-soft)' : 'transparent', borderColor: 'var(--o-line)' }}>{children}</button>
);

function DiaryRow({ e, now }: { e: RoyalEvent & { t: number }; now: number }) {
  const sub = [e.kind === 'engagement' ? e.who : `${KIND_LABEL[e.kind]}${e.who !== 'The Royal Family' ? ` · ${e.who}` : ''}`, e.role, e.place].filter(Boolean).join(' · ');
  return (
    <div className="r">
      <time>{dayShort(e.t)}<small>{e.dayOnly ? 'time not given' : `${e.approxTime ? '≈ ' : ''}${hhmm(e.t)}`}</small></time>
      <div>
        <b title={e.detail}>{e.title}</b><Tbc e={e} />
        <small>{sub}</small>
        {e.link && <small><a href={e.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{e.source?.replace(/^Rule: /, '') ?? 'Source'}</a></small>}
      </div>
      <span className="x">{inDays(e.t, now)}</span>
    </div>
  );
}

const cleanPlace = (p?: string) => (p && p.length < 60 && (p.match(/\(/g) ?? []).length === (p.match(/\)/g) ?? []).length ? p : undefined);

function Person({ p, n, max, now, where, today }: { p: RoyalPerson; n: number; max: number; now: number; where?: RoyalWhere; today: (RoyalEvent & { t: number })[] }) {
  const seen = where?.seen, res = where?.residence;
  const seenT = seen ? Date.parse(seen.t) : 0;
  const ago = (t: number) => { const d = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  return (
    <div className="r" style={{ gridTemplateColumns: '1fr 74px' }}>
      <div>
        <b>{p.title.replace(/^The /, '')}</b>
        <small>{p.name} · {ageOn(p.born, now)}{p.role ? ` · ${p.role}` : ''}</small>
        {today.length > 0 && <small style={{ color: 'var(--o-ink)' }}>Today: {today.map(e => `${e.title}${cleanPlace(e.place) ? `, ${cleanPlace(e.place)}` : ''}`).join(' · ')}</small>}
        {!today.length && seen && <small>Last seen {ago(seenT)}: {seen.title.length > 90 ? `${seen.title.slice(0, 88)}…` : seen.title}{cleanPlace(seen.place) ? ` · ${cleanPlace(seen.place)}` : ''}</small>}
        {res && <small>Audiences at {res.name}, {ago(Date.parse(res.t))} (Court Circular)</small>}
        {p.homes && <small>Homes: {p.homes}</small>}
      </div>
      <div className="x" title={`${n} engagements in the Court Circular`}>
        <div style={{ height: 6, borderRadius: 3, background: 'var(--o-line)', marginBottom: 3 }}><i style={{ display: 'block', height: 6, borderRadius: 3, width: `${(n / max) * 100}%`, background: 'var(--oc-cul)' }} /></div>
        {n}
      </div>
    </div>
  );
}

/** One row per royal, one dot per trip along the months (NYT dot timeline). */
function TravelChart({ events, now }: { events: (RoyalEvent & { t: number })[]; now: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const from = now - 60 * DAY, to = now + 300 * DAY;
  const narrow = W < 520, l = narrow ? 6 : 140, r = narrow ? 6 : 20, rowH = 46, H = TRAVELLERS.length * rowH + 30;
  const x = (t: number) => l + ((t - from) / (to - from)) * (W - l - r);
  const months: number[] = [];
  for (let d = new Date(from); d.getTime() < to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) if (d.getTime() > from) months.push(d.getTime());
  const every = Math.max(1, Math.ceil(30 / ((W - l - r) / 12)));
  return (
    <div ref={ref} className="ochart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Royal travels by person">
        {months.map(m => (
          <g key={m}><line x1={x(m)} x2={x(m)} y1={4} y2={H - 22} stroke="var(--o-grid)" />{new Date(m).getMonth() % every === 0 && x(m) < W - 24 && <text x={x(m) + 3} y={H - 6}>{new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(m)}</text>}</g>
        ))}
        <line x1={x(now)} x2={x(now)} y1={0} y2={H - 22} stroke="var(--o-accent)" strokeWidth={2} />
        <text x={x(now) + 4} y={10} style={{ fill: 'var(--o-accent)', fontWeight: 700 }}>Today</text>
        {TRAVELLERS.map(([id, label], i) => {
          const y = 20 + i * rowH;
          return (
            <g key={id}>
              <text x={0} y={narrow ? y - 11 : y + 4} style={{ fill: 'var(--o-ink)', fontWeight: 600, fontSize: 12 }}>{label}</text>
              <line x1={l} x2={W - r} y1={y} y2={y} stroke="var(--o-line)" />
              {events.filter(e => e.people?.includes(id) && e.t > from && e.t < to).map(e => (
                <g key={e.id}>
                  <circle cx={x(e.t)} cy={y} r={e.kind.startsWith('state') ? 7 : 5} fill={e.kind === 'state-visit-in' ? 'var(--o-card)' : 'var(--oc-cul)'} stroke="var(--oc-cul)" strokeWidth={2} opacity={e.t < now ? 0.5 : 1}>
                    <title>{`${dayShort(e.t)} · ${e.title}`}</title>
                  </circle>
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="olegend" style={{ marginTop: 6 }}>
        <span><i style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--oc-cul)' }} />State visit or trip abroad</span>
        <span><i style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--o-card)', boxShadow: 'inset 0 0 0 2px var(--oc-cul)' }} />Hosting a state visit</span>
      </div>
    </div>
  );
}
