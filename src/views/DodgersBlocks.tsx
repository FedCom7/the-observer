// The Dodgers' own cards: where the season stands, October, the division, the market, their
// strength against the league, and what more than 140 seasons add up to.
import { useMemo, type ReactNode } from 'react';
import { DiffBars, TrendLine, type TrendPoint } from '../components/charts';
import { Score } from '../components/common';
import { QuadrantScatter, RankStrips, ordinal, ranks, type StripMetric } from '../components/power';
import { ocol } from '../components/sheet';
import { useData } from '../core/store';
import { dayShort, fmt } from '../core/time';
import type { Standing } from '../core/types';
import { DODGERS } from '../sources/mlb';
import type { Season } from '../sources/teams';
import { Bracket, SeriesBox, seriesSentence } from './MlbPage';
import { AboveFiveChart, LAD, MlbLogo, STRIPS, WarTables, mlbInk, mlbValues, type MlbFile, type MlbTeam } from './MlbScreens';

const BLUE = ocol('dodgers'), GOLD = '#c9a227';
const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const line = { display: 'grid', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 13 } as const;
const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: color }} />;
const plus = (v: number) => `${v > 0 ? '+' : ''}${v}`;
const byId = (d: MlbFile): Record<string, MlbTeam> => Object.fromEntries(d.teams.map(t => [t.id, t]));
const westOf = (d: MlbFile) => d.teams.filter(t => t.league === 'NL' && t.division === 'West' && d.standings[t.id]).map(t => ({ t, s: d.standings[t.id] })).sort((a, b) => a.s.divRank - b.s.divRank);

/** The last step of a postseason, in the few steps that can be counted */
export function octoberStep(s: Season): string {
  const p = s.postseason ?? '';
  return s.champion ? 'Won the World Series' : /(Lost|Tied) World Series/.test(p) ? 'Lost the World Series' : /Lost NLCS/.test(p) ? 'Championship Series' : /Lost NLDS/.test(p) ? 'Division Series' : /Lost NLWC/.test(p) ? 'Wild Card' : 'No postseason';
}
/** The same in words, for the 1890 tie and the odd cups of the early years too */
export const octoberText = (s: Season) => (/Tied World Series/.test(s.postseason ?? '') ? 'Tied the World Series' : octoberStep(s));

/* ───────────────────────────── Now ───────────────────────────── */

/** The season in three tiles, as Milan's competitions: the division, October, the strength. */
export function DodgersRace({ d }: { d: MlbFile | null }) {
  const { mlb } = useData();
  const s = d?.standings[LAD];
  if (!d || !s || !(s.w + s.l)) return null;
  const west = westOf(d), first = s.divRank === 1, other = west.find(x => x.s.divRank === (first ? 2 : 1));
  const gap = other ? Math.abs((s.w - other.s.w + other.s.l - s.l) / 2) : 0;
  const V = mlbValues(d), rk = ranks(Object.fromEntries(Object.entries(V).map(([k, v]) => [k, v.diffG])))[LAD], p = d.power[LAD];
  const last = mlb?.series.filter(x => x.teams.some(t => t.id === DODGERS)).at(-1);
  const tiles: [string, string, ReactNode, string][] = [
    ['Division', `${ordinal(s.divRank)} in the NL West`, <Score>{s.w}-{s.l}</Score>, other ? `${gap} ${gap === 1 ? 'game' : 'games'} ${first ? 'ahead of' : 'behind'} the ${other.t.short}` : ''],
  ];
  if (last) {
    const us = last.teams.find(t => t.id === DODGERS)!, them = last.teams.find(t => t.id !== DODGERS), won = last.winner === DODGERS, name = d.teams.find(t => t.abbr === them?.abbr)?.short ?? them?.abbr ?? '';
    tiles.push(['October', !last.done ? last.round : won ? (last.round === 'World Series' ? 'Champions' : 'Through') : `Out in the ${last.round}`, <Score>{us.wins}–{them?.wins} against the {name}</Score>, `Best of ${last.bestOf}`]);
  } else tiles.push(['October', first ? 'In, as division winners' : s.wc != null && s.wc <= 3 ? 'In, with a wild card' : 'Out', 'If the season ended today', s.wc != null ? `${ordinal(s.wc)} in the wild card race` : 'Six teams a league']);
  tiles.push(['Strength', `${ordinal(rk)} of ${d.teams.length}`, <Score>Run differential {plus(s.rs - s.ra)}</Score>, p?.pyth != null ? `Played like a ${Math.round(p.pyth * (s.w + s.l))}-win team` : '']);
  return (
    <section className="ocard tm-3">
      <h2>{mlb?.phase === 'off' ? `The ${d.season} season` : 'The race'}</h2>
      <div className="cy-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        {tiles.map(([a, b, c, e]) => <div key={a} className="cy-tile" style={{ borderTopColor: BLUE }}><small>{a}</small><b>{b}</b><span>{c}</span><small style={{ textTransform: 'none', letterSpacing: 0 }}>{e}</small></div>)}
      </div>
      <div className="osrc">Sources: MLB Stats API, ESPN</div>
    </section>
  );
}

