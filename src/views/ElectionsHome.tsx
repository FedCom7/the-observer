// The elections at a glance (Home) and their history: every presidential election since 1788,
// Congress since 1857, the midterms since 1862, and the 2024 map.
// Data: public/data/elections.json, elections-history.json (Wikipedia, weekly), us-county-2024.json.
import { Phased } from '../components/Phased';
import { useEffect, useState, type ReactNode } from 'react';
import { GOLD, HomeTop, NewsCard, Rank, Src, cut, headTo, ink3, line } from '../components/cards';
import { useGrow, useWidth } from '../components/charts';
import { PollChart } from '../components/PollChart';
import { Chips } from '../components/tabs';
import { FIPS, UsMap, marginFill, type StateCell } from '../components/UsMap';
import { GOV_HELD, GOV_NOT_UP, HOUSE_MAJORITY, SENATE_HELD, STATE_NAME, fmtMargin, type ElectionData } from '../core/elections';
import { getJSON } from '../core/fetcher';
import { useData } from '../core/store';
import { DAY, dayShort } from '../core/time';
import { demLead, type LiveData } from '../sources/electionsLive';
import type { ElezTab } from './ElectionsScreens';

type Side = 'D' | 'R';
interface President { year: number; winner: string; party: string; ev: [number, number] | null; pct: number | null; margin: number | null; votes: number | null; runner: string | null; runnerParty: string | null; turnout: number | null }
interface Seats { total: number; D: number; R: number; O: number; held: Side | null }
interface Congress { n: number; from: number; to: number; senate: Seats; house: Seats; president: string | null; party: Side | null }
interface Change { change: number; from: number; to: number }
interface Midterm { year: number; president: string; party: string; house: Change | null; senate: Change | null }
interface History { updated: string; presidents: President[]; congresses: Congress[]; midterms: Midterm[] }

