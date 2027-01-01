import { Phased } from '../components/Phased';
import type { ReactNode } from 'react';
import { GOLD, HomeTop, Rank, Src, cut, headTo, ink3, line } from '../components/cards';
import { evenGrid } from '../components/evenGrid';
import { ScreenTabs, useTab } from '../components/tabs';
import { useWidth } from '../components/charts';
import { Hero } from '../components/sheet';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, fmt, hhmm } from '../core/time';
import { fullHistory, historyTime, productName, upcomingEvents, type AppleData, type AppleRelease, type AppleUpcoming } from '../sources/apple';
import { EventsScreen, NewsroomScreen, ProductsScreen, RumorsScreen, SoftwareScreen, StockScreen, Ago, KindTag, PriceChart, RevenueBars, RhythmChart, clockStatus, clocksOf, osStatus } from './AppleScreens';

export const TABS = [['home', 'Home'], ['now', 'Latest'], ['events', 'Events'], ['products', 'Products'], ['software', 'Software'], ['newsroom', 'Newsroom'], ['rumors', 'Rumours'], ['aapl', 'AAPL']] as const;
const fullDate = (t: number) => fmt(t, { day: 'numeric', month: 'short', year: 'numeric' });

/** Apple: the next keynote, every launch from announcement to stores, and the history, software, Newsroom, rumours and stock around them. */
export function ApplePage() {
  const { apple, now } = useData();
  const [tab, setTab] = useTab(TABS);
  if (!apple) return <Hero id="apple" dek="Loading Apple…" />;
  const next = upcomingEvents(apple, now)[0];
  const last = [...fullHistory(apple)].reverse().find(e => historyTime(e) < now);
  const toStores = apple.releases.filter(r => r.available && Date.parse(r.available) > now);
  return (
    <>
      <Hero id="apple" dek={<>
        {next ? `Next: ${eventName(next)}, ${dayLong(next.start)} at ${hhmm(next.start)} Rome time${next.city && next.city !== 'Cupertino' ? `, in ${next.city}` : ''}.` : `No event announced${last ? `; the last was ${last.tagline ? `“${last.tagline}”` : last.title}, ${Math.floor((now - historyTime(last)) / DAY)} days ago` : ''}.`}
        {toStores.length ? ` ${toStores.length} product${toStores.length > 1 ? 's' : ''} still to reach stores.` : ''}
        {apple.stock?.nextEarnings && Date.parse(apple.stock.nextEarnings) > now ? ` Quarterly results expected ${dayShort(Date.parse(apple.stock.nextEarnings))}.` : ''}
      </>} />
      <ScreenTabs tabs={TABS} tab={tab} set={setTab} label="Apple screens" />
      {tab === 'events' ? <EventsScreen d={apple} now={now} />
        : tab === 'products' ? <ProductsScreen d={apple} now={now} />
          : tab === 'software' ? <SoftwareScreen d={apple} now={now} />
            : tab === 'newsroom' ? <NewsroomScreen d={apple} />
              : tab === 'rumors' ? <RumorsScreen d={apple} />
                : tab === 'aapl' ? <StockScreen d={apple} now={now} />
                  : tab === 'now' ? <NowScreen d={apple} now={now} /> : <HomeScreen d={apple} now={now} go={setTab} />}
    </>
  );
}

const eventName = (e: AppleUpcoming) => e.tagline ? `“${e.tagline}”` : e.title;

interface Milestone { r: AppleRelease; what: 'Pre-orders' | 'In stores'; t: number }

