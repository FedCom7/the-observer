// Baseball's own cards: the league at a glance on the Home screen, the World Series game by
// game, the leaders, the market, and what more than a century of World Series add up to.
import { Phased } from '../components/Phased';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Score } from '../components/common';
import { Spaghetti } from '../components/power';
import { dayLong, dayShort, newsTime } from '../core/time';
import type { NewsItem } from '../core/types';
import type { DivisionRow, MlbData } from '../sources/mlb';
import { LAD, MlbLogo, franchise, mlbInk, type MlbFile, type MlbTab, type MlbTeam } from './MlbScreens';

const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;
const bars = (last: string, first = '118px') => ({ display: 'grid', gridTemplateColumns: `${first} 1fr ${last}`, gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }) as const;
const cut = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
const plus = (v: number) => `${v > 0 ? '+' : ''}${v}`;
const pct3 = (v: number) => v.toFixed(3).replace(/^0/, '');
const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${Math.max(0, v / max) * 100}%`, minWidth: v > 0 ? 3 : 0, background: color }} />;
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const useT = (d: MlbFile): Record<number, MlbTeam | undefined> => useMemo(() => Object.fromEntries(d.teams.map(t => [t.id, t])), [d]);
const LEAGUE = { AL: 'American League', NL: 'National League' } as const;
/** ESPN's standings and the MLB file name the clubs differently: the short form is the same */
export const teamOf = (d: MlbFile | null, r: { abbr: string; name: string }) => d?.teams.find(t => t.short === r.name || t.espn === r.abbr.toLowerCase());

export type LeagueRow = DivisionRow & { league: 'AL' | 'NL'; div: string };
const share = (r: { w: number; l: number }) => r.w / Math.max(1, r.w + r.l);

export interface MlbHomeProps { d: MlbFile | null; mlb?: MlbData; all: LeagueRow[]; news: NewsItem[]; now: number; go: (tab: MlbTab) => void; next: ReactNode; spotlight: ReactNode }

/** The first screen: the whole league on one page, today and its history. Every card opens the screen with the detail. */
export function MlbHome({ d, mlb, all, news, now, go, next, spotlight }: MlbHomeProps) {
  const Head = ({ children, to, label }: { children: ReactNode; to: MlbTab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
  const ws = d?.history.worldSeries ?? [], won = (l: string) => ws.filter(x => x.league === l).length;
  const over = mlb?.phase === 'off';
  const facts: [string, string][] = [['National League', '1876'], ['American League', '1901'], ['Teams', '30, in six divisions'], ['Season', mlb ? `${mlb.season}, ${{ off: 'finished', pre: 'about to start', regular: `week ${mlb.week ?? '–'}`, post: 'the postseason' }[mlb.phase]}` : '–'],
    ...(mlb?.phase === 'pre' && mlb.regStart ? [['Opening day', dayLong(mlb.regStart)] as [string, string]] : [])];
  return (
    <Phased id="mlb">
      <section className="ocard" data-full>
        <div className="tm-club">
          <img className="lg-light" src="https://a.espncdn.com/i/teamlogos/leagues/500/mlb.png" alt="" /><img className="lg-dark" src="https://a.espncdn.com/i/teamlogos/leagues/500-dark/mlb.png" alt="" />
          <div>
            <h2>Major League Baseball</h2>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          {ws.length > 0 && <div className="tm-honours">{([[ws.length, 'World Series played'], [won('AL'), 'Won by the American League'], [won('NL'), 'Won by the National League']] as const).map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
        </div>
      </section>

      <Fragment key="next">{next}</Fragment>
      <Fragment key="spotlight">{spotlight}</Fragment>
      {(['AL', 'NL'] as const).map(l => <Seeds key={l} lg={l} all={all} d={d} phase={mlb?.phase} head={<Head to="now" label="Games & standings">{LEAGUE[l]}: the playoff teams</Head>} />)}
      <BestTeams d={d} all={all} head={<Head to="power" label="Power">The best run differentials</Head>} />

      {d && <>
        <WarLeaders d={d} head={<Head to="players" label="Players">The best hitters</Head>} />
        <WarLeaders d={d} arms head={<Head to="players" label="Players">The best pitchers</Head>} />
        {(over || mlb?.phase === 'pre') && <Moves d={d} shown={4} head={<Head to="offseason" label="Off-season">The latest moves</Head>} />}
      </>}

      {news.length > 0 && <section className="ocard">
        <Head to="now" label="Games & standings">Headlines</Head>
        <div className="onews">{news.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}

      {d && ws.length > 0 && <>
        <Titles d={d} shown={8} head={<Head to="history" label="History">Most World Series</Head>} />
        <section className="ocard">
          <Head to="history" label="History">The last champions</Head>
          {[...ws].reverse().slice(0, 18).map((x, i) => { const w = franchise(d, x.winner), l = franchise(d, x.loser); return <div key={x.year} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '40px minmax(0, 1fr) auto' }}><small style={ink3}>{x.year}</small><span><b style={{ fontWeight: 600 }}><MlbLogo t={w} />{w?.short ?? x.winner}</b> <small style={ink3}>over the {l?.short ?? x.loser}</small></span><Score as="b">{x.games ?? ''}</Score></div>; })}
          <Src>Source: Wikipedia</Src>
        </section>
        <Best d={d} shown={8} head={<Head to="history" label="History">The best since 2000</Head>} />
      </>}
    </Phased>
  );
}

/** One league's six playoff places, final or if the season ended today. */
export function Seeds({ lg, all, d, phase, head }: { lg: 'AL' | 'NL'; all: LeagueRow[]; d: MlbFile | null; phase?: MlbData['phase']; head?: ReactNode }) {
  const teams = all.filter(r => r.league === lg), seeds = teams.filter(r => r.seed && r.seed <= 6 && r.w + r.l > 0).sort((a, b) => a.seed! - b.seed!);
  const hunt = teams.filter(r => !r.seed || r.seed > 6).sort((a, b) => share(b) - share(a)).slice(0, 5), last = seeds[seeds.length - 1], running = phase === 'regular';
  if (!seeds.length) return null;
  return (
    <section className="ocard">
      {head ?? <><h2>{LEAGUE[lg]}: {running ? 'if the season ended today' : 'the playoff teams'}</h2><p className="dek">Three division winners, then three wild cards. Seeds 1 and 2 skip the first round.</p></>}
      {seeds.map(r => <div key={r.id} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px minmax(0, 1fr) auto', fontWeight: r.mine ? 700 : 400 }}><b>{r.seed}</b><span><MlbLogo t={teamOf(d, r)} />{r.name} <small style={ink3}>{r.seed! <= 3 ? `${r.div} ${running ? 'leader' : 'winner'}` : 'wild card'}{r.seed! <= 2 ? ', bye' : ''}</small></span><Score as="b">{r.w}-{r.l}</Score></div>)}
      {hunt.map((r, i) => <div key={r.id} data-more={!running || i >= 3 || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px minmax(0, 1fr) auto', ...ink3 }}><span /><span><MlbLogo t={teamOf(d, r)} />{r.name} <small>{((last.w - r.w + r.l - last.l) / 2).toFixed(1).replace('.0', '')} back</small></span><Score>{r.w}-{r.l}</Score></div>)}
      <Src>Source: ESPN standings</Src>
    </section>
  );
}

function BestTeams({ d, all, head }: { d: MlbFile | null; all: LeagueRow[]; head: ReactNode }) {
  const list = [...all].filter(r => r.w + r.l > 0).sort((a, b) => b.diff - a.diff), top = Math.max(1, list[0]?.diff ?? 1);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Runs scored minus runs allowed, the best single measure of a team.</p>
      {list.filter(r => r.diff > 0).map((r, i) => <div key={r.id} data-more={i >= 7 || undefined} style={{ ...bars('48px'), gridTemplateColumns: '118px 1fr 52px 42px', fontWeight: r.mine ? 700 : 400 }}><span style={cut}><MlbLogo t={teamOf(d, r)} />{r.name}</span><Bar v={r.diff} max={top} color={mlbInk(teamOf(d, r))} /><small style={{ ...num, ...ink3 }}><Score>{r.w}-{r.l}</Score></small><b style={num}>{plus(r.diff)}</b></div>)}
      <Src>Source: ESPN standings</Src>
    </section>
  );
}

/** Wins above replacement: the season's best, of the two leagues or of one. */
export function WarLeaders({ d, arms = false, lg, head, shown = 6 }: { d: MlbFile; arms?: boolean; lg?: 'AL' | 'NL'; head: ReactNode; shown?: number }) {
  const T = useT(d);
  const list = (arms ? d.pitchers.filter(p => !lg || p.gs >= 15).map(p => ({ id: p.id, name: p.name, team: p.team, war: p.war, what: `${p.era.toFixed(2)} ERA, ${p.so} K` })) : d.batters.map(b => ({ id: b.id, name: b.name, team: b.team, war: b.war, what: `${b.hr} HR, ${pct3(b.ops)} OPS` }))).filter(x => !lg || T[x.team]?.league === lg).slice(0, 16);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      {list.map((x, i) => <div key={x.id} data-more={i >= shown || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px minmax(0, 1fr) auto 36px', fontWeight: x.team === LAD ? 700 : 400 }}><span style={ink3}>{i + 1}</span><span style={cut}><MlbLogo t={T[x.team]} />{x.name}</span><small style={{ ...ink3, ...num }}>{x.what}</small><b style={num}>{x.war.toFixed(1)}</b></div>)}
      <Src>By wins above replacement (WAR). Source: MLB Stats API</Src>
    </section>
  );
}

/** One counting statistic, as bars. */
export function StatBars({ d, title, dek, rows }: { d: MlbFile; title: string; dek: string; rows: { id: number; name: string; team: number; v: number; text?: string }[] }) {
  const T = useT(d), top = Math.max(0.001, ...rows.map(r => r.v));
  if (!rows.length) return null;
  return (
    <section className="ocard">
      <h2>{title}</h2>
      <p className="dek">{dek}</p>
      {rows.slice(0, 18).map((r, i) => <div key={r.id} data-more={i >= 8 || undefined} style={{ ...bars('40px', '156px'), fontWeight: r.team === LAD ? 700 : 400 }}><span style={cut}><MlbLogo t={T[r.team]} />{r.name}</span><Bar v={r.v} max={top} color={mlbInk(T[r.team])} /><b style={num}>{r.text ?? r.v}</b></div>)}
      <Src>Source: MLB Stats API</Src>
    </section>
  );
}

/** The World Series, one line per game. */
export function FinalGames({ d }: { d: MlbFile }) {
  const T = useT(d), games = [...new Map(d.games.filter(g => g.type === 'W').map(g => [g.id, g])).values()].sort((a, b) => a.date.localeCompare(b.date));
  if (!games.length) return null;
  const wins: Record<number, number> = {};
  return (
    <section className="ocard">
      <h2>The World Series, game by game</h2>
      {games.map((g, i) => {
        const home = g.hs > g.as, w = home ? g.h : g.a, l = home ? g.a : g.h; wins[w] = (wins[w] ?? 0) + 1;
        return <div key={g.id} style={{ ...row, gridTemplateColumns: '78px minmax(0, 1fr) auto' }}><small style={ink3}>Game {i + 1}<br />{dayShort(Date.parse(`${g.date}T12:00:00Z`))}</small><span><b style={{ fontWeight: 600 }}><MlbLogo t={T[w]} />{T[w]?.short}</b> <small style={ink3}>{home ? 'at home to' : 'at'} the {T[l]?.short}<br />Series {wins[w]}–{wins[l] ?? 0}</small></span><Score as="b">{Math.max(g.hs, g.as)}–{Math.min(g.hs, g.as)}</Score></div>;
      })}
      <Src>Source: MLB Stats API</Src>
    </section>
  );
}

const when = (date: string) => dayShort(Date.parse(`${date}T12:00:00Z`));
const mine = (x: MlbFile['transactions'][number]) => x.team === LAD || x.to === LAD || x.from === LAD;

export function Moves({ d, head, shown }: { d: MlbFile; head: ReactNode; shown: number }) {
  const T = useT(d);
  if (!d.transactions.length) return null;
  return (
    <section className="ocard">
      {head}
      {d.transactions.slice(0, 16).map((x, i) => <div key={i} data-more={i >= shown || undefined} style={{ ...row, gridTemplateColumns: '70px minmax(0, 1fr)', alignItems: 'baseline', fontWeight: mine(x) ? 600 : 400 }}><small style={ink3}>{when(x.date)}</small><span><MlbLogo t={x.team ? T[x.team] : undefined} />{x.text}</span></div>)}
      <Src>Source: MLB Stats API</Src>
    </section>
  );
}

/** Clubs by number of moves in the last 30 days. */
export function BusyClubs({ d }: { d: MlbFile }) {
  const T = useT(d), n: Record<number, number> = {};
  for (const x of d.transactions) for (const id of new Set([x.team, x.from, x.to])) if (id && T[id]) n[id] = (n[id] ?? 0) + 1;
  const list = Object.entries(n).map(([id, v]) => ({ t: T[+id]!, v })).sort((a, b) => b.v - a.v || a.t.short.localeCompare(b.t.short));
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>The busiest clubs</h2>
      <p className="dek">Moves in the last 30 days, minor league contracts included.</p>
      {list.map(({ t, v }, i) => <div key={t.id} data-more={i >= 10 || undefined} style={{ ...bars('28px'), fontWeight: t.id === LAD ? 700 : 400 }}><span style={cut}><MlbLogo t={t} />{t.short}</span><Bar v={v} max={list[0].v} color={mlbInk(t)} /><b style={num}>{v}</b></div>)}
      <Src>Source: MLB Stats API</Src>
    </section>
  );
}

/** Trades, or the Dodgers' own moves. */
export function SomeMoves({ d, title, dek, of }: { d: MlbFile; title: string; dek: string; of: 'trades' | 'dodgers' }) {
  const T = useT(d), list = d.transactions.filter(x => (of === 'trades' ? x.type === 'Trade' : mine(x)));
  return (
    <section className="ocard">
      <h2>{title}</h2>
      <p className="dek">{list.length ? dek : 'Nothing in the last 30 days.'}</p>
      {list.slice(0, 14).map((x, i) => <div key={i} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '70px minmax(0, 1fr)', alignItems: 'baseline' }}><small style={ink3}>{when(x.date)}</small><span><MlbLogo t={x.team ? T[x.team] : undefined} />{x.text}</span></div>)}
      <Src>Source: MLB Stats API</Src>
    </section>
  );
}

/** A team's division through the season. */
export function DivisionRace({ d, id }: { d: MlbFile; id: number }) {
  const T = useT(d), me = T[id];
  const teams = d.teams.filter(t => t.league === me?.league && t.division === me?.division);
  const lines = useMemo(() => { const reg = [...new Map(d.games.filter(g => g.type === 'R').map(g => [g.id, g])).values()]; return teams.map(t => { let v = 0; return { t, v: reg.filter(g => g.h === t.id || g.a === t.id).map(g => (v += (g.h === t.id) === (g.hs > g.as) ? 1 : -1)) }; }); }, [d, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Math.max(0, ...lines.map(l => l.v.length));
  if (!me || n < 2) return null;
  return (
    <section className="ocard" data-wide>
      <h2>The {me.league} {me.division} race</h2>
      <p className="dek">Wins minus losses after every game.</p>
      <Spaghetti fmt={plus} steps={Array.from({ length: n }, (_, i) => String(i + 1))} series={lines.map(({ t, v }) => ({ id: String(t.id), label: t.short, values: Array.from({ length: n }, (_, i) => v[i] ?? null), color: t.id === id ? mlbInk(t) : 'var(--o-other)' }))} />
      <Src>Computed from MLB results</Src>
    </section>
  );
}

const SPLITS: [string, string][] = [['home', 'At home'], ['away', 'On the road'], ['winners', 'Against winning teams'], ['oneRun', 'One-run games'], ['extraInning', 'Extra innings'], ['day', 'Day games'], ['night', 'Night games'], ['left', 'Against left-handers'], ['right', 'Against right-handers'], ['lastTen', 'Last ten']];
/** Where and how a team wins. */
export function TeamSplits({ d, id }: { d: MlbFile; id: number }) {
  const s = d.standings[id]?.splits, T = useT(d);
  if (!s) return null;
  return (
    <section className="ocard">
      <h2>When they win</h2>
      <p className="dek">Share of games won in each situation; the line is one in two.</p>
      {SPLITS.filter(([k]) => s[k] && s[k][0] + s[k][1] > 0).map(([k, label]) => { const [w, l] = s[k], p = w / (w + l); return <div key={k} style={{ ...bars('40px', '146px'), gridTemplateColumns: '146px 1fr 48px 40px' }}><span>{label}</span><span style={{ position: 'relative', height: 10, borderRadius: 2, background: 'var(--o-grid)' }}><i style={{ position: 'absolute', inset: 0, width: `${p * 100}%`, borderRadius: 2, background: mlbInk(T[id]) }} /><i style={{ position: 'absolute', left: '50%', top: -2, width: 1.5, height: 14, background: 'var(--o-ink2)' }} /></span><small style={{ ...num, ...ink3 }}>{w}-{l}</small><b style={num}>{Math.round(p * 100)}%</b></div>; })}
      <Src>Source: MLB Stats API</Src>
    </section>
  );
}

export function Titles({ d, head, shown = 40 }: { d: MlbFile; head: ReactNode; shown?: number }) {
  const ws = d.history.worldSeries;
  const tally = d.teams.map(t => ({ t, w: ws.filter(x => franchise(d, x.winner)?.id === t.id).length, l: ws.filter(x => franchise(d, x.loser)?.id === t.id).length })).sort((a, b) => b.w - a.w || b.l - a.l), max = Math.max(1, ...tally.map(x => x.w + x.l));
  return (
    <section className="ocard">
      {head}
      <p className="dek">Solid bars are titles, light bars lost Series. Clubs that moved count with today's name.</p>
      {tally.map(({ t, w, l }, i) => <div key={t.id} data-more={i >= shown || undefined} style={{ ...bars('48px'), fontSize: 12.5, padding: '2.5px 0', fontWeight: t.id === LAD ? 700 : 400 }}><span style={cut}><MlbLogo t={t} />{t.short}</span><span style={{ display: 'flex', height: 10 }}><i style={{ width: `${(w / max) * 100}%`, background: mlbInk(t), borderRadius: '2px 0 0 2px' }} /><i style={{ width: `${(l / max) * 100}%`, background: mlbInk(t), opacity: 0.3 }} /></span><span style={{ ...num, color: 'var(--o-ink2)' }}>{w}–{l}</span></div>)}
      <Src>Source: Wikipedia, List of World Series champions</Src>
    </section>
  );
}

/** Winning percentage over the seasons since 2000. */
export function Best({ d, head, shown = 40 }: { d: MlbFile; head: ReactNode; shown?: number }) {
  const years = Object.values(d.history.seasons);
  const list = d.teams.map(t => { const s = years.map(y => y[t.id]).filter(Boolean), w = s.reduce((a, x) => a + x.w, 0), l = s.reduce((a, x) => a + x.l, 0); return { t, w, l, div: s.filter(x => x.div).length, p: w / Math.max(1, w + l) }; }).filter(x => x.w + x.l > 0).sort((a, b) => b.p - a.p);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Share of regular-season games won; the small number is the divisions won.</p>
      {list.map(({ t, div, p }, i) => <div key={t.id} data-more={i >= shown || undefined} style={{ ...bars('40px'), gridTemplateColumns: '118px 1fr 28px 40px', fontSize: 12.5, padding: '2.5px 0', fontWeight: t.id === LAD ? 700 : 400 }}><span style={cut}><MlbLogo t={t} />{t.short}</span><Bar v={p} max={0.7} color={mlbInk(t)} /><small style={{ ...num, ...ink3 }}>{div || ''}</small><b style={num}>{pct3(p)}</b></div>)}
      <Src>Source: MLB Stats API standings</Src>
    </section>
  );
}

/** The World Series in a few numbers. */
export function SeriesRecords({ d }: { d: MlbFile }) {
  const ws = d.history.worldSeries;
  if (ws.length < 2) return null;
  const id = (n: string) => franchise(d, n)?.id, name = (n: string) => franchise(d, n)?.short ?? n;
  let run = 0, best = { n: 0, who: '', from: 0, to: 0 };
  ws.forEach((x, i) => { run = i && id(ws[i - 1].winner) === id(x.winner) ? run + 1 : 1; if (run > best.n) best = { n: run, who: name(x.winner), from: ws[i - run + 1].year, to: x.year }; });
  let lr = 0, lb = { n: 0, l: '', from: 0, to: 0 };
  ws.forEach((x, i) => { lr = i && ws[i - 1].league === x.league ? lr + 1 : 1; if (lr > lb.n) lb = { n: lr, l: x.league, from: ws[i - lr + 1].year, to: x.year }; });
  const pairs = Object.entries(ws.reduce<Record<string, number>>((a, x) => { const k = [name(x.winner), name(x.loser)].sort().join(' and '); a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])[0];
  const last = d.teams.map(t => ({ t, y: Math.max(0, ...ws.filter(x => id(x.winner) === t.id).map(x => x.year)) })), never = last.filter(x => !x.y), oldest = last.filter(x => x.y).sort((a, b) => a.y - b.y)[0];
  const sweeps = ws.filter(x => x.games === '4–0'), seven = ws.filter(x => x.games === '4–3'), end = ws[ws.length - 1].year;
  const lines: [string, string, string | number][] = [
    ['Titles in a row', `${best.who}, ${best.from} to ${best.to}`, best.n],
    ['Longest run of a league', `${lb.l === 'AL' ? 'American' : 'National'} League, ${lb.from} to ${lb.to}`, lb.n],
    ['Most played final', pairs[0], `${pairs[1]} times`],
    ['Went to a seventh game', `Last in ${seven[seven.length - 1]?.year}`, seven.length],
    ['Won 4–0', `Last in ${sweeps[sweeps.length - 1]?.year}, ${name(sweeps[sweeps.length - 1]?.winner ?? '')}`, sweeps.length],
    ...(oldest ? [['Longest wait since a title', `${oldest.t.short}, champions in ${oldest.y}`, `${end - oldest.y} years`] as [string, string, string]] : []),
    ['Never won one', never.map(x => x.t.short).join(', '), never.length],
  ];
  return <section className="ocard"><h2>World Series records</h2>{lines.map(([a, b, v]) => <div key={a} style={{ ...row, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span>{a}<br /><small style={ink3}>{b}</small></span><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}<Src>Source: Wikipedia, List of World Series champions</Src></section>;
}

/** Which league won, decade by decade. */
export function ByDecade({ d }: { d: MlbFile }) {
  const ws = d.history.worldSeries, tens = [...new Set(ws.map(x => Math.floor(x.year / 10) * 10))].sort((a, b) => b - a);
  if (!tens.length) return null;
  const AL = 'var(--o-rep)', NL = 'var(--o-dem)', dot = (c: string) => <i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: c, marginRight: 6 }} />;
  return (
    <section className="ocard">
      <h2>Titles by decade</h2>
      <p className="dek">{dot(AL)}American League <span style={{ marginLeft: 12 }}>{dot(NL)}National League</span></p>
      {tens.map(t => { const al = ws.filter(x => x.year >= t && x.year < t + 10 && x.league === 'AL').length, nl = ws.filter(x => x.year >= t && x.year < t + 10 && x.league === 'NL').length; return <div key={t} style={bars('36px', '48px')}><span>{t}s</span><span style={{ display: 'flex', gap: 2, height: 10 }}><i style={{ width: `${al * 10}%`, background: AL, borderRadius: 2 }} /><i style={{ width: `${nl * 10}%`, background: NL, borderRadius: 2 }} /></span><b style={num}>{al}–{nl}</b></div>; })}
      <Src>Source: Wikipedia, List of World Series champions</Src>
    </section>
  );
}

/** Every World Series, latest first, in columns. */
export function EverySeries({ d }: { d: MlbFile }) {
  return (
    <section className="ocard" data-full>
      <h2>Every World Series</h2>
      <div style={{ columns: '300px', columnGap: 28 }}>
        {[...d.history.worldSeries].reverse().map(x => { const w = franchise(d, x.winner), l = franchise(d, x.loser), me = w?.id === LAD || l?.id === LAD; return <div key={x.year} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '40px minmax(0, 1fr) auto', background: me ? 'var(--o-accent-soft)' : undefined }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{x.year}</b><span><b style={{ fontWeight: 600 }}><MlbLogo t={w} />{x.winner}</b> <small style={ink3}>{x.league}<br />over the {x.loser}</small></span><b style={num}>{x.games}</b></div>; })}
      </div>
      <Src>None was played in 1904 and 1994. Source: Wikipedia, List of World Series champions</Src>
    </section>
  );
}