/** The season's records in the situations that matter; the last rows only where there is room. */
export function DodgersNumbers({ d, shown = 0 }: { d: MlbFile | null; shown?: number }) {
  const s = d?.standings[LAD];
  if (!s) return null;
  const sp = (k: string) => { const x = s.splits[k]; return x && x[0] + x[1] ? `${x[0]}-${x[1]}` : null; };
  const rows: [string, string | null][] = [['Runs scored and allowed', `${s.rs}–${s.ra}`], ['At home', sp('home')], ['On the road', sp('away')], ['One-run games', sp('oneRun')], ['Extra innings', sp('extraInning')], ['Against winning teams', sp('winners')], ['Last ten', sp('lastTen')]];
  return <>{rows.filter(([, v]) => v).map(([k, v], i) => <div key={k} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, padding: '4px 0', borderTop: '1px solid var(--o-line)', fontSize: 12.5 }}><span style={{ color: 'var(--o-ink2)' }}>{k}</span><Score as="b">{v}</Score></div>)}</>;
}

/** October, series by series; with the margin of every game where the card is the main one. */
export function DodgersOctober({ d, head, className = '' }: { d: MlbFile | null; head?: ReactNode; className?: string }) {
  const { mlb } = useData();
  const mine = mlb?.series.filter(s => s.teams.some(t => t.id === DODGERS)) ?? [];
  if (!mlb || !mine.length) return null;
  const last = mine[mine.length - 1], T = d ? byId(d) : {};
  const games = head ? [] : d?.games.filter(g => g.type !== 'R' && (g.h === LAD || g.a === LAD)) ?? [];
  return (
    <section className={`ocard ${className}`}>
      {head ?? <h2>The Dodgers in October</h2>}
      <p className="dek">{seriesSentence(mlb, last)}{last.done && last.winner !== DODGERS ? ' Their postseason is over.' : ''}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        {mine.map(s => <div key={s.key}><div className="lab">{s.league !== 'MLB' ? `${s.league} ` : ''}{s.round}</div><SeriesBox s={s} /></div>)}
      </div>
      {games.length > 0 && <>
        <div className="lab" style={{ marginTop: 14 }}>Margin of every game</div>
        <DiffBars color={BLUE} bars={games.map(g => { const home = g.h === LAD, opp = T[home ? g.a : g.h], us = home ? g.hs : g.as, them = home ? g.as : g.hs; return { label: `${home ? '' : '@'}${opp?.abbr}`, value: us - them, tip: `${g.series}: ${home ? 'vs' : 'at'} ${opp?.name}, ${us}–${them}` }; })} />
      </>}
      {!head && <details style={{ marginTop: 10 }}><summary className="lab" style={{ cursor: 'pointer' }}>The whole bracket</summary><Bracket series={mlb.series} /></details>}
      <div className="osrc">Source: ESPN{games.length ? ', MLB Stats API' : ''}</div>
    </section>
  );
}

