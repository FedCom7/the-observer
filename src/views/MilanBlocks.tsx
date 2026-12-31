// AC Milan between the games: the unavailable players and the transfer market.
import type { ReactNode } from 'react';
import { DAY, dayShort, newsTime } from '../core/time';
import type { Absent, Deal, DealType, MilanFile } from '../sources/milan';

const ROSSO = '#fb090b';
const ink3 = { color: 'var(--o-ink3)' };
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const day = (d: string) => dayShort(Date.parse(`${d}T12:00:00Z`));
const POS: Record<string, string> = { G: 'Goalkeeper', D: 'Defender', M: 'Midfielder', F: 'Forward' };
/** A list older than two days says so: injuries change every day. */
const stale = (at: string, now: number) => (now - Date.parse(at) > 2 * DAY ? ` · last read ${dayShort(Date.parse(at))}` : '');

const backText = (p: Absent) => (p.over ? 'Out for the season' : p.back ? p.back.text : p.doubt ? 'Being assessed' : 'No date yet');

/** Who is missing, the first to come back on top, with a bar for how long each one still needs. */
export function Absences({ d, now, className = '' }: { d: MilanFile | null; now: number; className?: string }) {
  const a = d?.absences;
  if (!a) return null;
  const end = (p: Absent) => (p.over ? Infinity : p.back ? Date.parse(p.back.date) : p.doubt ? now : now + 60 * DAY);
  const out = [...a.out].sort((x, y) => end(x) - end(y));
  const far = Math.max(now + 30 * DAY, ...out.filter(p => p.back).map(p => Date.parse(p.back!.date)));
  const width = (p: Absent) => (p.over ? 100 : Math.max(3, Math.min(100, ((end(p) - now) / (far - now)) * 100)));
  return (
    <section className={`ocard ${className}`}>
      <h2>{out.length ? `${out.length} players out` : 'Everyone is fit'}</h2>
      <p className="dek">{out.length ? 'Injured players and when they are expected back; the bar is the time still missing.' : 'No injured player on the list.'}</p>
      {out.map(p => (
        <div key={p.name} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '2px 12px', padding: '8px 0', borderTop: '1px solid var(--o-line)', fontSize: 13.5 }}>
          <span><b style={{ fontWeight: 600 }}>{p.name}</b> <small style={ink3}>{p.pos ? POS[p.pos] : ''}</small></span>
          <b style={{ textAlign: 'right', fontWeight: 600, color: p.over ? ROSSO : 'var(--o-ink)' }}>{backText(p)}</b>
          <small style={ink3}>{p.what}{p.surgery ? ', operated' : ''}</small>
          <small style={{ ...ink3, textAlign: 'right' }}>{p.since ? `since ${p.since.text.replace(/^(Early|Late|Mid|First|Second)/, w => w.toLowerCase())}` : ''}</small>
          <span style={{ gridColumn: '1 / -1', height: 4, borderRadius: 2, background: 'var(--o-grid)' }}><span style={{ display: 'block', height: 4, borderRadius: 2, width: `${width(p)}%`, background: p.over ? ROSSO : 'var(--o-s4)' }} /></span>
        </div>
      ))}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, borderTop: '1px solid var(--o-line)', paddingTop: 10, marginTop: 2, fontSize: 13 }}>
        <div><div className="lab" style={{ marginBottom: 2 }}>Suspended</div>{a.suspended.map(p => p.name).join(', ') || 'Nobody'}</div>
        <div><div className="lab" style={{ marginBottom: 2 }}>One booking from a ban</div>{a.warned.map(p => p.name).join(', ') || 'Nobody'}</div>
      </div>
      <Src><a href={a.url} target="_blank" rel="noreferrer">Fantacalcio.it</a>, Serie A{stale(a.at, now)}</Src>
    </section>
  );
}

const IN: DealType[] = ['in', 'loan-in', 'return'];
const LABEL: Record<DealType, string> = { in: 'Signed', 'loan-in': 'On loan', return: 'Back from loan', out: 'Sold or released', 'loan-out': 'Loaned out', 'loan-end': 'Loan ended' };
const spent = (l: Deal[], types: DealType[]) => l.filter(x => types.includes(x.type)).reduce((a, x) => a + (x.m ?? 0), 0);
const mil = (v: number) => `€${v >= 10 ? Math.round(v) : v.toFixed(1).replace(/\.0$/, '')}m`;

/** The January window: closed, about to open or open, with the deals done. */
export function Window({ d, now, className = '' }: { d: MilanFile | null; now: number; className?: string }) {
  const m = d?.market;
  if (!m) return null;
  const opens = m.winterOpens ? Date.parse(`${m.winterOpens}T00:00:00+01:00`) : null;
  const days = opens ? Math.ceil((opens - now) / DAY) : null;
  const talk = d?.talk?.items ?? [];
  if (days == null || days > 60) return null;
  return (
    <section className={`ocard ${className}`}>
      <h2>{days > 0 ? `The January market opens ${days === 1 ? 'tomorrow' : `in ${days} days`}` : m.winter.length ? `January market: ${m.winter.length} ${m.winter.length === 1 ? 'deal' : 'deals'} done` : 'January market: no deals yet'}</h2>
      {days > 0 && <p className="dek">Deals count from {day(m.winterOpens!)}.</p>}
      {m.winter.slice(0, 8).map(x => <DealRow key={x.player + x.type} x={x} />)}
      {talk.length > 0 && <>
        <div className="lab" style={{ marginTop: 12 }}>Transfer talk, not confirmed</div>
        <div className="onews">{talk.map((i, k) => <a key={i.url} data-more={k >= 6 || undefined} className="r" href={i.url} target="_blank" rel="noreferrer"><time>{newsTime(Date.parse(i.time), now)} · {i.source}</time><p>{i.title}</p></a>)}</div>
      </>}
      <Src>Deals: <a href={m.url} target="_blank" rel="noreferrer">Wikipedia</a>{stale(m.at, now)}{talk.length ? ' · headlines: Google News' : ''}</Src>
    </section>
  );
}