function NextEvent({ d, now }: { d: AppleData; now: number }) {
  const next = upcomingEvents(d, now)[0];
  const live = next && next.start <= now;
  const lastEvent = [...fullHistory(d)].reverse().find(e => historyTime(e) < now);
  return (
    <section className="ocard s-next" data-first>
          <div className="lab">{live ? 'Live now' : 'Next Apple event'}</div>
          {next ? (
            <>
              {next.invite?.image && <a href={next.invite.page ?? 'https://appleinvitearchive.com/'} target="_blank" rel="noreferrer"><img src={next.invite.image} alt={`Invitation: ${next.tagline ?? next.title}`} style={{ width: '100%', borderRadius: 12, marginBottom: 10, display: 'block', background: 'var(--o-grid)' }} /></a>}
              <h3>{eventName(next)}</h3>
              <div className="when">{next.title} · {dayLong(next.start)} · {hhmm(next.start)} Rome{next.city ? ` · ${next.city}` : ''}</div>
              {live ? <a className="s-cd" href={next.link} target="_blank" rel="noreferrer" style={{ color: 'var(--o-accent)' }}>{next.official ? 'Watch on apple.com ›' : 'Follow the news ›'}</a>
                : <div className="s-cd">{countdown(next.start - now)}<small>T-minus{next.official ? '' : ' · time as usual, 10 a.m. Pacific'}</small></div>}
              {!next.official && <div className="osrc">{next.invite ? `Invitation sent ${next.invite.invited ? dayShort(Date.parse(next.invite.invited)) : ''} (appleinvitearchive.com)` : 'Invitation'}{next.sources.length ? `, reported by ${[...new Set(next.sources.map(x => x.source))].slice(0, 3).join(', ')}` : ''}. Not on apple.com/apple-events yet.</div>}
            </>
          ) : (
            <>
              <h3 style={{ color: 'var(--o-ink2)' }}>Not announced yet</h3>
              <div className="when">Apple sends invitations about a week ahead; the countdown starts here as soon as apple.com lists the event.</div>
              {lastEvent && <div className="s-cd" style={{ fontSize: 30 }}>{Math.floor((now - historyTime(lastEvent)) / DAY)} days<small>since {lastEvent.tagline ? `“${lastEvent.tagline}”` : lastEvent.title}, {fullDate(historyTime(lastEvent))}</small></div>}
            </>
          )}
        </section>
  );
}