const INK: Record<Side, string> = { D: 'var(--o-dem)', R: 'var(--o-rep)' };
const inkOf = (p: string | null | undefined) => (p === 'D' || p === 'Dem.' ? INK.D : p === 'R' || p === 'Rep.' ? INK.R : 'var(--o-other)');
const at = (d: string) => Date.parse(`${d}T12:00:00Z`);
const signed = (v: number, d = 0) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`;
const surname = (n: string) => n.match(/(?:Cortez Masto|Van \w+|Ocasio-Cortez)$/)?.[0] ?? n.replace(/ (?:Jr\.?|II|III)$/, '').split(' ').slice(-1)[0];
const PARTY: Record<string, string> = { 'Dem.': 'Democrat', 'Rep.': 'Republican', Whig: 'Whig', 'D-R': 'Democratic-Republican', 'Fed.': 'Federalist', 'Ind.': 'no party', NR: 'National Republican', 'Prog.': 'Progressive' };

function useFile<T>(name: string, hours: number) {
  const [d, setD] = useState<T | null>(null);
  useEffect(() => { let on = true; getJSON<T>(`${import.meta.env.BASE_URL}data/${name}.json`, hours * 3600e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, [name, hours]);
  return d;
}

/** The popular-vote margin of every presidential election: up for the Democrats, down for the Republicans. */
function MarginBars({ list }: { list: President[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 260, l = 38, r = 6, t = 16, b = 22, cap = 28;
  const band = (W - l - r) / list.length, y = (v: number) => t + ((cap - Math.max(-cap, Math.min(cap, v))) / (2 * cap)) * (H - t - b);
  // Who won the votes: when the winner of the presidency lost them, the bar goes to the other side
  const value = (p: President) => (p.margin ?? 0) * (p.party === 'Rep.' ? -1 : 1);
  return (
    <div ref={ref} className="ochart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Popular vote margin of every presidential election since 1856">
        {[20, 10, 0, -10, -20].map(v => <g key={v}><line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke={v ? 'var(--o-grid)' : 'var(--o-ink3)'} /><text x={l - 5} y={y(v) + 4} textAnchor="end">{v ? `${v > 0 ? 'D' : 'R'}+${Math.abs(v)}` : 'Even'}</text></g>)}
        {list.map((p, i) => {
          const v = value(p), x = l + band * i, lost = (p.margin ?? 0) < 0;
          return (
            <g key={p.year}>
              <title>{`${p.year}: ${p.winner} (${PARTY[p.party] ?? p.party}) beat ${p.runner}\n${signed(p.margin ?? 0, 1)} points in the popular vote, ${p.ev?.join(' of ')} electors${lost ? '\nWon without the popular vote' : ''}`}</title>
              <rect x={x} y={t} width={band} height={H - t - b} fill="transparent" />
              <rect x={x + band * 0.14} y={Math.min(y(v), y(0))} width={band * 0.72} height={Math.max(1.5, Math.abs(y(v) - y(0)))} fill={v >= 0 ? INK.D : INK.R} />
              {lost && <circle cx={x + band / 2} cy={v >= 0 ? y(v) - 7 : y(v) + 7} r={4} fill={inkOf(p.party)} stroke="var(--o-card)" strokeWidth={1} />}
              {p.year % (band < 12 ? 20 : band < 24 ? 12 : 8) === 0 && <text x={x + band / 2} y={H - 5} textAnchor="middle">{p.year}</text>}
            </g>
          );
        })}
      </svg>
      <div className="olegend"><span><i style={{ background: INK.D }} />Democrats ahead in the votes</span><span><i style={{ background: INK.R }} />Republicans ahead</span><span><i style={{ width: 8, height: 8, borderRadius: '50%', background: INK.R }} />Won the presidency with fewer votes</span></div>
    </div>
  );
}

/** One chamber, Congress by Congress: the Democrats from the bottom, the Republicans from the top, half in the middle. */
function ChamberHistory({ list, k, title }: { list: Congress[]; k: 'senate' | 'house'; title: string }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 170, l = 38, r = 6, t = 6, b = 30, inner = H - t - b, band = (W - l - r) / list.length;
  return (
    <div ref={ref} className="ochart">
      <div className="lab">{title}</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`${title} by party since ${list[0].from}`}>
        {list.map((c, i) => {
          const s = c[k], x = l + band * i, d = (s.D / s.total) * inner, g = (s.R / s.total) * inner;
          return (
            <g key={c.n}>
              <title>{`${c.from}–${c.to}, ${c.n}th Congress\nDemocrats ${s.D}, Republicans ${s.R}${s.O ? `, others ${s.O}` : ''} of ${s.total}\nPresident: ${c.president}`}</title>
              <rect x={x} y={t} width={band - 0.6} height={inner} fill="var(--o-grid)" />
              <rect x={x} y={t} width={band - 0.6} height={g} fill={INK.R} opacity={s.held === 'R' ? 1 : 0.45} />
              <rect x={x} y={t + inner - d} width={band - 0.6} height={d} fill={INK.D} opacity={s.held === 'D' ? 1 : 0.45} />
              <rect x={x} y={t + inner + 3} width={band - 0.6} height={5} fill={inkOf(c.party)} />
              {(c.from - 1) % (band < 6 ? 40 : 20) === 0 && <text x={x + band / 2} y={H - 5} textAnchor="middle">{c.from}</text>}
            </g>
          );
        })}
        <line x1={l} x2={W - r} y1={t + inner / 2} y2={t + inner / 2} stroke="var(--o-ink)" strokeDasharray="4 3" />
        <text x={l - 5} y={t + inner / 2 + 4} textAnchor="end">half</text>
      </svg>
    </div>
  );
}
const ChamberLegend = () => <div className="olegend"><span><i style={{ background: INK.D }} />Democrats</span><span><i style={{ background: INK.R }} />Republicans</span><span>Full colour: the party in control · strip below: the president's party</span></div>;

/** What each midterm did to the president's party. */
function MidtermBars({ list, k }: { list: Midterm[]; k: 'house' | 'senate' }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const rows = list.filter(m => m[k]), H = 210 + useGrow(ref), l = 34, r = 4, t = 14, b = 22;
  const vals = rows.map(m => m[k]!.change), hi = Math.max(5, ...vals), lo = Math.min(-5, ...vals);
  const band = (W - l - r) / rows.length, y = (v: number) => t + ((hi - v) / (hi - lo)) * (H - t - b);
  const step = k === 'house' ? 40 : 5;
  return (
    <div ref={ref} className="ochart" data-grow={H - 210}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Seats won or lost by the president's party at each midterm">
        {Array.from({ length: 9 }, (_, i) => -i * step).filter(v => v >= lo).map(v => <g key={v}><line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke={v ? 'var(--o-grid)' : 'var(--o-ink3)'} /><text x={l - 5} y={y(v) + 4} textAnchor="end">{signed(v)}</text></g>)}
        {rows.map((m, i) => {
          const v = m[k]!.change, x = l + band * i;
          return (
            <g key={m.year}>
              <title>{`${m.year}, ${m.president}: ${signed(v)} ${k === 'house' ? 'House' : 'Senate'} seats (${m[k]!.from} to ${m[k]!.to})`}</title>
              <rect x={x} y={t} width={band} height={H - t - b} fill="transparent" />
              <rect x={x + band * 0.14} y={Math.min(y(v), y(0))} width={band * 0.72} height={Math.max(1.5, Math.abs(y(v) - y(0)))} fill={inkOf(m.party)} />
              {(m.year - 1866) % (band < 12 ? 40 : 20) === 0 && <text x={x + band / 2} y={H - 5} textAnchor="middle">{m.year}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Turnout({ list }: { list: President[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 210 + useGrow(ref), l = 34, r = 40, t = 14, b = 22, pts = list.filter(p => p.turnout != null), y0 = pts[0].year, y1 = pts[pts.length - 1].year;
  const x = (v: number) => l + ((v - y0) / (y1 - y0)) * (W - l - r), y = (v: number) => t + ((90 - v) / 90) * (H - t - b), end = pts[pts.length - 1];
  return (
    <div ref={ref} className="ochart" data-grow={H - 210}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Turnout at presidential elections">
        {[0, 30, 60, 90].map(v => <g key={v}><line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke="var(--o-grid)" /><text x={l - 5} y={y(v) + 4} textAnchor="end">{v}%</text></g>)}
        <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.year)},${y(p.turnout!)}`).join(' ')} fill="none" stroke={GOLD} strokeWidth={2} />
        {pts.map(p => <circle key={p.year} cx={x(p.year)} cy={y(p.turnout!)} r={3} fill={GOLD}><title>{`${p.year}: ${p.turnout}% of those with the right to vote`}</title></circle>)}
        <text x={x(end.year) + 7} y={y(end.turnout!) + 4} style={{ fill: 'var(--o-ink)', fontWeight: 600 }}>{Math.round(end.turnout!)}%</text>
        {[1800, 1850, 1900, 1950, 2000].map(v => <text key={v} x={x(v)} y={H - 5} textAnchor="middle">{v}</text>)}
      </svg>
    </div>
  );
}

