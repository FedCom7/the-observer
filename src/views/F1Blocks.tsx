// Formula 1's own cards: the championship at a glance on the Home screen, the standings,
// the team-mates, a driver's season and career, and what 75 years of racing add up to.
import { Phased } from '../components/Phased';
import { Fragment, type ReactNode } from 'react';
import { MultiLine } from '../components/charts';
import { Score } from '../components/common';
import { newsTime } from '../core/time';
import type { NewsItem } from '../core/types';
import type { F1Data, F1Standing } from '../sources/f1';
import type { F1Driver, F1SeasonFile } from '../sources/f1Season';
import { Bar, colourOf, raceCode, type F1Tab } from './F1Screens';

const GOLD = '#c9a227';
const PODIUM = ['#d4af37', '#a8a9ad', '#b0764a'];
const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;
const bars = (last: string, first = '130px') => ({ display: 'grid', gridTemplateColumns: `${first} 1fr ${last}`, gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }) as const;
const cut = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
const Fill = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${Math.max(0, v / Math.max(1e-9, max)) * 100}%`, minWidth: v > 0 ? 3 : 0, background: color }} />;
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const lastName = (n: string) => n.replace(/ (Jr\.?|Sr\.?)$/, '').split(' ').slice(-1)[0];

/** The same driver under the names of three sources ("Kimi", "Andrea Kimi"; "Pérez", "Perez"). */
const isDriver = (name: string, x: F1Driver) => plain(name).endsWith(plain(x.last)) && plain(name).includes(plain(x.first).split(' ').slice(-1)[0]);
const driverOf = (d: F1SeasonFile | null, name: string) => (d ? Object.values(d.drivers).find(x => isDriver(name, x)) : undefined);
const teamKey = (s: string) => plain(s).replace(/ f1 team| racing$/g, '').replace('brabham-repco', 'brabham');
/** Today's colour of a team, under any of its names; grey for the ones that are gone */
export const teamInk = (d: F1SeasonFile | null, name: string | null | undefined) => (d && name ? Object.values(d.teams).find(t => teamKey(t.name) === teamKey(name))?.colour : null) ?? 'var(--o-other)';

export interface F1HomeProps { d: F1SeasonFile | null; f1: F1Data; status: string; news: NewsItem[]; now: number; go: (tab: F1Tab) => void; next: ReactNode; latest: ReactNode; weekend: ReactNode }

/** The first screen: the whole championship on one page, today and its history. Every card opens the screen with the detail. */
export function F1Home({ d, f1, status, news, now, go, next, latest, weekend }: F1HomeProps) {
  const Head = ({ children, to, label }: { children: ReactNode; to: F1Tab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
  const H = d?.history, uniq = (xs: string[]) => new Set(xs).size;
  return (
    <Phased id="f1">
      <section className="ocard" data-full>
        <div className="tm-club">
          <img className="lg-light" src="https://a.espncdn.com/i/teamlogos/leagues/500/f1.png" alt="" /><img className="lg-dark" src="https://a.espncdn.com/i/teamlogos/leagues/500-dark/f1.png" alt="" />
          <div>
            <h2>Formula 1 World Championship</h2>
            <dl>{([['First season', '1950'], ['On the grid', d ? `${Object.keys(d.teams).length} teams, ${Object.values(d.teams).reduce((a, t) => a + t.drivers.length, 0)} drivers` : '–'], ['Season', status]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          {H && H.winners.length > 0 && <div className="tm-honours">{([[H.winners.length, 'Grands Prix run'], [uniq(H.winners.map(w => w.driver)), 'Different winners'], [uniq(H.champions.map(c => c.driver)), 'World champions']] as const).map(([n, k]) => <div key={k}><b>{n.toLocaleString('en-GB')}</b><span>{k}</span></div>)}</div>}
        </div>
      </section>

      <Fragment key="next">{next}</Fragment>
      <Fragment key="latest">{latest}</Fragment>
      <PointsCard d={d} rows={f1.drivers} shown={8} head={<Head to="now" label="Race weekend">Drivers, {f1.season}</Head>} />
      <PointsCard d={d} rows={f1.constructors} teams shown={8} head={<Head to="now" label="Race weekend">Constructors, {f1.season}</Head>} />
      <Fragment key="weekend">{weekend}</Fragment>
      {d && <FastCars d={d} head={<Head to="power" label="Power">The fastest cars</Head>} />}
      {d && <TeamMates d={d} shown={6} head={<Head to="power" label="Power">Team-mates in qualifying</Head>} />}
      {news.length > 0 && <section className="ocard">
        <Head to="now" label="Race weekend">Headlines</Head>
        <div className="onews">{news.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}
      {d && H && H.champions.length > 0 && <>
        <Tally d={d} shown={7} rows={count(H.champions.map(c => c.driver))} color="var(--o-s1)" head={<Head to="history" label="History">Most drivers' titles</Head>} />
        <Tally d={d} shown={7} teams rows={count(H.champions.flatMap(c => c.constructor ?? []))} head={<Head to="history" label="History">Most constructors' titles</Head>} />
        <section className="ocard">
          <Head to="history" label="History">The last champions</Head>
          {[...H.champions].reverse().slice(0, 18).map((c, i) => <div key={c.year} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '40px minmax(0, 1fr) auto' }}><small style={ink3}>{c.year}</small><span style={cut}><Bar c={teamInk(d, c.team)} /><b style={{ fontWeight: 600 }}>{c.driver}</b> <small style={ink3}>{c.team}</small></span><small style={ink3}>{c.wins} wins</small></div>)}
          <Src>Sources: Jolpica (the Ergast archive), OpenF1</Src>
        </section>
      </>}
    </Phased>
  );
}

/** One of the two championships, as bars in the colours of the teams. */
export function PointsCard({ d, rows, teams = false, head, shown }: { d: F1SeasonFile | null; rows: F1Standing[]; teams?: boolean; head: ReactNode; shown: number }) {
  if (!rows.length) return null;
  const max = Math.max(1, rows[0].points);
  return (
    <section className="ocard">
      {head}
      {rows.map((r, i) => { const x = teams ? undefined : driverOf(d, r.name), c = teams ? teamInk(d, r.name) : x?.colour ?? 'var(--o-other)'; return <div key={r.name} data-more={i >= shown || undefined} style={{ ...bars('40px'), gridTemplateColumns: '20px 118px 1fr 40px' }}><span style={ink3}>{i + 1}</span><span style={cut}>{teams ? r.name : lastName(r.name)}</span><Score as="span"><span style={{ display: 'flex' }}><Fill v={r.points} max={max} color={c} /></span></Score><Score as="b"><span style={{ ...num, display: 'block' }}>{r.points}</span></Score></div>; })}
      <Src>Points. Source: ESPN</Src>
    </section>
  );
}

/** Points after every race and sprint. Team-mates share a colour: the second one is dashed. */
export function TitleFight({ d }: { d: F1SeasonFile }) {
  const last = d.champ.at(-1);
  if (!last || d.champ.length < 2) return null;
  const steps = d.champ.map(c => { const m = d.meetings.find(x => x.key === c.meeting); return `${m ? raceCode(m) : ''}${c.name === 'Sprint' ? '·S' : ''}`; });
  const top = [...last.drivers].sort((a, b) => a[1] - b[1]).slice(0, 8).map(x => x[0]), seen = new Set<string>();
  const teams = [...last.teams].sort((a, b) => a[1] - b[1]).slice(0, 8);
  return (
    <>
      <section className="ocard" data-wide>
        <h2>The drivers' title fight</h2>
        <p className="dek">Points after every race and sprint (·S), top eight; the second driver of a team is dashed.</p>
        <MultiLine steps={steps} unit="points" series={top.map(n => { const t = d.drivers[n]?.team ?? '', dash = seen.has(t); seen.add(t); return { name: d.drivers[n]?.code ?? String(n), color: colourOf(d, t), dash, values: d.champ.map(c => c.drivers.find(x => x[0] === n)?.[2] ?? null) }; })} />
        <Src>Source: OpenF1</Src>
      </section>
      <section className="ocard" data-wide>
        <h2>The constructors' title fight</h2>
        <p className="dek">Points after every race and sprint, top eight.</p>
        <MultiLine steps={steps} unit="points" series={teams.map(([t]) => ({ name: SHORT[t] ?? t.slice(0, 3).toUpperCase(), color: colourOf(d, t), values: d.champ.map(c => c.teams.find(x => x[0] === t)?.[2] ?? null) }))} />
        <Src>Source: OpenF1</Src>
      </section>
    </>
  );
}
const SHORT: Record<string, string> = { 'Red Bull Racing': 'RBR', 'Racing Bulls': 'RB', 'Aston Martin': 'AMR', 'Haas F1 Team': 'HAA' };

export function FastCars({ d, head }: { d: F1SeasonFile; head: ReactNode }) {
  const list = Object.entries(d.power.teams).filter(([t, p]) => d.teams[t] && p.quali != null).sort((a, b) => a[1].quali! - b[1].quali!);
  if (!list.length) return null;
  const max = Math.max(...list.map(([, p]) => Math.max(p.quali!, p.race ?? 0)));
  return (
    <section className="ocard">
      {head}
      <p className="dek">Average gap to the best, in percent of a lap: qualifying (solid) and race pace (light). Shorter is faster.</p>
      {list.map(([t, p]) => <div key={t} style={{ ...bars('48px'), padding: '2.5px 0' }}><span style={cut}><Bar c={d.teams[t].colour} />{t}</span><span style={{ display: 'grid', gap: 2 }}><i style={{ height: 6, borderRadius: 2, minWidth: 2, width: `${(p.quali! / max) * 100}%`, background: colourOf(d, t) }} /><i style={{ height: 6, borderRadius: 2, minWidth: 2, width: `${((p.race ?? 0) / max) * 100}%`, background: colourOf(d, t), opacity: 0.45 }} /></span><b style={num}>{p.quali!.toFixed(2)}%</b></div>)}
      <Src>Computed from OpenF1 lap times</Src>
    </section>
  );
}

/** Who starts ahead inside each team. */
export function TeamMates({ d, head, shown = 20 }: { d: F1SeasonFile; head: ReactNode; shown?: number }) {
  const order = [...(d.champ.at(-1)?.teams ?? [])].sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const pairs = order.flatMap(t => {
    const ds = (d.teams[t]?.drivers ?? []).filter(n => d.power.drivers[n]).sort((a, b) => d.power.drivers[b].h2hQ[0] - d.power.drivers[a].h2hQ[0]);
    return ds.length === 2 && d.power.drivers[ds[0]].h2hQ[0] + d.power.drivers[ds[0]].h2hQ[1] > 0 ? [{ t, a: ds[0], b: ds[1] }] : [];
  });
  if (!pairs.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">How often each one qualified ahead of the driver in the same car.</p>
      {pairs.map(({ t, a, b }, i) => { const [w, l] = d.power.drivers[a].h2hQ, c = colourOf(d, t); return <div key={t} data-more={i >= shown || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '44px 22px 1fr 22px 44px' }}><b>{d.drivers[a]?.code}</b><b style={num}>{w}</b><span style={{ display: 'flex', gap: 2, height: 10 }}><i style={{ flex: w, background: c, borderRadius: 2 }} /><i style={{ flex: l, background: c, opacity: 0.35, borderRadius: 2 }} /></span><span>{l}</span><span style={num}>{d.drivers[b]?.code}</span></div>; })}
      <Src>With the partner they had at each race. Source: OpenF1</Src>
    </section>
  );
}

/** A driver's points against the team-mate, race by race. */
export function DriverPoints({ d, n, mate }: { d: F1SeasonFile; n: number; mate?: number }) {
  if (d.champ.length < 2) return null;
  const x = d.drivers[n], line = (k: number) => d.champ.map(c => c.drivers.find(y => y[0] === k)?.[2] ?? null);
  return (
    <section className="ocard" data-wide>
      <h2>Points through the season</h2>
      <MultiLine steps={d.champ.map(c => { const m = d.meetings.find(y => y.key === c.meeting); return m ? raceCode(m) : ''; })} unit="points" series={[{ name: x.code, color: x.colour ?? 'var(--o-s1)', values: line(n) }, ...(mate ? [{ name: d.drivers[mate].code, color: 'var(--o-ink3)', values: line(mate) }] : [])]} />
      <Src>Source: OpenF1</Src>
    </section>
  );
}

/** Where a driver finishes. */
export function Finishes({ d, n }: { d: F1SeasonFile; n: number }) {
  const rs = d.results.filter(r => r.name === 'Race').flatMap(r => r.results.filter(y => y.n === n)), max = Math.max(1, rs.length);
  if (!rs.length) return null;
  const of = (f: (p: number) => boolean) => rs.filter(r => r.pos != null && !r.dnf && !r.dsq && f(r.pos)).length;
  const list: [string, number, string][] = [['Wins', of(p => p === 1), PODIUM[0]], ['Second', of(p => p === 2), PODIUM[1]], ['Third', of(p => p === 3), PODIUM[2]], ['4th to 10th', of(p => p > 3 && p <= 10), 'var(--o-s1)'], ['Out of the points', of(p => p > 10), 'var(--o-other)'], ['Not classified', rs.filter(r => r.pos == null || r.dnf || r.dsq).length, 'var(--o-s2)']];
  return (
    <section className="ocard">
      <h2>Where the races ended</h2>
      {list.map(([k, v, c]) => <div key={k} style={bars('28px')}><span>{k}</span><Fill v={v} max={max} color={c} /><b style={num}>{v}</b></div>)}
      <Src>{rs.length} Grands Prix. Source: OpenF1</Src>
    </section>
  );
}

/** Career in the championship's books. */
export function Career({ d, x }: { d: F1SeasonFile; x: F1Driver }) {
  const wins = d.history.winners.filter(w => isDriver(w.driver, x)), titles = d.history.champions.filter(c => isDriver(c.driver, x));
  const years = [...new Set(wins.map(w => w.year))].sort((a, b) => b - a), most = Math.max(1, ...years.map(y => wins.filter(w => w.year === y).length)), first = wins[0];
  return (
    <section className="ocard">
      <h2>Career</h2>
      <p className="dek">{wins.length ? `${wins.length} Grand${wins.length > 1 ? 's' : ''} Prix won${titles.length ? `, world champion in ${titles.map(t => t.year).join(', ')}` : ', no title yet'}. First win: ${first.race}, ${first.year}.` : 'No Grand Prix won yet.'}</p>
      {years.map((y, i) => { const w = wins.filter(z => z.year === y); return <div key={y} data-more={i >= 8 || undefined} style={bars('28px')}><span style={cut}>{y} <small style={ink3}>{w[w.length - 1].team}</small></span><Fill v={w.length} max={most} color={titles.some(t => t.year === y) ? GOLD : teamInk(d, w[w.length - 1].team)} /><b style={num}>{w.length}</b></div>; })}
      <Src>{titles.length ? 'Wins by season, in gold the title years. ' : years.length ? 'Wins by season. ' : ''}Sources: Jolpica (the Ergast archive), OpenF1</Src>
    </section>
  );
}

export const count = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((a, k) => { a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

/** A ranking: titles, wins. */
export function Tally({ d, rows, head, dek, color, teams = false, shown }: { d: F1SeasonFile; rows: [string, number][]; head: ReactNode; dek?: string; color?: string; teams?: boolean; shown: number }) {
  if (!rows.length) return null;
  const list = rows.slice(0, 26);
  return (
    <section className="ocard">
      {head}
      {dek && <p className="dek">{dek}</p>}
      {list.map(([k, v], i) => { const on = !teams && Object.values(d.drivers).some(x => isDriver(k, x)); return <div key={k} data-more={i >= shown || undefined} style={{ ...bars('34px', '150px'), padding: '2.5px 0' }}><span style={{ ...cut, fontWeight: on ? 700 : 400 }}>{k}</span><Fill v={v} max={list[0][1]} color={color ?? teamInk(d, k)} /><b style={num}>{v}</b></div>; })}
      <Src>{teams ? 'Colours of the teams racing today. ' : 'In bold those still racing. '}Sources: Jolpica, OpenF1</Src>
    </section>
  );
}

/** Seventy-five years in a few numbers. */
export function F1Records({ d }: { d: F1SeasonFile }) {
  const { champions: C, winners: W } = d.history;
  if (C.length < 2 || !W.length) return null;
  const streak = <T,>(xs: T[], key: (x: T) => string) => { let run = 0, best = { n: 0, end: 0 }; xs.forEach((x, i) => { run = i && key(xs[i - 1]) === key(x) ? run + 1 : 1; if (run > best.n) best = { n: run, end: i }; }); return best; };
  const t = streak(C, c => c.driver), w = streak(W, x => x.driver), k = streak(C.filter(c => c.constructor), c => c.constructor!), K = C.filter(c => c.constructor);
  const season = count(W.map(x => `${x.driver}|${x.year}`))[0], [who, year] = season[0].split('|');
  const years = [...new Set(W.map(x => x.year))], variety = years.map(y => [y, new Set(W.filter(x => x.year === y).map(x => x.driver)).size] as const).sort((a, b) => b[1] - a[1])[0];
  const deep = [...W].filter(x => x.grid > 0).sort((a, b) => b.grid - a.grid)[0], longest = years.map(y => [y, W.filter(x => x.year === y).length] as const).sort((a, b) => b[1] - a[1])[0];
  const lines: [string, string, string | number][] = [
    ['Titles in a row', `${C[t.end].driver}, ${C[t.end - t.n + 1].year} to ${C[t.end].year}`, t.n],
    ['Constructors’ titles in a row', `${K[k.end].constructor}, ${K[k.end - k.n + 1].year} to ${K[k.end].year}`, k.n],
    ['Wins in a row', `${W[w.end].driver}, ${W[w.end].year}`, w.n],
    ['Wins in one season', `${who}, ${year}`, season[1]],
    ['Most winners in one season', String(variety[0]), variety[1]],
    ['Longest season', `${longest[0]}, Grands Prix`, longest[1]],
    ['Won from furthest back', `${deep.driver}, ${deep.race} ${deep.year}`, `P${deep.grid}`],
  ];
  return <section className="ocard"><h2>Records</h2>{lines.map(([a, b, v]) => <div key={a} style={{ ...row, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span>{a}<br /><small style={ink3}>{b}</small></span><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}<Src>Computed from Jolpica and OpenF1</Src></section>;
}

/** Share of races won from pole, by decade. */
export function PoleWins({ d }: { d: F1SeasonFile }) {
  const W = d.history.winners, tens = [...new Set(W.map(w => Math.floor(w.year / 10) * 10))].sort((a, b) => b - a);
  if (tens.length < 2) return null;
  return (
    <section className="ocard">
      <h2>Does pole still matter?</h2>
      <p className="dek">Share of Grands Prix won from pole position, decade by decade.</p>
      {tens.map(t => { const ws = W.filter(w => w.year >= t && w.year < t + 10), p = ws.filter(w => w.grid === 1).length / ws.length; return <div key={t} title={`${ws.length} races`} style={bars('40px', '48px')}><span>{t}s</span><Fill v={p} max={1} color="var(--o-s1)" /><b style={num}>{Math.round(p * 100)}%</b></div>; })}
      <Src>Sources: Jolpica, OpenF1</Src>
    </section>
  );
}

/** Every champion, latest first, in columns. */
export function EveryChampion({ d }: { d: F1SeasonFile }) {
  return (
    <section className="ocard" data-full>
      <h2>Every champion</h2>
      <div style={{ columns: '300px', columnGap: 28 }}>
        {[...d.history.champions].reverse().map(c => <div key={c.year} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '40px minmax(0, 1fr) auto' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{c.year}</b><span><Bar c={teamInk(d, c.team)} /><b style={{ fontWeight: 600 }}>{c.driver}</b> <small style={ink3}>{c.nation}<br />{c.team}{c.constructor && c.constructor !== c.team ? ` · constructors: ${c.constructor}` : ''}</small></span><span style={num}><b>{c.points}</b><br /><small style={ink3}>{c.wins} wins</small></span></div>)}
      </div>
      <Src>Points on the right. The constructors' championship began in 1958. Sources: Jolpica (the Ergast archive), OpenF1</Src>
    </section>
  );
}

/** Wins and poles of the season, under the map of the calendar. */
export function SeasonWins({ d }: { d: F1SeasonFile }) {
  const first = (session: string) => count(d.results.filter(r => r.name === session).flatMap(r => r.results.filter(x => x.pos === 1).map(x => String(x.n))));
  const wins = first('Race'), poles = first('Qualifying');
  if (!wins.length) return null;
  const Block = ({ title, rows }: { title: string; rows: [string, number][] }) => <div><h2>{title}</h2>{rows.map(([n, v]) => <div key={n} style={bars('24px', '92px')}><span style={cut}>{d.drivers[+n]?.last ?? n}</span><Fill v={v} max={rows[0][1]} color={d.drivers[+n]?.colour ?? 'var(--o-other)'} /><b style={num}>{v}</b></div>)}</div>;
  return <Score as="div"><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px 28px' }}><Block title={`Wins, ${d.year}`} rows={wins} /><Block title={`Fastest in qualifying, ${d.year}`} rows={poles} /></div></Score>;
}