function Results({ d, now }: { d: AppleData; now: number }) {
  const earnings = d.stock?.nextEarnings ? Date.parse(d.stock.nextEarnings) : null;
  const eps = d.stock?.nextEarningsNote?.match(/consensus EPS forecast for the quarter is (\$\d+(?:\.\d+)?)/)?.[1];
  return (
    <section className="ocard">
          <div className="lab">Quarterly results</div>
          {earnings && earnings > now ? (
            <>
              <h3 style={{ margin: 0 }}>{fmt(earnings, { month: 'long' })} report</h3>
              <div className="when">{dayLong(earnings)} · call {hhmm(earnings)} Rome · expected date</div>
              <div className="s-cd" style={{ fontSize: 30 }}>{countdown(earnings - now)}</div>
              {eps && <div className="osrc">Analysts' consensus: {eps} per share (Zacks, via Nasdaq)</div>}
            </>
          ) : <div style={{ color: 'var(--o-ink2)' }}>Next date not published yet.</div>}
          {d.stock && <div className="osrc">AAPL ${d.stock.price.toFixed(2)} · <span style={{ color: d.stock.change >= 0 ? 'var(--oc-out)' : 'var(--oc-mil)' }}>{d.stock.change >= 0 ? '+' : ''}{d.stock.pct.toFixed(2)}%</span></div>}
        </section>
  );
}

const Newsroom = ({ d, shown, head }: { d: AppleData; shown: number; head: ReactNode }) => (
  <section className="ocard">
    {head}
    <div className="onews">{d.news.slice(0, 16).map((n, i) => <a key={n.url} data-more={i >= shown || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{dayShort(Date.parse(n.time))}{n.kind && <KindTag kind={n.kind} />}</time><p>{n.title}</p></a>)}</div>
  </section>
);
const Rumours = ({ d, shown, head }: { d: AppleData; shown: number; head: ReactNode }) => {
  const list = [...(d.gurman ?? []).filter(g => g.bloomberg && !/^Watch |podcast/i.test(g.title)).slice(0, 3).map(g => ({ ...g, source: 'Bloomberg', gurman: true })), ...d.rumors.filter(r => r.rumor).slice(0, 14).map(r => ({ ...r, gurman: false }))];
  return (
    <section className="ocard">
      {head}
      <div className="onews">{list.map((g, i) => <a key={g.url} data-more={i >= shown || undefined} className="r" href={g.url} target="_blank" rel="noreferrer"><time><Ago t={Date.parse(g.time)} /> · {g.source}{g.gurman && <span className="tbc">GURMAN</span>}</time><p>{g.title}</p></a>)}</div>
      <Src>Reports, not announcements</Src>
    </section>
  );
};
/** The products that reached the stores last, from the list of every release. */
const LatestProducts = ({ d, now, shown, head }: { d: AppleData; now: number; shown: number; head: ReactNode }) => {
  const list = d.lines.flatMap(l => l.releases.map(r => ({ ...r, line: l.name }))).filter(r => Date.parse(r.date) <= now).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 18);
  return <section className="ocard">{head}{list.map((r, i) => <div key={r.line + r.date} title={r.models.join(', ')} data-more={i >= shown || undefined} style={{ ...line, gridTemplateColumns: '92px minmax(0, 1fr)' }}><span style={ink3}>{fullDate(Date.parse(r.date))}</span><span style={cut}><b>{r.line}</b> <small style={ink3}>{r.models[0]}{r.models.length > 1 ? ` and ${r.models.length - 1} more` : ''}</small></span></div>)}</section>;
};
/** The lines that have waited the longest, against their own cycle. */
const Waiting = ({ d, now, shown, head }: { d: AppleData; now: number; shown: number; head: ReactNode }) => {
  const list = clocksOf(d, now).filter(c => c.cycle && !c.coming).slice(0, 14);
  return <section className="ocard">{head}<Rank shown={shown} first="110px" last="96px" rows={list.map(c => ({ k: c.name, label: c.name, v: Math.min(2.5, c.ratio), color: clockStatus(c).color, title: `${Math.round(c.since)} days since the last update; it usually takes ${Math.round(c.cycle!)}`, text: <small style={ink3}>{Math.round(c.since)}d of {Math.round(c.cycle!)}</small> }))} /><Src>Days since the last update, against the usual cycle</Src></section>;
};
const Systems = ({ d, head }: { d: AppleData; head: ReactNode }) => (
  <section className="ocard">{head}{osStatus(d).map(s => <div key={s.os} style={{ ...line, gridTemplateColumns: '80px minmax(0, 1fr) auto' }}><b>{s.os}</b><span>{s.release?.version ?? '–'}{s.release && <small style={ink3}> {dayShort(Date.parse(s.release.time))}</small>}</span>{s.testing ? <small style={{ color: 'var(--o-s4)' }}>{s.testing.version} {s.testing.stage === 'rc' ? 'RC' : `beta ${s.testing.n}`}</small> : <span />}</div>)}</section>
);

function HomeScreen({ d, now, go }: { d: AppleData; now: number; go: (t: typeof TABS[number][0]) => void }) {
  const Head = headTo(go);
  const events = fullHistory(d), past = events.filter(e => historyTime(e) < now), last = past[past.length - 1];
  const quarters = d.earnings.filter(r => r.revenue && r.q);
  const years = Object.entries(quarters.reduce<Record<number, number[]>>((a, q) => ((a[q.fy] ??= []).push(q.revenue!), a), {})).filter(([, v]) => v.length === 4).map(([y, v]) => [+y, v.reduce((a, b) => a + b, 0)] as const);
  const fy = years[years.length - 1];
  const acc = [...(d.accounts ?? [])].reverse().find(a => a.products && Object.values(a.products).every(v => v)), sum = acc ? Object.values(acc.products!).reduce<number>((a, b) => a + (b ?? 0), 0) : 0;
  const ios = osStatus(d).find(s => s.os === 'iOS')?.release;
  const phone = d.lines.filter(l => /^iPhone/.test(l.name)).flatMap(l => l.releases).filter(r => Date.parse(r.date) <= now).sort((a, b) => b.date.localeCompare(a.date))[0];
  return (
    <Phased id="apple">
      <HomeTop title="Apple" facts={[
        ...(last ? [['Last event', `${last.tagline ? `“${last.tagline}”` : last.title}, ${fullDate(historyTime(last))}`] as [string, ReactNode]] : []),
        ...(phone ? [['Newest iPhone', phone.models[0]] as [string, ReactNode]] : []),
        ...(ios ? [['iOS', ios.version] as [string, ReactNode]] : []),
        ...(d.stock ? [['AAPL', `$${d.stock.price.toFixed(2)} (${d.stock.pct >= 0 ? '+' : ''}${d.stock.pct.toFixed(1)}%)`] as [string, ReactNode]] : []),
      ]} honours={[[past.length, 'events since 1984'], [d.archiveCount.toLocaleString('en-GB'), 'Newsroom stories'], ...(fy ? [[`$${Math.round(fy[1])}B`, `revenue, fiscal ${fy[0]}`] as [ReactNode, string]] : [])]} />
      <NextEvent key="next" d={d} now={now} />
      <Results key="results" d={d} now={now} />
      <LatestProducts d={d} now={now} shown={7} head={<Head to="products" label="Products">The latest products</Head>} />
      <Waiting d={d} now={now} shown={7} head={<Head to="products" label="Products">Waiting for an update</Head>} />
      <Systems d={d} head={<Head to="software" label="Software">Systems</Head>} />
      <Newsroom d={d} shown={4} head={<Head to="newsroom" label="Newsroom">From Apple</Head>} />
      <Rumours d={d} shown={4} head={<Head to="rumors" label="Rumours">The rumour mill</Head>} />
      {acc && <section className="ocard"><Head to="aapl" label="AAPL">Who sells the most</Head><Rank last="92px" rows={Object.entries(acc.products!).sort((a, b) => b[1]! - a[1]!).map(([k, v]) => ({ k, label: k, v: v!, text: <>${(v! / 1000).toFixed(1)}B <small style={ink3}>{Math.round((v! / sum) * 100)}%</small></> }))} /><Src>Net sales, Q{acc.q} of fiscal {acc.fy}</Src></section>}
      <section className="ocard"><Head to="events" label="Events">The last events</Head>{[...past].reverse().slice(0, 16).map((e, i) => <div key={e.date + e.title} data-more={i >= 6 || undefined} style={{ ...line, gridTemplateColumns: '92px minmax(0, 1fr)' }}><span style={ink3}>{fullDate(historyTime(e))}</span><b style={cut}>{e.tagline ? `“${e.tagline}”` : e.title}</b></div>)}</section>
      <section className="ocard"><Head to="aapl" label="AAPL">Revenue by fiscal year</Head><Rank shown={8} first="60px" last="56px" color={GOLD} rows={[...years].reverse().slice(0, 16).map(([y, v]) => ({ k: String(y), label: String(y), v, text: `$${Math.round(v)}B` }))} /></section>
      <section className="ocard" data-full><Head to="events" label="Events">Every Apple event since 1984</Head><RhythmChart events={events} onSel={() => go('events')} now={now} /></section>
      {d.stock && <section className="ocard" data-full><Head to="aapl" label="AAPL">AAPL and the Apple calendar, one year</Head><PriceChart d={d} range={1} /></section>}
      <section className="ocard" data-full><Head to="aapl" label="AAPL">Revenue, quarter by quarter</Head><RevenueBars quarters={quarters} /></section>
    </Phased>
  );
}

function NowScreen({ d, now }: { d: AppleData; now: number }) {
  const lastEvent = [...fullHistory(d)].reverse().find(e => historyTime(e) < now);
  // What came out of the last event: the press releases of that day, or apple.com's own list for its keynotes
  const fromLast = lastEvent ? d.releases.filter(r => Math.abs(Date.parse(r.published) - historyTime(lastEvent)) < 1.5 * DAY) : [];
  const leadMatches = !!lastEvent && d.history.some(e => e.date === lastEvent.date);
  const milestones: Milestone[] = d.releases.flatMap(r => [
    ...(r.preorder && r.preorder !== r.published ? [{ r, what: 'Pre-orders' as const, t: Date.parse(r.preorder) }] : []),
    ...(r.available ? [{ r, what: 'In stores' as const, t: Date.parse(r.available) }] : []),
  ]).filter(m => m.t > now).sort((a, b) => a.t - b.t);
  const board = d.releases.filter(r => [r.preorder, r.available].some(x => x && Date.parse(x) > now - 21 * DAY) || (!r.available && Date.parse(r.published) > now - 30 * DAY))
    .sort((a, b) => nextStep(a, now) - nextStep(b, now));
  return (
    <>
      <NextEvent d={d} now={now} />
      <section className="ocard">
          <div className="lab">Next launch moment</div>
          {milestones[0] ? (
            <>
              <h3 style={{ margin: 0 }}>{productName(milestones[0].r.title)} · {milestones[0].what.toLowerCase()}</h3>
              <div className="when">{dayLong(milestones[0].t)}{milestones[0].what === 'Pre-orders' ? ` · ${hhmm(milestones[0].t)} Rome` : ''}{milestones[0].r.price ? ` · from ${milestones[0].r.price}` : ''}</div>
              <div className="s-cd" style={{ fontSize: 30 }}>{countdown(milestones[0].t - now)}</div>
              {milestones.slice(1, 3).map(m => <div key={m.r.url + m.what} className="osrc">{productName(m.r.title)} · {m.what.toLowerCase()} {dayShort(m.t)} · in {countdown(m.t - now)}</div>)}
            </>
          ) : <div style={{ color: 'var(--o-ink2)' }}>Nothing pending: every announced product is already in stores.</div>}
        </section>
      <Results d={d} now={now} />
      <LatestProducts d={d} now={now} shown={6} head={<h2>The latest products</h2>} />
      <Systems d={d} head={<h2>Systems</h2>} />
      <Waiting d={d} now={now} shown={6} head={<h2>Waiting for an update</h2>} />
      <Newsroom d={d} shown={5} head={<h2>Apple Newsroom</h2>} />
      <Rumours d={d} shown={5} head={<h2>The rumour mill</h2>} />

      {board.length > 0 && (
        <section className="ocard" data-full>
          <h2>Launch board</h2>
          <p className="dek">Every product announced in the last weeks, from announcement to pre-orders to stores, with live countdowns. Pre-orders open at 5 a.m. Pacific; store times are approximate.</p>
          <div style={{ ...evenGrid(board.length, [5, 4, 3, 2, 1], 230), alignItems: 'stretch' }}>
            {board.map(r => <LaunchCard key={r.url} r={r} now={now} />)}
          </div>
        </section>
      )}

      {d.releases.length > 0 && (
        <section className="ocard" data-full>
          <h2>Release calendar</h2>
          <p className="dek">Each product on one time axis. Hover for the dates.</p>
          <ReleaseChart releases={d.releases} now={now} />
        </section>
      )}

      {lastEvent && (
        <section className="ocard" data-full>
          <div className="lab">Last event · {fullDate(historyTime(lastEvent))}</div>
          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            {lastEvent.invite?.image && <img src={lastEvent.invite.image} alt="" loading="lazy" style={{ width: 'min(240px, 100%)', borderRadius: 12, background: 'var(--o-grid)' }} />}
            <div style={{ flex: '1 1 260px' }}>
              <h2>{lastEvent.tagline ? `“${lastEvent.tagline}”` : lastEvent.title}</h2>
              {lastEvent.invite?.announced && <p style={{ margin: '4px 0 6px', fontSize: 14 }}><b>What Apple announced:</b> {lastEvent.invite.announced}</p>}
              {lastEvent.invite?.youtube && <a href={lastEvent.invite.youtube} target="_blank" rel="noreferrer" style={{ color: 'var(--o-accent)', fontSize: 13 }}>Watch the keynote ›</a>}
          {!lastEvent.invite?.announced && <p className="dek">{leadMatches ? d.lead?.blurb ?? lastEvent.summary : `${lastEvent.title}${fromLast.length ? `. Announced that day: ${fromLast.map(r => productName(r.title)).join(', ')}.` : '.'}`}</p>}
          {!leadMatches && fromLast.length > 0 && (
            <div style={{ ...evenGrid(fromLast.length, [6, 5, 4, 3, 2, 1], 180), marginTop: 10 }}>
              {fromLast.map(r => (
                <a key={r.url} href={r.url} target="_blank" rel="noreferrer" style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
                  {r.image && <img src={r.image} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12, background: 'var(--o-grid)' }} />}
                  <b>{productName(r.title)}</b>
                  {r.summary && <small style={{ color: 'var(--o-ink2)', fontSize: 12.5 }}>{r.summary}</small>}
                </a>
              ))}
            </div>
          )}
          {leadMatches && d.lead?.announced.length ? (
            <div style={{ ...evenGrid(d.lead.announced.length, [6, 5, 4, 3, 2, 1], 180), marginTop: 10 }}>
              {d.lead.announced.map(a => (
                <a key={a.name} href={a.url ?? 'https://www.apple.com/apple-events/'} target="_blank" rel="noreferrer" style={{ display: 'grid', gap: 6, alignContent: 'start' }}>
                  {a.image && <img src={a.image} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12, background: 'var(--o-grid)' }} />}
                  <b>{a.name}</b>
                  {a.copy && <small style={{ color: 'var(--o-ink2)', fontSize: 12.5 }}>{a.copy}</small>}
                </a>
              ))}
            </div>
          ) : null}
            </div>
          </div>
        </section>
      )}

    </>
  );
}