/** Seats of the two parties on one bar, with the line for control. */
function Power({ label, d, r, total, majority, was }: { label: string; d: number; r: number; total: number; majority: number; was?: string }) {
  return (
    <div style={{ padding: '7px 0', borderTop: '1px solid var(--o-line)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><b>{label}</b><span><b style={{ color: INK.D }}>{d}</b> <span style={ink3}>–</span> <b style={{ color: INK.R }}>{r}</b></span></div>
      <div style={{ position: 'relative', display: 'flex', gap: 2, height: 10, borderRadius: 3, overflow: 'hidden', margin: '5px 0 3px', background: 'var(--o-grid)' }}>
        <div style={{ width: `${(d / total) * 100}%`, background: INK.D }} /><div style={{ flex: 1 }} /><div style={{ width: `${(r / total) * 100}%`, background: INK.R }} />
        <div style={{ position: 'absolute', left: `${(majority / total) * 100}%`, top: 0, bottom: 0, width: 2, background: 'var(--o-ink)' }} />
      </div>
      <small style={ink3}>{majority} for control{was ? ` · ${was}` : ''}{total - d - r ? ` · ${total - d - r} vacant or not called` : ''}</small>
    </div>
  );
}

const elections = (h: History) => [...h.presidents].reverse();
const PresidentRow = ({ p, more }: { p: President; more?: boolean }) => (
  <div data-more={more || undefined} title={p.runner ? `Beat ${p.runner}` : undefined} style={{ ...line, gridTemplateColumns: '42px minmax(0, 1fr) auto auto' }}>
    <span style={ink3}>{p.year}</span><span style={cut}><i className="cy-dot" style={{ background: inkOf(p.party) }} /><b>{p.winner}</b>{p.runner && <small style={ink3}> beat {surname(p.runner)}</small>}</span>
    <small style={ink3}>{p.margin == null ? '' : `${signed(p.margin, 1)} pts`}</small><b>{p.ev?.[0]}</b>
  </div>
);

export function ElectionsHome({ e, live, now, go }: { e: ElectionData; live?: LiveData; now: number; go: (t: ElezTab) => void }) {
  const Head = headTo(go);
  const { news } = useData();
  const h = useFile<History>('elections-history', 12);
  const r = e.race2028, ap = e.polls?.approval, f = e.final;
  const dates = [...(e.calendar ?? []).map(c => ({ date: c.date, title: c.title })), ...(r?.field?.calendar ?? []).slice(0, 1).map(c => ({ date: c.date, title: `First Democratic primary: ${c.states.join(', ')}` }))].filter(x => at(x.date) > now).sort((a, b) => a.date.localeCompare(b.date));
  const next = dates[0], big = dates.find(x => x.date.startsWith('2028-11'));
  const notUp = e.model?.chambers.senate.notUp ?? { D: 34, R: 31 }, up = Object.values(GOV_NOT_UP);
  const sen = f && { D: notUp.D + f.senate.D + f.senate.I, R: notUp.R + f.senate.R };
  const gov = f && { D: up.filter(x => x === 'D').length + f.governor.D + f.governor.I, R: up.filter(x => x === 'R').length + f.governor.R };
  const flips = (['senate', 'governor'] as const).flatMap(o => (live?.[o] ?? []).filter(x => x.winner && (x.winner === 'R' ? 'R' : 'D') !== (o === 'senate' ? SENATE_HELD : GOV_HELD)[x.st]).map(x => ({ o, x, m: demLead(x) })));
  const seats = r?.senate ?? [], sideOf = (p: string | null) => (p === 'R' ? 'R' : 'D') as Side;
  const congress = h?.congresses[h.congresses.length - 1], mid = h?.midterms.slice().reverse() ?? [];
  const primary = (p: Side) => {
    const poll = r?.[p];
    if (!poll?.avg.length) return null;
    return <section className="ocard"><Head to="primaries" label="Primaries">{p === 'D' ? 'Democratic' : 'Republican'} primary, the polls</Head><Rank shown={5} color={INK[p]} last="44px" rows={poll.avg.map(x => ({ k: x.name, label: x.name, v: x.pct, text: `${Math.round(x.pct)}%` }))} /><Src>Average of the last {poll.n} pollsters</Src></section>;
  };
  const partyOf = (name: string): Side | null => { const has = (p: Side) => [...(r?.odds?.[p] ?? []), ...(r?.[p]?.avg ?? [])].some(x => surname(x.name) === surname(name) && x.name[0] === name[0]); return has('D') ? 'D' : has('R') ? 'R' : null; };
  return (
    <Phased id="elez">
      <HomeTop title="US Elections" facts={[
        ['President', <>Donald Trump <span style={{ color: INK.R }}>(R)</span></>],
        ...(next ? [['Next vote', `${next.title.split(',')[0]}, ${dayShort(at(next.date))} ${next.date.slice(0, 4)}`] as [string, ReactNode]] : []),
        ...(ap ? [['Trump approval', `${ap.a.value}% approve, ${ap.b.value}% disapprove`] as [string, ReactNode]] : []),
        ...(congress ? [['Congress', `${congress.n}th, from 3 January ${congress.from}`] as [string, ReactNode]] : []),
      ]} honours={sen && gov ? [[`${sen.D}–${sen.R}`, 'Senate, D–R'], [`${f!.house.D + f!.house.I}–${f!.house.R}`, 'House, D–R'], [`${gov.D}–${gov.R}`, 'governors, D–R']] : []} />
      {next && <section key="next" className="ocard s-next" data-first>
        <div className="lab">Next election day</div>
        <h3>{next.title}</h3>
        <div className="when">{dayShort(at(next.date))} {next.date.slice(0, 4)}</div>
        <div className="s-cd" style={{ fontSize: 30 }}>{Math.ceil((at(next.date) - now) / DAY)} days{big && big !== next && <small>{Math.ceil((at(big.date) - now) / DAY)} to the presidential election, {dayShort(at(big.date))} 2028</small>}</div>
      </section>}
      {sen && gov && f && <section className="ocard"><Head to="results" label="2026 results">Who holds power after the midterms</Head>
        <Power label="Senate" d={sen.D} r={sen.R} total={100} majority={51} was={`was ${e.senate.current.D}–${e.senate.current.R}`} />
        <Power label="House" d={f.house.D + f.house.I} r={f.house.R} total={435} majority={HOUSE_MAJORITY} />
        <Power label="Governors" d={gov.D} r={gov.R} total={50} majority={26} />
      </section>}
      {primary('D')}
      {primary('R')}
      {r?.odds?.president.length ? <section className="ocard"><Head to="now" label="Road to 2028">Who wins in 2028, for the markets</Head><Rank shown={6} last="44px" rows={r.odds.president.map(o => { const p = partyOf(o.name); return { k: o.name, label: o.name, v: o.p, color: p ? INK[p] : 'var(--o-other)', text: `${Math.round(o.p * 100)}%` }; })} /><Src>Polymarket, chance of winning the presidency</Src></section> : null}
      {flips.length > 0 && <section className="ocard"><Head to="results" label="2026 results">Seats that changed party</Head>{flips.map(({ o, x, m }, i) => <div key={x.id} data-more={i >= 8 || undefined} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto auto' }}><span style={cut}><i className="cy-dot" style={{ background: inkOf(x.winner === 'R' ? 'R' : 'D') }} /><b>{STATE_NAME[x.st]}</b> <small style={ink3}>{o === 'senate' ? 'Senate' : 'governor'}</small></span><span style={cut}>{x.winnerName}</span><small style={{ ...ink3, minWidth: 46, textAlign: 'right' }}>{m == null ? '' : fmtMargin(m)}</small></div>)}<Src>{flips.filter(x => x.o === 'senate').length} in the Senate, {flips.filter(x => x.o === 'governor').length} governors</Src></section>}
      {seats.length > 0 && <section className="ocard"><Head to="senate28" label="Senate 2028">Senate 2028, the seats won by the least</Head><Rank shown={6} last="48px" rows={seats.filter(s => s.share != null).sort((a, b) => a.share! - b.share!).slice(0, 14).map(s => ({ k: s.st + s.special, label: `${s.state} · ${surname(s.senator)}`, v: s.share!, color: INK[sideOf(s.party)], text: `${s.share!.toFixed(1)}%` }))} /><Src>{seats.length} seats on the ballot: {seats.filter(s => sideOf(s.party) === 'D').length} Democratic, {seats.filter(s => sideOf(s.party) === 'R').length} Republican</Src></section>}
      {h && <section className="ocard"><Head to="history" label="History">The last presidential elections</Head>{elections(h).slice(0, 18).map((p, i) => <PresidentRow key={p.year} p={p} more={i >= 7} />)}<Src>Popular-vote margin and electors won</Src></section>}
      {h && <section className="ocard"><Head to="history" label="History">What midterms cost the president</Head>{mid.slice(0, 18).map((m, i) => <div key={m.year} data-more={i >= 6 || undefined} style={{ ...line, gridTemplateColumns: '42px minmax(0, 1fr) 74px 74px' }}><span style={ink3}>{m.year}</span><span style={cut}><i className="cy-dot" style={{ background: inkOf(m.party) }} /><b>{m.president}</b></span><span style={{ textAlign: 'right' }}>{m.house ? signed(m.house.change) : '–'} <small style={ink3}>House</small></span><span style={{ textAlign: 'right' }}>{m.senate ? signed(m.senate.change) : '–'} <small style={ink3}>Sen.</small></span></div>)}</section>}
      <NewsCard news={news.filter(n => n.passion === 'elez').slice(0, 14)} now={now} shown={4} head={<Head to="now" label="Road to 2028">Headlines</Head>} />
      {ap && <section className="ocard" data-full><Head to="now" label="Road to 2028">Trump job approval since January 2025</Head><PollChart avg={ap} colors={['var(--o-s3)', 'var(--o-s2)']} /></section>}
      {h && <section className="ocard" data-full><Head to="history" label="History">Every presidential election since 1856, by popular vote</Head><MarginBars list={h.presidents.filter(p => p.year >= 1856)} /></section>}
      {h && <section className="ocard" data-full><Head to="history" label="History">Who has controlled Congress since 1857</Head><div className="tm-pair"><ChamberHistory list={h.congresses} k="senate" title="Senate" /><ChamberHistory list={h.congresses} k="house" title="House" /></div><ChamberLegend /></section>}
    </Phased>
  );
}

export function ElectionsHistory() {
  const h = useFile<History>('elections-history', 12);
  const c24 = useFile<{ states: Record<string, [number, number]> }>('us-county-2024', 24);
  const [k, setK] = useState<'house' | 'senate'>('house');
  if (!h) return <section className="ocard" data-full><p className="dek">Loading the history…</p></section>;
  const modern = h.presidents.filter(p => p.year >= 1856), two = modern.filter(p => p.margin != null && p.runner);
  const lost = h.presidents.filter(p => (p.margin ?? 0) < 0).reverse(), mids = h.midterms.filter(m => m.year >= 1862);
  const cells: Record<string, StateCell> = {};
  for (const [st, fips] of Object.entries(FIPS)) { const s = c24?.states[String(fips).padStart(2, '0')]; if (s) cells[st] = { fill: marginFill(s[0], 30), tip: <><div><b>{s[0] >= 0 ? 'Harris' : 'Trump'} +{Math.abs(s[0]).toFixed(1)}</b></div><div className="k">{s[1].toLocaleString('en-US')} votes</div></> }; }
  const states = Object.entries(FIPS).map(([st, fips]) => ({ st, s: c24?.states[String(fips).padStart(2, '0')] })).filter(x => x.s && STATE_NAME[x.st]) as { st: string; s: [number, number] }[];
  // Both chambers and the White House with one party
  const whole = h.congresses.filter(c => c.party && c.senate.held === c.party && c.house.held === c.party), since = h.congresses.filter(c => c.from >= 1969);
  const count = (list: Congress[], p: Side) => list.filter(c => c.party === p && c.senate.held === p && c.house.held === p).length;
  const Pres = ({ list, text }: { list: President[]; text: (p: President) => string }) => <>{list.map((p, i) => <div key={p.year} data-more={i >= 8 || undefined} title={p.runner ? `Beat ${p.runner}` : undefined} style={{ ...line, gridTemplateColumns: '42px minmax(0, 1fr) auto' }}><span style={ink3}>{p.year}</span><span style={cut}><i className="cy-dot" style={{ background: inkOf(p.party) }} /><b>{p.winner}</b>{p.runner && <small style={ink3}> beat {surname(p.runner)}</small>}</span><b>{text(p)}</b></div>)}</>;
  return (
    <>
      <section className="ocard" data-full>
        <h2>Every presidential election since 1856</h2>
        <p className="dek">The lead in the popular vote, in points: up, the Democrats had more votes; down, the Republicans. The dot marks a president elected with fewer votes than the rival. Hover for the names.</p>
        <MarginBars list={modern} />
      </section>
      <section className="ocard" data-full>
        <h2>Who has controlled Congress</h2>
        <p className="dek">Every Congress since 1857, as a share of the seats. Independents count with the party they sit with.</p>
        <div className="tm-pair"><ChamberHistory list={h.congresses} k="senate" title="Senate" /><ChamberHistory list={h.congresses} k="house" title="House" /></div>
        <ChamberLegend />
      </section>
      <section className="ocard" data-wide>
        <div className="tm-head"><h2>The midterm penalty</h2><Chips label="Chamber" value={k} set={setK} items={[{ k: 'house', label: 'House' }, { k: 'senate', label: 'Senate' }]} /></div>
        <p className="dek">Seats won or lost by the party of the president, in its colour, since 1862. It lost House seats in {mids.filter(m => (m.house?.change ?? 0) < 0).length} midterms out of {mids.length}.</p>
        <MidtermBars list={mids} k={k} />
      </section>
      <section className="ocard" data-wide>
        <h2>How many vote for president</h2>
        <p className="dek">Turnout among those with the right to vote: the peak was {(() => { const m = [...h.presidents].sort((a, b) => (b.turnout ?? 0) - (a.turnout ?? 0))[0]; return `${m.turnout}% in ${m.year}`; })()}.</p>
        <Turnout list={h.presidents} />
      </section>
      <section className="ocard"><h2>The closest presidential elections</h2><Pres list={[...two].sort((a, b) => Math.abs(a.margin!) - Math.abs(b.margin!)).slice(0, 18)} text={p => `${signed(p.margin!, 2)}`} /><Src>Points in the popular vote, since 1856</Src></section>
      <section className="ocard"><h2>The biggest wins</h2><Pres list={[...two].sort((a, b) => b.margin! - a.margin!).slice(0, 18)} text={p => signed(p.margin!, 1)} /><Src>Points in the popular vote, since 1856</Src></section>
      <section className="ocard"><h2>President with fewer votes</h2>{lost.map(p => <PresidentRow key={p.year} p={p} />)}<Src>In 1824 the House chose, as nobody had a majority of electors</Src></section>
      <section className="ocard">
        <h2>All of Washington in one hand</h2>
        <p className="dek">White House, Senate and House with the same party: {whole.length} Congresses of {h.congresses.length} since 1857, but {count(since, 'D') + count(since, 'R')} of {since.length} since 1969.</p>
        <Rank first="150px" rows={[{ k: 'R', label: 'Republicans', v: count(h.congresses, 'R'), color: INK.R }, { k: 'D', label: 'Democrats', v: count(h.congresses, 'D'), color: INK.D }, { k: '-', label: 'Divided', v: h.congresses.length - whole.length, color: 'var(--o-other)' }]} />
        {whole.slice(-14).reverse().map((c, i) => <div key={c.n} data-more={i >= 4 || undefined} style={{ ...line, gridTemplateColumns: '86px minmax(0, 1fr)' }}><span style={ink3}>{c.from}–{c.to}</span><span><i className="cy-dot" style={{ background: inkOf(c.party) }} /><b>{c.president}</b></span></div>)}
        <Src>Control at the start of the president's term in years of change</Src>
      </section>
      {states.length > 0 && <section className="ocard"><h2>The states that decided 2024</h2><Rank shown={8} first="130px" last="60px" rows={[...states].sort((a, b) => Math.abs(a.s[0]) - Math.abs(b.s[0])).slice(0, 18).map(({ st, s }) => ({ k: st, label: STATE_NAME[st], v: Math.abs(s[0]), color: s[0] >= 0 ? INK.D : INK.R, text: fmtMargin(s[0]) }))} /><Src>Smallest margins, Harris–Trump</Src></section>}
      <section className="ocard"><h2>The worst midterms</h2>{[...mids].filter(m => m.house).sort((a, b) => a.house!.change - b.house!.change).slice(0, 18).map((m, i) => <div key={m.year} data-more={i >= 8 || undefined} style={{ ...line, gridTemplateColumns: '42px minmax(0, 1fr) auto' }}><span style={ink3}>{m.year}</span><span style={cut}><i className="cy-dot" style={{ background: inkOf(m.party) }} /><b>{m.president}</b></span><b>{signed(m.house!.change)}</b></div>)}<Src>House seats lost by the president's party</Src></section>
      {states.length > 0 && <section className="ocard" data-full><h2>The 2024 map</h2><p className="dek">Trump against Harris, state by state: the deeper the colour, the wider the lead.</p><div className="tm-pair"><UsMap cells={cells} /><div style={{ columns: '180px 3', columnGap: 24, alignSelf: 'center' }}>{[...states].sort((a, b) => b.s[0] - a.s[0]).map(({ st, s }) => <div key={st} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto', padding: '4px 0', breakInside: 'avoid' }}><span style={cut}>{STATE_NAME[st]}</span><b style={{ color: s[0] >= 0 ? INK.D : INK.R }}>{fmtMargin(s[0])}</b></div>)}</div></div><Src>Certified county results, added up by state</Src></section>}
      <section className="ocard" data-full>
        <h2>The {h.presidents.length} presidential elections</h2>
        <div style={{ overflowX: 'auto' }}><table className="otable">
          <thead><tr><th>Year</th><th>Winner</th><th>Party</th><th>Beat</th><th className="n">Electors</th><th className="n">Votes</th><th className="n">Share</th><th className="n">Margin</th><th className="n">Turnout</th></tr></thead>
          <tbody>{elections(h).map(p => <tr key={p.year}><td>{p.year}</td><td><i className="cy-dot" style={{ background: inkOf(p.party) }} /><b>{p.winner}</b></td><td>{PARTY[p.party] ?? p.party}</td><td>{p.runner ?? 'nobody'}</td><td className="n">{p.ev ? `${p.ev[0]} of ${p.ev[1]}` : '–'}</td><td className="n">{p.votes?.toLocaleString('en-US') ?? '–'}</td><td className="n">{p.pct == null ? '–' : `${p.pct.toFixed(1)}%`}</td><td className="n" style={{ color: (p.margin ?? 0) < 0 ? 'var(--oc-mil)' : undefined }}>{p.margin == null ? '–' : signed(p.margin, 1)}</td><td className="n">{p.turnout == null ? '–' : `${p.turnout}%`}</td></tr>)}</tbody>
        </table></div>
        <Src>Wikipedia, read once a week: presidential elections by popular vote margin, party divisions of the Congresses, midterm elections. In the first elections only some states held a popular vote.</Src>
      </section>
    </>
  );
}
