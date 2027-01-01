// The endurance section's own cards: the championship and Le Mans at a glance on the Home
// screen, the standings of both classes, the winners, and a century of the 24 Hours.
import { Phased } from '../components/Phased';
import { Fragment, type ReactNode } from 'react';
import { onColor } from '../components/cards';
import { MultiLine } from '../components/charts';
import { Score } from '../components/common';
import { countdown, dayLong, dayShort, newsTime } from '../core/time';
import type { NewsItem } from '../core/types';
import { crew, type WecData, type WecRace } from '../sources/wec';
import { brandInk, brandOf, short, type WecSeasonFile, type WecTab, type WecWins } from './WecScreens';

const GOLD = '#c9a227', MEDAL: Record<string, string> = { '1': '#e7c55a', '2': '#c9ccd3', '3': '#d8a072' };
const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;
const cut = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
const Fill = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ display: 'block', height: 10, borderRadius: 2, width: `${Math.max(0, v / Math.max(1e-9, max)) * 100}%`, minWidth: v > 0 ? 3 : 0, background: color }} />;
const Bar = ({ c }: { c: string }) => <span style={{ display: 'inline-block', width: 4, height: 12, background: c, marginRight: 6, verticalAlign: -1 }} />;
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;

/** Rows of name, bar and number. */
function Ranking({ rows, shown, first = '150px', last = '34px' }: { rows: { k: string; label: ReactNode; v: number; color: string; title?: string }[]; shown: number; first?: string; last?: string }) {
  const max = Math.max(1, ...rows.map(r => r.v));
  return <>{rows.map((r, i) => <div key={r.k} title={r.title} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: `minmax(0, ${first}) 1fr ${last}`, gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }}><span style={cut}>{r.label}</span><Score as="span"><Fill v={r.v} max={max} color={r.color} /></Score><Score as="b"><span style={{ ...num, display: 'block' }}>{r.v}</span></Score></div>)}</>;
}

/* ───────────── Standings ───────────── */

export function CrewPoints({ wec, head, shown }: { wec: WecData; head: ReactNode; shown: number }) {
  const list = wec.standings?.hypercarDrivers ?? [];
  if (!list.length) return null;
  return <section className="ocard">{head}<Ranking shown={shown} first="190px" rows={list.slice(0, 16).map(c => ({ k: c.pos + c.names[0], label: crew(c.names), title: c.team, v: c.points ?? 0, color: brandInk(brandOf(c.team)) }))} /><Src>Points; a driver who missed a race is listed alone. Source: Wikipedia</Src></section>;
}

export function MakePoints({ wec, head }: { wec: WecData; head: ReactNode }) {
  const list = wec.standings?.hypercarManufacturers ?? [];
  if (!list.length) return null;
  return <section className="ocard">{head}<Ranking shown={list.length} first="110px" rows={list.map(c => ({ k: c.name, label: c.name, v: c.points ?? 0, color: brandInk(brandOf(c.name)) }))} /><Src>Points of the Hypercar manufacturers. Source: Wikipedia</Src></section>;
}