export const westTable = (d: MlbFile): Standing => ({
  passion: 'dodgers', title: 'NL West', cols: ['#', 'Team', 'W-L', 'GB', 'Diff'],
  rows: westOf(d).map(({ t, s }) => ({ rank: s.divRank, name: t.short, values: [`${s.w}-${s.l}`, s.gb === '-' ? '–' : s.gb, plus(s.rs - s.ra)], mine: t.id === LAD })),
});

/** The division, with each team's form at the end. */
export function DodgersWest({ d }: { d: MlbFile | null }) {
  if (!d) return null;
  return (
    <section className="ocard">
      <h2>The NL West</h2>
      <table className="otable">
        <thead><tr><th>Team</th><th className="n">W-L</th><th className="n">GB</th><th className="n">Diff.</th><th className="n">Last 10</th></tr></thead>
        <tbody>{westOf(d).map(({ t, s }) => <tr key={t.id} className={t.id === LAD ? 'me' : ''}><td style={{ whiteSpace: 'nowrap' }}><MlbLogo t={t} />{t.short}</td><td className="n">{s.w}-{s.l}</td><td className="n">{s.gb === '-' ? '–' : s.gb}</td><td className="n">{plus(s.rs - s.ra)}</td><td className="n">{s.splits.lastTen?.join('-') ?? '–'}</td></tr>)}</tbody>
      </table>
      <div className="osrc">Source: MLB Stats API, {d.season} season</div>
    </section>
  );
}

/** Signings, trades and releases of the last 30 days. */
export function DodgersMoves({ d, head }: { d: MlbFile | null; head?: ReactNode }) {
  const list = d?.transactions.filter(x => x.team === LAD || x.from === LAD || x.to === LAD) ?? [];
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head ?? <h2>Latest moves</h2>}
      <p className="dek">Trades, signings and releases of the last 30 days.</p>
      {list.map((x, i) => <div key={i} data-more={i >= 6 || undefined} style={{ ...line, padding: '6px 0', gridTemplateColumns: '72px minmax(0, 1fr)', borderTop: '1px solid var(--o-line)', alignItems: 'baseline' }}><small style={ink3}>{dayShort(Date.parse(`${x.date}T12:00:00Z`))}</small><span>{x.text.replace(/^Los Angeles Dodgers (\w)/, (_, c: string) => c.toUpperCase())}</span></div>)}
      <div className="osrc">Source: MLB Stats API transactions</div>
    </section>
  );
}