/** Time of the next step still ahead for a release (far future when all are done), to sort the board. */
const nextStep = (r: AppleRelease, now: number) => [r.preorder, r.available].map(x => (x ? Date.parse(x) : NaN)).filter(t => t > now)[0] ?? 1e15 - Date.parse(r.published);

function LaunchCard({ r, now }: { r: AppleRelease; now: number }) {
  const steps = [
    { label: 'Announced', t: Date.parse(r.published) },
    ...(r.preorder && r.preorder !== r.published ? [{ label: 'Pre-orders', t: Date.parse(r.preorder) }] : []),
    { label: r.available === r.published ? 'Available' : 'In stores', t: r.available ? Date.parse(r.available) : null },
  ];
  const nextIdx = steps.findIndex(s => s.t !== null && s.t > now);
  return (
    <a href={r.url} target="_blank" rel="noreferrer" style={{ border: '1px solid var(--o-line)', borderRadius: 16, overflow: 'hidden', display: 'grid', alignContent: 'start' }}>
      {r.image && <img src={r.image} alt="" loading="lazy" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', background: 'var(--o-grid)' }} />}
      <div style={{ padding: 14, display: 'grid', gap: 10 }}>
        <div>
          <b style={{ fontSize: 16 }}>{productName(r.title)}</b>
          <small style={{ display: 'block', color: 'var(--o-ink3)' }}>{r.price ? `From ${r.price}` : 'Price in the press release'}{r.preorder === r.published ? ' · order from day one' : ''}</small>
        </div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {steps.map((s, i) => {
            const done = s.t !== null && s.t <= now, isNext = i === nextIdx;
            return (
              <li key={s.label} style={{ display: 'grid', gridTemplateColumns: '14px 1fr auto', gap: 8, alignItems: 'center', fontSize: 13 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: done ? 'var(--oc-tech)' : 'transparent', boxShadow: done ? 'none' : `inset 0 0 0 2px ${isNext ? 'var(--oc-tech)' : 'var(--o-line)'}` }} />
                <span style={{ color: done || isNext ? 'var(--o-ink)' : 'var(--o-ink3)', fontWeight: isNext ? 600 : 400 }}>{s.label}{s.t !== null && <small style={{ color: 'var(--o-ink3)', fontWeight: 400 }}> · {dayShort(s.t)}</small>}</span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: isNext ? 'var(--oc-tech)' : 'var(--o-ink3)', fontWeight: isNext ? 600 : 400 }}>{s.t === null ? 'TBA' : done ? '✓' : countdown(s.t - now)}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </a>
  );
}

/** One row per product: announcement, pre-order and store dates on a shared time axis. */
function ReleaseChart({ releases, now }: { releases: AppleRelease[]; now: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const rows = releases.filter(r => r.available || r.preorder);
  const ts = rows.flatMap(r => [r.published, r.preorder, r.available].filter(Boolean).map(d => Date.parse(d!)));
  const from = Math.min(...ts, now) - 4 * DAY, to = Math.max(...ts, now) + 8 * DAY;
  const l = Math.min(190, W * 0.38), rr = 20, rowH = 30, H = rows.length * rowH + 30;
  const x = (t: number) => l + ((t - from) / (to - from)) * (W - l - rr);
  return (
    <div ref={ref} className="ochart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Apple release dates">
        <line x1={x(now)} x2={x(now)} y1={0} y2={H - 20} stroke="var(--o-accent)" strokeWidth={2} />
        <text x={x(now) + 4} y={H - 6} style={{ fill: 'var(--o-accent)', fontWeight: 700 }}>Today</text>
        {rows.map((r, i) => {
          const y = 16 + i * rowH, a = Date.parse(r.published), p = r.preorder ? Date.parse(r.preorder) : null, s = r.available ? Date.parse(r.available) : null;
          return (
            <g key={r.url}>
              <text x={0} y={y + 4} style={{ fill: 'var(--o-ink)', fontSize: 12 }}>{productName(r.title).slice(0, Math.floor(l / 6.6))}</text>
              <line x1={x(a)} x2={x(s ?? p ?? a)} y1={y} y2={y} stroke="var(--o-line)" strokeWidth={3} strokeLinecap="round" />
              <circle cx={x(a)} cy={y} r={4} fill="var(--o-ink3)"><title>{`Announced ${dayShort(a)}`}</title></circle>
              {p && p !== a && <circle cx={x(p)} cy={y} r={5} fill="var(--o-card)" stroke="var(--oc-tech)" strokeWidth={2}><title>{`Pre-order ${dayShort(p)}`}</title></circle>}
              {s && <circle cx={x(s)} cy={y} r={6} fill="var(--oc-tech)"><title>{`In stores ${dayShort(s)}`}</title></circle>}
              {s && <text x={x(s) + 9} y={y + 4} style={{ fontSize: 11 }}>{dayShort(s)}</text>}
            </g>
          );
        })}
      </svg>
      <div className="olegend">
        <span><i style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--o-ink3)' }} />Announced</span>
        <span><i style={{ width: 10, height: 10, borderRadius: '50%', boxShadow: 'inset 0 0 0 2px var(--oc-tech)' }} />Pre-order</span>
        <span><i style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--oc-tech)' }} />In stores</span>
      </div>
    </div>
  );
}