export function Gt3Points({ wec, d, head, shown }: { wec: WecData; d: WecSeasonFile | null; head: ReactNode; shown: number }) {
  const list = wec.standings?.lmgt3Teams ?? [];
  if (!list.length) return null;
  return <section className="ocard">{head}<Ranking shown={shown} first="190px" rows={list.map(c => ({ k: c.name, label: <><b>#{c.name}</b> {c.team}</>, title: d?.cars[c.name]?.vehicle ?? undefined, v: c.points ?? 0, color: brandInk(brandOf(d?.cars[c.name]?.vehicle)) }))} /><Src>Points, in the colour of the car's make. Source: Wikipedia</Src></section>;
}

interface GridRow { k: string; label: ReactNode; results: string[]; points: number | null }
/** Finishing position at every round. */
function ResultsGrid({ rounds, rows, head }: { rounds: string[]; rows: GridRow[]; head: string }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="otable tight" style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
        <thead><tr><th>{head}</th>{rounds.map(r => <th key={r} style={{ textAlign: 'center' }}>{r}</th>)}<th className="n">Pts</th></tr></thead>
        <tbody>{rows.map(r => (
          <tr key={r.k}>
            <td>{r.label}</td>
            {rounds.map((_, i) => { const v = r.results[i] ?? '', n = Number(v); return <td key={i} style={{ textAlign: 'center', padding: '4px 2px' }}><Score><span style={{ display: 'inline-block', minWidth: 30, borderRadius: 4, padding: '2px 4px', background: MEDAL[v] ?? (n && n <= 10 ? 'color-mix(in srgb, var(--oc-mot) 18%, var(--o-card))' : v ? 'var(--o-grid)' : 'transparent'), color: MEDAL[v] ? '#1d1d1f' : 'var(--o-ink)', fontWeight: MEDAL[v] ? 700 : 400 }}>{v || '·'}</span></Score></td>; })}
            <td className="n"><b>{r.points}</b></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Both classes, drivers and cars, race by race. */
export function EveryResult({ wec, d }: { wec: WecData; d: WecSeasonFile | null }) {
  const st = wec.standings;
  if (!st || !st.hypercarDrivers.length) return null;
  const crews = (list: typeof st.hypercarDrivers, color: (c: typeof list[number]) => string) => list.slice(0, 16).map(c => ({ k: c.pos + c.names[0], label: <><Bar c={color(c)} />{crew(c.names)}</>, results: c.results, points: c.points }));
  const gt = (n?: string) => brandInk(brandOf(d?.cars[n ?? '']?.vehicle));
  // Every manufacturer runs two cars: the best and the other one
  const makes: GridRow[] = st.hypercarManufacturers.flatMap(m => [{ k: m.name, label: <><Bar c={brandInk(brandOf(m.name))} />{m.name}</>, results: m.results, points: m.points }, ...(m.results2 ? [{ k: `${m.name}2`, label: <small style={{ ...ink3, paddingLeft: 10 }}>second car</small>, results: m.results2, points: null }] : [])]);
  return (
    <section className="ocard" data-full>
      <h2>Every result, {wec.season}</h2>
      <p className="dek">Finishing position in the class at every round: gold, silver and bronze for the podium, Ret for a retirement.</p>
      <div className="tm-pair" style={{ gap: 26 }}>
        <ResultsGrid head="Hypercar drivers" rounds={st.rounds} rows={crews(st.hypercarDrivers, c => brandInk(brandOf(c.team)))} />
        <ResultsGrid head="LMGT3 drivers" rounds={st.rounds} rows={crews(st.lmgt3Drivers, c => gt(st.lmgt3Teams.find(t => t.team === c.team)?.name))} />
        <ResultsGrid head="Hypercar manufacturers" rounds={st.rounds} rows={makes} />
        <ResultsGrid head="LMGT3 cars" rounds={st.rounds} rows={st.lmgt3Teams.slice(0, 16).map(t => ({ k: t.name, label: <><Bar c={gt(t.name)} /><b>#{t.name}</b> {t.team}</>, results: t.results, points: t.points }))} />
      </div>
      <Src><a href={st.url} target="_blank" rel="noreferrer">Source: Wikipedia</a>, updated after each race</Src>
    </section>
  );
}

/* ───────────── The season ───────────── */

/** Winners of a round: Hypercar from the classification, LMGT3 from the season table (the timing pages only publish the first class). */
export function roundWinners(wec: WecData, round: number) {
  const race = wec.results[String(round)]?.sessions.find(s => s.kind === 'race' && s.final);
  const gt3 = race?.rows.find(r => /GT3/i.test(r.cls)), wiki = wec.standings?.lmgt3Teams.find(t => t.results[round - 1] === '1');
  return { hyper: race?.rows.find(r => /HYPERCAR/i.test(r.cls)), gt3: gt3 ? { name: gt3.number, team: gt3.team } : wiki };
}

export function SeasonWinners({ wec, d, head, shown = 20 }: { wec: WecData; d: WecSeasonFile; head: ReactNode; shown?: number }) {
  if (!d.rounds.length) return null;
  return (
    <section className="ocard">
      {head}
      {[...d.rounds].reverse().map((r, i) => { const w = roundWinners(wec, r.round); return (
        <div key={r.round} data-more={i >= shown || undefined} style={{ ...row, gridTemplateColumns: '58px minmax(0, 1fr)', alignItems: 'start' }}>
          <small style={ink3}>{dayShort(Date.parse(r.end))}</small>
          <span><b style={{ fontWeight: 600 }}>{short(r.name)}</b><Score as="span"><small style={{ display: 'block', color: 'var(--o-ink2)' }}>{w.hyper && <><Bar c={brandInk(brandOf(w.hyper.vehicle))} />#{w.hyper.number} {w.hyper.team}</>}{w.gt3 && <><br /><span style={ink3}>LMGT3: #{w.gt3.name} {w.gt3.team}</span></>}</small></Score></span>
        </div>
      ); })}
      <Src>Source: fiawec.com</Src>
    </section>
  );
}

/** Wins and podiums of the season, under the map of the calendar. */
export function SeasonTally({ wec }: { wec: WecData }) {
  const makes = wec.standings?.hypercarManufacturers ?? [];
  if (!makes.length) return null;
  const of = (f: (v: string) => boolean) => makes.map(m => ({ k: m.name, label: m.name, color: brandInk(brandOf(m.name)), v: [...m.results, ...(m.results2 ?? [])].filter(f).length })).filter(x => x.v).sort((a, b) => b.v - a.v);
  const Block = ({ title, rows }: { title: string; rows: ReturnType<typeof of> }) => <div><h2>{title}</h2><Ranking rows={rows} shown={20} first="96px" last="22px" /></div>;
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px 28px' }}><Block title={`Wins, ${wec.season}`} rows={of(v => v === '1')} /><Block title={`Podiums, ${wec.season}`} rows={of(v => ['1', '2', '3'].includes(v))} /></div>;
}

export function LeMansNext({ race, d, now, head }: { race: WecRace; d: WecSeasonFile | null; now: number; head: ReactNode }) {
  const t = Date.parse(race.sessions.find(s => s.kind === 'race')?.start ?? race.end ?? ''), last = d?.leMans?.editions?.at(-1);
  return (
    <section className="ocard s-next">
      {head}
      <h3>{dayLong(t)} {race.year}</h3>
      <div className="s-cd">{countdown(t - now)}<small>until the start{race.provisional ? ' · schedule provisional' : ''}</small></div>
      {last && <div style={{ ...row, gridTemplateColumns: '1fr', marginTop: 10 }}><span><small style={ink3}>Winners in {last.year}</small><Score as="div"><b style={{ fontWeight: 600 }}>{crew(last.drivers)}</b> <small style={ink3}>{last.car}, {last.laps} laps</small></Score></span></div>}
    </section>
  );
}

/* ───────────── Power ───────────── */

export function FastCars({ d, head }: { d: WecSeasonFile; head: ReactNode }) {
  const avg = (b: string, k: string[]) => { const xs = d.rounds.map(r => k.map(x => d.pace[b][`${x}${r.round}`]).find(v => v != null)).filter((v): v is number => v != null); return xs.length ? xs.reduce((a, v) => a + v, 0) / xs.length : null; };
  const list = Object.keys(d.pace).map(b => ({ b, q: avg(b, ['hyperpole', 'quali']), r: avg(b, ['race']) })).filter((x): x is { b: string; q: number; r: number } => x.q != null && x.r != null).sort((a, b) => a.q + a.r - b.q - b.r);
  if (!list.length) return null;
  const max = Math.max(...list.flatMap(x => [x.q, x.r])), bar = (v: number, c: string, o = 1) => <i style={{ display: 'block', height: 6, borderRadius: 2, minWidth: 2, width: `${(v / max) * 100}%`, background: c, opacity: o }} />;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Average gap to the best, in percent of a lap: qualifying (solid) and best race lap (light). Shorter is faster.</p>
      {list.map(x => <div key={x.b} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 48px 48px', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 13 }}><span style={cut}><Bar c={brandInk(x.b)} />{x.b}</span><span style={{ display: 'grid', gap: 2 }}>{bar(x.q, brandInk(x.b))}{bar(x.r, brandInk(x.b), 0.45)}</span><b style={num}>{x.q.toFixed(2)}%</b><span style={num}>{x.r.toFixed(2)}%</span></div>)}
      <Src>Computed from fiawec.com results</Src>
    </section>
  );
}

/** What the two cars of every manufacturer brought home. */
export function ManufacturerForm({ wec }: { wec: WecData }) {
  const makes = wec.standings?.hypercarManufacturers ?? [];
  if (!makes.length) return null;
  const parts: [string, string, (v: string) => boolean][] = [['Win', GOLD, v => v === '1'], ['Podium', '#a8a9ad', v => v === '2' || v === '3'], ['4th to 10th', 'var(--o-s1)', v => +v > 3 && +v <= 10], ['Lower', 'var(--o-other)', v => +v > 10], ['Retired', 'var(--o-s2)', v => /^(ret|dns|nc|dsq)/i.test(v)]];
  return (
    <section className="ocard">
      <h2>What the cars brought home</h2>
      <p className="dek">Every start of the season by result, both cars of each manufacturer.</p>
      <div className="olegend">{parts.map(([k, c]) => <span key={k}><i style={{ background: c }} />{k}</span>)}</div>
      {makes.map(m => { const all = [...m.results, ...(m.results2 ?? [])]; return <div key={m.name} style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 13 }}><span style={cut}>{m.name}</span><Score as="span"><span style={{ display: 'flex', gap: 2 }}>{parts.map(([k, c, f]) => { const n = all.filter(f).length; return n ? <span key={k} title={`${k}: ${n}`} style={{ flex: n, background: c, color: '#fff', fontSize: 11, fontWeight: 700, textAlign: 'center', borderRadius: 2, lineHeight: '18px' }}>{n}</span> : null; })}</span></Score></div>; })}
      <Src>Source: Wikipedia</Src>
    </section>
  );
}

/* ───────────── Le Mans ───────────── */

/** The make that won an edition: from the list of manufacturers, since a car's name can end with its engine's maker (Mirage-Ford) */
const winnerInk = (d: WecSeasonFile, year: number) => brandInk(brandOf(d.leMans?.manufacturers.find(m => m.years.includes(year))?.name));

export function LeMansTally({ rows, head, dek, shown, makes = false }: { rows: WecWins[]; head: ReactNode; dek?: string; shown: number; makes?: boolean }) {
  if (!rows.length) return null;
  return <section className="ocard">{head}{dek && <p className="dek">{dek}</p>}<Ranking shown={shown} rows={rows.slice(0, 26).map(m => ({ k: m.name, label: m.name, title: m.years.join(', '), v: m.wins, color: makes ? brandInk(brandOf(m.name)) : 'var(--o-s1)' }))} /><Src>Overall wins. Source: Wikipedia</Src></section>;
}

export function LeMansLast({ d, head, shown }: { d: WecSeasonFile; head: ReactNode; shown: number }) {
  const list = [...(d.leMans?.editions ?? [])].reverse().slice(0, 20);
  if (!list.length) return null;
  return <section className="ocard">{head}{list.map((e, i) => <div key={e.year} data-more={i >= shown || undefined} style={{ ...row, gridTemplateColumns: '40px minmax(0, 1fr)' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{e.year}</b><span><Bar c={winnerInk(d, e.year)} /><b style={{ fontWeight: 600 }}>{crew(e.drivers)}</b><br /><small style={ink3}>{e.car}</small></span></div>)}<Src>Source: Wikipedia</Src></section>;
}

export function LeMansCards({ d }: { d: WecSeasonFile }) {
  const lm = d.leMans, E = lm?.editions ?? [];
  if (!lm || !E.length) return null;
  const far = E.filter(e => e.km).sort((a, b) => b.km! - a.km!)[0], streak = lm.manufacturers.map(m => { let run = 0, best = 0, end = 0; const won = new Set(m.years); for (const e of E) { run = won.has(e.year) ? run + 1 : 0; if (run > best) { best = run; end = e.year; } } return { m: m.name, best, end }; }).sort((a, b) => b.best - a.best)[0];
  const most = Math.max(...E.map(e => e.laps ?? 0)), longest = lm.manufacturers.filter(m => m.wins > 1).map(m => ({ m: m.name, wait: Math.max(...m.years.slice(1).map((y, i) => y - m.years[i])) })).sort((a, b) => b.wait - a.wait)[0];
  const lines: [string, string, string | number][] = [
    ['Most wins, driver', lm.drivers[0].name, lm.drivers[0].wins],
    ['Most wins, manufacturer', lm.manufacturers[0].name, lm.manufacturers[0].wins],
    ['Most wins, team', lm.teams?.[0]?.name ?? '', lm.teams?.[0]?.wins ?? ''],
    ['Wins in a row, manufacturer', `${streak.m}, the last in ${streak.end}`, streak.best],
    ['Longest distance', `${far.car}, ${far.year}`, `${Math.round(far.km!).toLocaleString('en-GB')} km`],
    ['Most laps', E.filter(e => e.laps === most).map(e => `${e.car}, ${e.year}`).join('; '), most],
    ['Longest wait between two wins', longest.m, `${longest.wait} years`],
    ['Manufacturers that have won', `${E[0].year} to ${E.at(-1)!.year}, ${E.length} editions`, lm.manufacturers.length],
  ];
  const shownMakes = lm.manufacturers.filter(m => brandOf(m.name) && m.wins > 2), other = 'var(--o-other)', inkOf = (year: number) => (shownMakes.some(m => m.years.includes(year)) ? winnerInk(d, year) : other);
  return (
    <>
      <LeMansTally makes rows={lm.manufacturers} shown={12} head={<h2>Wins by manufacturer</h2>} />
      <LeMansTally rows={lm.drivers} shown={12} head={<h2>Wins by driver</h2>} />
      <LeMansTally rows={lm.teams ?? []} shown={10} head={<h2>Wins by team</h2>} />
      <section className="ocard"><h2>Records</h2>{lines.map(([a, b, v]) => <div key={a} style={{ ...row, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span>{a}<br /><small style={ink3}>{b}</small></span><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}<Src>Computed from Wikipedia's list of winners</Src></section>
      <section className="ocard" data-wide>
        <h2>How far the winners went</h2>
        <p className="dek">Kilometres in 24 hours. Chicanes, rain and safety cars explain most of the drops.</p>
        <MultiLine steps={E.map(e => String(e.year))} unit="km" series={[{ name: 'km', color: 'var(--o-s1)', values: E.map(e => (e.km ? Math.round(e.km) : null)) }]} />
        <Src>Source: Wikipedia</Src>
      </section>
      <section className="ocard" data-full>
        <h2>A century of the 24 Hours</h2>
        <p className="dek">The winning manufacturer of every edition: the eras of Bentley, Ferrari, Ford, Porsche, Audi and Toyota at a glance. No race in 1936 and from 1940 to 1948.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(54px, 1fr))', gap: 3 }}>
          {E.map(e => <div key={e.year} title={`${e.year}: ${e.car}, ${crew(e.drivers)}`} style={{ height: 30, background: inkOf(e.year), color: onColor(inkOf(e.year)), fontSize: 11, fontWeight: 600, display: 'grid', placeItems: 'center', borderRadius: 3 }}>{e.year}</div>)}
        </div>
        <div className="olegend" style={{ marginTop: 10 }}>{shownMakes.map(m => <span key={m.name}><i style={{ background: brandInk(brandOf(m.name)) }} />{m.name}</span>)}<span><i style={{ background: other }} />Others</span></div>
        <Src>Source: Wikipedia, List of 24 Hours of Le Mans winners</Src>
      </section>
      <section className="ocard" data-full>
        <h2>Every winner</h2>
        <div style={{ columns: '300px', columnGap: 28 }}>
          {[...E].reverse().map(e => <div key={e.year} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '40px minmax(0, 1fr) auto' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{e.year}</b><span><Bar c={winnerInk(d, e.year)} /><b style={{ fontWeight: 600 }}>{crew(e.drivers)}</b><br /><small style={ink3}>{e.car}</small></span><span style={num}>{e.laps}<br /><small style={ink3}>laps</small></span></div>)}
        </div>
        <Src>Source: Wikipedia</Src>
      </section>
    </>
  );
}

/* ───────────── History of the championship ───────────── */

const count = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((a, k) => { a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
const asWins = (rows: [string, number][]): WecWins[] => rows.map(([name, wins]) => ({ name, nation: null, wins, years: [] }));

export function WecTitles({ d }: { d: WecSeasonFile }) {
  const C = d.champions ?? [];
  if (!C.length) return null;
  const Titles = ({ title, rows, shown, makes }: { title: string; rows: WecWins[]; shown: number; makes?: boolean }) => <section className="ocard"><h2>{title}</h2><Ranking shown={shown} rows={rows.map(m => ({ k: m.name, label: m.name, v: m.wins, color: makes ? brandInk(brandOf(m.name)) : 'var(--o-s1)' }))} /><Src>Since 2012. Source: Wikipedia</Src></section>;
  return (
    <>
      <Titles title="Titles by driver" shown={7} rows={asWins(count(C.flatMap(c => c.drivers)))} />
      <Titles makes title="Titles by manufacturer" shown={10} rows={asWins(count(C.flatMap(c => c.manufacturer ?? [])))} />
      <Titles makes title="Champion drivers by make" shown={10} rows={asWins(count(C.flatMap(c => brandOf(c.team) ?? [])))} />
      <section className="ocard" data-full>
        <h2>Every champion</h2>
        <div style={{ columns: '340px', columnGap: 28 }}>
          {[...C].reverse().map(c => <div key={c.season} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '58px minmax(0, 1fr)' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{c.season}</b><span><Bar c={brandInk(brandOf(c.team))} /><b style={{ fontWeight: 600 }}>{crew(c.drivers)}</b><br /><small style={ink3}>{c.team}{c.manufacturer ? ` · manufacturers: ${c.manufacturer}` : ''}</small></span></div>)}
        </div>
        <Src>In 2018–19, 2019–20 and 2021 the second title went to a team. Source: Wikipedia</Src>
      </section>
    </>
  );
}

/* ───────────── Home ───────────── */

export function WecHome({ wec, d, status, news, now, go, next, latest, leMans }: { wec: WecData; d: WecSeasonFile | null; status: string; news: NewsItem[]; now: number; go: (t: WecTab) => void; next: ReactNode; latest: ReactNode; leMans: WecRace | undefined }) {
  const Head = ({ children, to, label }: { children: ReactNode; to: WecTab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
  const C = d?.champions ?? [], lm = d?.leMans, cars = Object.values(d?.cars ?? {}), of = (k: string) => cars.filter(c => c?.cls?.toLowerCase() === k).length;
  return (
    <Phased id="wec">
      <section className="ocard" data-full>
        <div className="tm-club">
          <div>
            <h2>World Endurance Championship and 24 Hours of Le Mans</h2>
            <dl>{([['First season', '2012'], ['First Le Mans', '1923'], ['Cars', d ? `${of('hypercar')} Hypercars, ${of('lmgt3')} LMGT3` : '–'], ['Season', status]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          {lm?.editions && <div className="tm-honours">{([[lm.editions.length, 'Le Mans run'], [lm.manufacturers.length, 'Makes that won it'], [C.length, 'WEC seasons']] as const).map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
        </div>
      </section>
      <Fragment key="next">{next}</Fragment>
      <Fragment key="latest">{latest}</Fragment>
      {leMans && <LeMansNext race={leMans} d={d} now={now} head={<Head to="lemans" label="Le Mans">24 Hours of Le Mans {leMans.year}</Head>} />}
      <CrewPoints wec={wec} shown={8} head={<Head to="now" label="Race weekend">Hypercar drivers, {wec.season}</Head>} />
      <MakePoints wec={wec} head={<Head to="now" label="Race weekend">Hypercar manufacturers, {wec.season}</Head>} />
      <Gt3Points wec={wec} d={d} shown={7} head={<Head to="now" label="Race weekend">LMGT3, {wec.season}</Head>} />
      {d && <SeasonWinners wec={wec} d={d} shown={4} head={<Head to="now" label="Race weekend">Race winners, {wec.season}</Head>} />}
      {d && <FastCars d={d} head={<Head to="power" label="Power">The fastest Hypercars</Head>} />}
      {lm && <LeMansTally makes rows={lm.manufacturers} shown={8} head={<Head to="lemans" label="Le Mans">Most Le Mans wins</Head>} />}
      {d && <LeMansLast d={d} shown={5} head={<Head to="lemans" label="Le Mans">The last Le Mans winners</Head>} />}
      {C.length > 0 && <section className="ocard">
        <Head to="history" label="History">The last champions</Head>
        {[...C].reverse().map((c, i) => <div key={c.season} data-more={i >= 5 || undefined} style={{ ...row, gridTemplateColumns: '54px minmax(0, 1fr)' }}><small style={ink3}>{c.season}</small><span><Bar c={brandInk(brandOf(c.team))} /><b style={{ fontWeight: 600 }}>{crew(c.drivers)}</b><br /><small style={ink3}>{c.team}</small></span></div>)}
        <Src>Source: Wikipedia</Src>
      </section>}
      {news.length > 0 && <section className="ocard">
        <Head to="now" label="Race weekend">Headlines</Head>
        <div className="onews">{news.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}
    </Phased>
  );
}