/** The regular season: month by month, against the league, game by game. */
export function DodgersGames({ d }: { d: MlbFile | null }) {
  const { mlb } = useData();
  const T = useMemo(() => (d ? byId(d) : {}), [d]);
  if (!d) return null;
  const reg = d.games.filter(g => g.type === 'R' && (g.h === LAD || g.a === LAD)).map(g => { const home = g.h === LAD, us = home ? g.hs : g.as, them = home ? g.as : g.hs; return { at: Date.parse(`${g.date}T18:00:00Z`), home, us, them, opp: T[home ? g.a : g.h] }; });
  if (!reg.length) return null;
  const months = [...new Set(reg.map(g => fmt(g.at, { month: 'long' })))].map(m => { const l = reg.filter(g => fmt(g.at, { month: 'long' }) === m), rs = l.reduce((a, g) => a + g.us, 0), ra = l.reduce((a, g) => a + g.them, 0), w = l.filter(g => g.us > g.them).length; return { m, w, l: l.length - w, rs, ra }; });
  let net = 0;
  const trend: TrendPoint[] = (mlb?.dodgers ?? []).map((g, i) => { net += g.win ? 1 : -1; return { x: g.date, y: net, tip: `Game ${i + 1} · ${dayShort(g.date)} · ${g.win ? 'W' : 'L'} ${g.rs}–${g.ra} ${g.home ? 'vs' : '@'} ${g.opp} · ${plus(net)}` }; });
  return (
    <>
      <section className="ocard">
        <h2>Month by month</h2>
        <table className="otable"><thead><tr><th>Month</th><th className="n">W-L</th><th className="n">Runs</th><th className="n">Allowed</th><th className="n">Diff.</th></tr></thead>
          <tbody>{months.map(x => <tr key={x.m}><td>{x.m}</td><td className="n">{x.w}-{x.l}</td><td className="n">{x.rs}</td><td className="n">{x.ra}</td><td className="n">{plus(x.rs - x.ra)}</td></tr>)}</tbody></table>
        <div className="osrc">Source: MLB Stats API, {d.season} regular season</div>
      </section>
      <section className="ocard" data-full>
        <div className="tm-pair">
          <div>
            <h2>The race, game by game</h2>
            <p className="dek">Wins minus losses, the whole National League. Division winners in colour.</p>
            <AboveFiveChart d={d} lg="NL" only={LAD} />
            <div className="osrc">Computed from MLB results</div>
          </div>
          {trend.length > 1 && <div>
            <h2>The {mlb!.season} regular season, game by game</h2>
            <p className="dek">Wins minus losses after each Dodgers game. Hover for the result.</p>
            <TrendLine points={trend} color={BLUE} unit="over .500" height={300} />
            <div className="osrc">Source: ESPN</div>
          </div>}
        </div>
      </section>
      <section className="ocard" data-full>
        <h2>Every game</h2>
        <p className="dek">Margin of every regular-season game of {d.season}, in order: above the line the wins.</p>
        <DiffBars color={BLUE} bars={reg.map(g => ({ label: '', value: g.us - g.them, tip: `${dayShort(g.at)} ${g.home ? 'vs' : 'at'} ${g.opp?.name}: ${g.us}–${g.them}` }))} />
        <div className="osrc">Source: MLB Stats API</div>
      </section>
    </>
  );
}

/* ───────────────────────────── Power ───────────────────────────── */

const RIVAL = ['var(--o-s4)', 'var(--o-s3)', 'var(--o-s2)', 'var(--o-ink2)'];
const GROUPS: [string, string, string[]][] = [
  ['The team', 'Run differential, glove, legs and close games.', ['diffG', 'defRuns', 'runRuns', 'oneRun']],
  ['The bats', 'How they create runs.', ['wrc', 'iso', 'bbPct', 'kPct', 'opsRisp']],
  ['The arms', 'How they prevent them.', ['fip', 'spEra', 'rpEra', 'k9']],
];
const WHEN: [string, string][] = [['home', 'At home'], ['away', 'On the road'], ['day', 'Day games'], ['night', 'Night games'], ['left', 'Against left-handers'], ['right', 'Against right-handers'], ['oneRun', 'One-run games'], ['extraInning', 'Extra innings'], ['winners', 'Against winning teams'], ['lastTen', 'Last ten']];