function DealRow({ x }: { x: Deal }) {
  const inn = IN.includes(x.type);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '0 12px', padding: '7px 0', borderTop: '1px solid var(--o-line)', fontSize: 13.5 }}>
      <span><b style={{ fontWeight: 600 }}>{x.player}</b> <small style={ink3}>{x.pos}</small></span>
      <b style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{x.m != null ? mil(x.m) : x.fee}</b>
      <small style={ink3}>{LABEL[x.type]}{x.club ? `, ${inn ? 'from' : 'to'} ${x.club}` : ''}{x.note ? `. ${x.note.replace(/^\+/, 'Plus')}` : ''}</small>
      <small style={{ ...ink3, textAlign: 'right' }}>{x.date ? day(x.date) : ''}</small>
    </div>
  );
}

/** Contracts by the year they end: the next ones to run out are the open questions. */
export function Contracts({ d, now }: { d: MilanFile | null; now: number }) {
  const c = d?.market?.contracts ?? [];
  if (!c.length) return null;
  const years = [...new Set(c.map(x => x.until))].sort((a, b) => a - b);
  const soon = new Date(now).getMonth() >= 6 ? new Date(now).getFullYear() + 1 : new Date(now).getFullYear();
  const next = c.filter(x => x.until <= soon);
  return (
    <section className="ocard">
      <h2>{next.length ? `${next.length} contracts end in June ${soon}` : 'Contracts'}</h2>
      <p className="dek">When each player's contract (or loan) ends. From January those in their last six months can agree a move elsewhere.</p>
      {years.map(y => <div key={y} style={{ display: 'grid', gridTemplateColumns: '48px 1fr', gap: 10, padding: '7px 0', borderTop: '1px solid var(--o-line)', fontSize: 13.5 }}><b style={{ color: y <= soon ? ROSSO : 'var(--o-ink)' }}>{y}</b><span style={{ color: y <= soon ? 'var(--o-ink)' : 'var(--o-ink2)' }}>{c.filter(x => x.until === y).map(x => x.player).join(', ')}</span></div>)}
      <Src>Wikipedia squad table</Src>
    </section>
  );
}

export function MarketScreen({ d, now }: { d: MilanFile | null; now: number }) {
  const m = d?.market;
  if (!d) return <section className="ocard"><p className="dek">Loading…</p></section>;
  if (!m) return <section className="ocard"><p className="dek">The transfer data is not available right now.</p></section>;
  const all = [...m.winter, ...m.summer];
  const inn = spent(all, IN), out = spent(all, ['out', 'loan-out', 'loan-end']);
  // The senior squad first: the youth side's moves have their own list
  const youth = (x: Deal) => /futuro|primavera/i.test(x.note ?? '');
  const list = (types: DealType[]) => m.summer.filter(x => types.includes(x.type) && !youth(x)).sort((a, b) => (b.m ?? 0) - (a.m ?? 0) || (b.date ?? '').localeCompare(a.date ?? ''));
  const young = m.summer.filter(youth);
  return (
    <>
      <Window d={d} now={now} />
      <section className="ocard">
        <h2>The season's balance: {inn > out ? `${mil(inn - out)} spent net` : `${mil(out - inn)} earned net`}</h2>
        <div className="kpis">
          <div className="kpi"><b>{mil(inn)}</b><span>Spent</span></div>
          <div className="kpi"><b>{mil(out)}</b><span>Received</span></div>
          <div className="kpi"><b>{m.contracts.length}</b><span>In the squad</span></div>
        </div>
        <Src>Published fees only, season {m.season}; bonuses and undisclosed fees are left out</Src>
      </section>
      <section className="ocard"><h2>Arrivals</h2>{list(['in', 'loan-in']).map(x => <DealRow key={x.player} x={x} />)}<Src>Wikipedia, summer window</Src></section>
      <section className="ocard"><h2>Departures</h2>{list(['out', 'loan-out', 'loan-end']).map(x => <DealRow key={x.player} x={x} />)}<Src>Wikipedia, summer window</Src></section>
      <Contracts d={d} now={now} />
      <section className="ocard"><h2>Back from loans</h2>{list(['return']).map(x => <DealRow key={x.player} x={x} />)}</section>
      {young.length > 0 && <section className="ocard"><details><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Youth and Milan Futuro · {young.length} moves</summary>{young.map(x => <DealRow key={x.player + x.type} x={x} />)}</details></section>}
    </>
  );
}