export function DodgersPower({ d }: { d: MlbFile }) {
  const V = useMemo(() => mlbValues(d), [d]), T = useMemo(() => byId(d), [d]);
  const t = T[LAD], s = d.standings[LAD], p = d.power[LAD], ink = mlbInk(t);
  if (!t || !s) return null;
  const rivals = westOf(d).filter(x => x.t.id !== LAD).map(x => x.t);
  const strong = STRIPS.map(m => ({ m, r: ranks(Object.fromEntries(Object.entries(V).map(([a, v]) => [a, v[m.key]])), m.low)[LAD] })).filter(x => x.r).sort((a, b) => a.r - b.r);
  const say = (l: typeof strong) => l.map(x => `${x.m.label} (${ordinal(x.r)})`).join(', ');
  const lit = new Set([String(LAD), ...Object.entries(V).sort((a, b) => (b[1].diffG ?? 0) - (a[1].diffG ?? 0)).slice(0, 5).map(([k]) => k)]);
  const pts = (x: string, y: string, tip: (v: Record<string, number | null>) => string) => d.teams.filter(q => V[q.id][x] != null && V[q.id][y] != null).map(q => ({ id: String(q.id), label: q.abbr, x: V[q.id][x]!, y: V[q.id][y]!, color: lit.has(String(q.id)) ? mlbInk(q) : undefined, tip: <><div className="k">{q.name}</div>{tip(V[q.id])}</> }));
  return (
    <>
      <section className="ocard" data-full>
        <h2>How strong they are, {d.season}</h2>
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', margin: '6px 0 12px' }}>
          {([[`${s.w}-${s.l}`, 'Record'], [plus(s.rs - s.ra), 'Run differential'], [ordinal(s.divRank), `${t.league} ${t.division}`], [((p?.warBat ?? 0) + (p?.warPit ?? 0)).toFixed(1), 'Team WAR'], [Math.round((p?.pyth ?? 0) * (s.w + s.l)), 'Expected wins']] as const).map(([v, k]) => <div key={k} className="kpi"><b>{v}</b><span>{k}</span></div>)}
        </div>
        {strong.length > 3 && <p className="dek"><b>Best at:</b> {say(strong.slice(0, 3))}. <b>Weakest at:</b> {say(strong.slice(-3).reverse())}.</p>}
        <div className="olegend"><span><i style={{ background: ink }} />{t.short}</span>{rivals.map((r, i) => <span key={r.id}><i style={{ background: RIVAL[i] }} />{r.short}</span>)}<span><i style={{ background: 'var(--o-other)' }} />Rest of MLB</span></div>
      </section>
      {GROUPS.map(([name, dek, keys]) => (
        <section key={name} className="ocard" data-wide>
          <h2>{name}</h2>
          <p className="dek">{dek} Rank among the 30 teams; the colours are the division, as above.</p>
          <RankStrips metrics={keys.map(k => STRIPS.find(m => m.key === k)).filter((m): m is StripMetric => m != null)} values={V} me={String(LAD)} color={ink} labelOf={a => T[a]?.abbr ?? a} compare={rivals.map((r, i) => ({ id: String(r.id), color: RIVAL[i] }))} />
          <div className="osrc">Source: MLB Stats API</div>
        </section>
      ))}
      <section className="ocard">
        <h2>When they win</h2>
        <p className="dek">Share of games won in each situation. The line marks one in two.</p>
        {WHEN.map(([k, label]) => ({ label, r: s.splits[k] })).filter(x => x.r && x.r[0] + x.r[1]).map(({ label, r }) => { const v = r[0] / (r[0] + r[1]); return (
          <div key={label} style={{ ...line, gridTemplateColumns: 'minmax(0, 138px) 1fr 44px 40px' }}>
            <span style={{ color: 'var(--o-ink2)' }}>{label}</span>
            <span style={{ position: 'relative', height: 10, borderRadius: 2, background: 'var(--o-grid)' }}><i style={{ display: 'block', height: 10, borderRadius: 2, width: `${v * 100}%`, background: v >= 0.5 ? BLUE : 'var(--o-other)' }} /><i style={{ position: 'absolute', left: '50%', top: -3, bottom: -3, width: 1, background: 'var(--o-ink3)' }} /></span>
            <small style={{ ...ink3, ...num }}>{r[0]}-{r[1]}</small><b style={num}>{Math.round(v * 100)}%</b>
          </div>); })}
        <div className="osrc">Source: MLB Stats API</div>
      </section>
      <section className="ocard" data-wide>
        <h2>Runs scored against runs allowed</h2>
        <p className="dek">Per game, all 30 teams. Right scores more, up allows fewer; the strongest in colour.</p>
        <QuadrantScatter height={340} invertY xLabel="Runs scored per game" yLabel="Runs allowed per game (fewer ↑)" corners={['Complete teams', 'Pitching first', 'Slugging first', 'Struggling']} points={pts('rsg', 'rag', v => `${v.rsg} scored, ${v.rag} allowed per game`)} />
        <div className="osrc">Source: MLB Stats API</div>
      </section>
      <section className="ocard" data-wide>
        <h2>Lineup against staff</h2>
        <p className="dek">Hitting (wRC+, 100 = average) against pitching (FIP, lower is better).</p>
        <QuadrantScatter height={340} invertY xLabel="Team wRC+" yLabel="Team FIP (lower ↑)" fmt={v => v.toFixed(1)} fmtX={v => v.toFixed(0)} corners={['Both', 'Arms', 'Bats', 'Neither']} points={pts('wrc', 'fip', v => `wRC+ ${v.wrc} · FIP ${v.fip?.toFixed(2)}`)} />
        <div className="osrc">Source: MLB Stats API</div>
      </section>
      <WarTables d={d} id={LAD} />
    </>
  );
}

/* ───────────────────────────── Team history ───────────────────────────── */

const AWARD: [RegExp, string][] = [[/(^|, )MVP/, 'League MVP'], [/CYA/, 'Cy Young'], [/WS MVP/, 'World Series MVP'], [/ROY/, 'Rookie of the Year'], [/MOY/, 'Manager of the Year']];

export function DodgersLegacy({ seasons, now }: { seasons: Season[]; now: number }) {
  const decades = [...new Set(seasons.map(s => Math.floor(s.start / 10) * 10))].map(d => { const l = seasons.filter(s => Math.floor(s.start / 10) * 10 === d), w = l.reduce((a, s) => a + (s.w ?? 0), 0), g = w + l.reduce((a, s) => a + (s.l ?? 0), 0); return { d, pct: w / Math.max(1, g), titles: l.filter(s => s.champion).length, flags: l.filter(s => s.conferenceChampion).length }; });
  const steps = ['Won the World Series', 'Lost the World Series', 'Championship Series', 'Division Series', 'Wild Card'].map(k => ({ k, n: seasons.filter(s => octoberStep(s) === k).length })).filter(s => s.n);
  const most = Math.max(1, ...steps.map(s => s.n));
  // Every postseason series is written in the season list: "Won NLDS (Padres) 3–2"
  const vs = new Map<string, { w: number; l: number }>();
  for (const s of seasons) for (const m of (s.postseason ?? '').matchAll(/(Won|Lost) [^/(]*\(([^)]+)\)/g)) { const r = vs.get(m[2]) ?? { w: 0, l: 0 }; r[m[1] === 'Won' ? 'w' : 'l']++; vs.set(m[2], r); }
  const foes = [...vs].map(([name, r]) => ({ name, ...r })).sort((a, b) => b.w + b.l - a.w - a.l || b.w - a.w), top = Math.max(1, ...foes.map(f => f.w + f.l));
  const won = seasons.filter(s => s.champion).map(s => s.start), done = seasons.at(-1)?.start ?? new Date(now).getFullYear();
  const waits = [...won.slice(1).map((y, i) => ({ from: won[i], to: y as number | null, n: y - won[i] })), ...(won.length ? [{ from: won[won.length - 1], to: null, n: done - won[won.length - 1] }] : [])].sort((a, b) => b.n - a.n);
  const people = new Map<string, { n: number; what: Map<string, number>; from: number }>();
  for (const s of seasons) for (const m of (s.awards ?? '').matchAll(/([^/(]+)\(([^)]+)\)/g)) for (const a of m[2].split(', ')) {
    const k = AWARD.find(([re]) => re.test(a.replace(/^co-/, '')) && (a.includes('WS') ? re.source.includes('WS') : true))?.[1];
    if (!k) continue;
    const p = people.get(m[1].trim()) ?? { n: 0, what: new Map(), from: s.start };
    p.n++; p.what.set(k, (p.what.get(k) ?? 0) + 1); people.set(m[1].trim(), p);
  }
  const stars = [...people].sort((a, b) => b[1].n - a[1].n || b[1].from - a[1].from);
  return (
    <>
      <section className="ocard">
        <h2>Decade by decade</h2>
        <p className="dek">Share of games won; on the right the pennants and, in gold, the World Series.</p>
        {decades.map(x => <div key={x.d} style={{ ...line, gridTemplateColumns: '48px 1fr 38px 22px 28px' }}><span style={{ color: 'var(--o-ink2)' }}>{x.d}s</span><Bar v={x.pct} max={1} color={x.titles ? BLUE : 'var(--o-other)'} /><b style={num}>{Math.round(x.pct * 100)}%</b><span style={{ ...num, ...ink3 }}>{x.flags || ''}</span><b style={{ ...num, color: 'var(--o-gold)' }}>{x.titles ? `★${x.titles}` : ''}</b></div>)}
        <div className="osrc">Source: Wikipedia season lists</div>
      </section>
      <section className="ocard">
        <h2>How far they went</h2>
        <p className="dek">Their postseasons by the last step; the World Series of 1890, tied, counts among those not won.</p>
        {steps.map((s, i) => <div key={s.k} style={{ ...line, gridTemplateColumns: '150px 1fr 28px' }}><span style={{ color: 'var(--o-ink2)' }}>{s.k}</span><Bar v={s.n} max={most} color={i === 0 ? GOLD : 'var(--o-other)'} /><b style={num}>{s.n}</b></div>)}
      </section>
      <section className="ocard">
        <h2>Who they met in October</h2>
        <p className="dek">Postseason series won (in colour) and lost, by opponent.</p>
        {foes.map((f, i) => <div key={f.name} data-more={i >= 8 || undefined} style={{ ...line, gridTemplateColumns: '104px 1fr 40px' }}><span style={{ color: 'var(--o-ink2)' }}>{f.name}</span><span style={{ display: 'flex', gap: 2, width: `${((f.w + f.l) / top) * 100}%` }}>{f.w > 0 && <i style={{ flex: f.w, height: 10, borderRadius: 2, background: BLUE }} />}{f.l > 0 && <i style={{ flex: f.l, height: 10, borderRadius: 2, background: 'var(--o-other)' }} />}</span><b style={num}>{f.w}–{f.l}</b></div>)}
        <div className="osrc">Source: Wikipedia season lists</div>
      </section>
      <section className="ocard">
        <h2>The waits between titles</h2>
        <p className="dek">Seasons from one World Series to the next.</p>
        {waits.map(w => <div key={w.from} style={{ ...line, gridTemplateColumns: '92px 1fr 62px' }}><span style={{ color: w.to ? 'var(--o-ink2)' : 'var(--o-ink)' }}>{w.from}–{w.to ?? 'now'}</span><Bar v={w.n} max={waits[0].n} color={w.to ? 'var(--o-other)' : BLUE} /><b style={num}>{w.n} {w.n === 1 ? 'year' : 'years'}</b></div>)}
      </section>
      <section className="ocard">
        <h2>The award winners</h2>
        <p className="dek">MVP, Cy Young, Rookie and Manager of the Year, World Series MVP.</p>
        {stars.map(([name, p], i) => <div key={name} data-more={i >= 8 || undefined} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) 24px' }}><span>{name}<br /><small style={ink3}>{[...p.what].map(([k, n]) => (n > 1 ? `${n} ${k}` : k)).join(', ')}</small></span><b style={num}>{p.n}</b></div>)}
        <div className="osrc">Source: Wikipedia season lists</div>
      </section>
    </>
  );
}
