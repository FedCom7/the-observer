// World Cup & Euros screens beyond the home (national team strength by World Football
// Elo, Italy, the record of both tournaments) and the Milan Season and Power screens
// (Serie A with expected goals). Data: football.json and football-season.json.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DiffBars, MultiLine } from '../components/charts';
import { Dumbbells, PercentileGrid, QuadrantScatter, RankStrips, Spaghetti, ordinal, ranks, type GridCol, type StripMetric } from '../components/power';
import { getJSON } from '../core/fetcher';
import { COUNTRY, EURO_FINALS, WC_FINALS, type Final } from '../sources/football';
import { GOLD, cut, flow, ink3, line, num } from '../components/cards';
import { Score } from '../components/common';
import { ResultsList } from '../components/Results';
import { fmt } from '../core/time';

export const WC_TABS = [['home', 'Home'], ['now', 'Road to the Euros'], ['power', 'Power'], ['italy', 'Italy'], ['history', 'History'], ['how', 'How it works']] as const;
export type WcTab = typeof WC_TABS[number][0];

interface SaGame { date: string; home: boolean; xg: number; xga: number; npxg: number; npxga: number; ppda: number | null; ppdaAllowed: number | null; deep: number; deepAllowed: number; gf: number; ga: number; xpts: number; pts: number; result: string; opp: string | null }
export interface FootballSeason {
  updated: string;
  elo: { table: { rank: number; code: string; name: string; rating: number; peak: number }[]; history: Record<string, { name: string; years: [number, number][] }>; italy: { date: string; home: string; away: string; hs: number; as: number; type: string; venue: string | null; change: number; after: number; opp: string }[] } | null;
  serieA: { season: number; teams: { id: string; name: string; games: SaGame[] }[] } | null;
}
export function useFootballSeason(enabled = true) {
  const [d, setD] = useState<FootballSeason | null>(null);
  useEffect(() => { if (!enabled) return; let on = true; getJSON<FootballSeason>(`${import.meta.env.BASE_URL}data/football-season.json`, 30 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, [enabled]);
  return d;
}

const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
export const AZZURRO = '#3f8fe0';
const TYPE: Record<string, string> = { F: 'Friendly', WC: 'World Cup', WQ: 'World Cup qual.', EC: 'Euro', EQ: 'Euro qual.', ENA: 'Nations League', ENB: 'Nations League', ENL: 'Nations League', ENQ: 'Nations League play-off', CA: 'Copa América' };
const RIVAL_COL: Record<string, string> = { IT: AZZURRO, FR: '#9a7bff', ES: '#e5484d', EN: 'var(--o-ink2)', DE: 'var(--o-ink)', PT: '#3fae5a', NL: '#ff8a33', AR: '#74c8e8', BR: '#e8c200' };

/* ───────────────────────────── National teams: Power ───────────────────────────── */

export const BigNations = ({ e, head }: { e: NonNullable<FootballSeason['elo']>; head?: ReactNode }) => {
  const years = [...new Set(Object.values(e.history).flatMap(h => h.years.map(y => y[0])))].sort((a, b) => a - b).filter(y => y >= 2000);
  const low = Math.min(...Object.values(e.history).flatMap(h => h.years.filter(y => y[0] >= 2000).map(y => y[1])));
  return (
    <section className="ocard" data-full>
      {head ?? <><h2>The big nations since 2000</h2><p className="dek">Elo at the end of every year: the rise and fall of the great football nations. Italy in blue.</p></>}
      <MultiLine base={Math.floor(low / 100) * 100} steps={years.map(String)} unit="Elo" series={Object.entries(e.history).map(([code, h]) => ({ name: h.name, color: RIVAL_COL[code] ?? 'var(--o-other)', values: years.map(y => h.years.find(x => x[0] === y)?.[1] ?? null) }))} />
      <Src>Source: eloratings.net</Src>
    </section>
  );
};

export function PowerScreen({ s }: { s: FootballSeason }) {
  const e = s.elo;
  if (!e) return <section className="ocard" data-full><p className="dek">Ratings not available.</p></section>;
  const it = e.table.find(t => t.code === 'IT');
  const max = e.table[0]?.rating ?? 1, min = e.table[Math.min(59, e.table.length - 1)]?.rating ?? 0;
  return (
    <>
      <BigNations e={e} />
      <section className="ocard" data-full>
        <h2>The strongest national teams</h2>
        <p className="dek">World Football Elo: every match moves points from loser to winner, more for a surprise, a big margin or an important game. Number one: <b>{e.table[0]?.name}</b>. Italy: <b>{it ? `${ordinal(it.rank)}, ${it.rating}` : '–'}</b>. A 100-point gap is about a 64% chance of winning.</p>
        <div style={{ columns: '3 300px', columnGap: 30 }}>
          {e.table.slice(0, 60).map(t => <div key={t.code} title={`Best ever rating: ${t.peak}`} style={{ breakInside: 'avoid', display: 'grid', gridTemplateColumns: '22px 128px 1fr 40px', gap: 8, alignItems: 'center', fontSize: 12.5, padding: '3px 0', fontWeight: t.code === 'IT' ? 700 : 400 }}><span style={ink3}>{t.rank}</span><span style={cut}>{t.name}</span><span style={{ height: 10, width: `${((t.rating - min + 50) / (max - min + 50)) * 100}%`, background: t.code === 'IT' ? AZZURRO : 'var(--o-other)', borderRadius: 2 }} /><b style={num}>{t.rating}</b></div>)}
        </div>
        <Src>Source: eloratings.net</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── Italy ───────────────────────────── */

const day = (d: string) => fmt(Date.parse(d), { day: 'numeric', month: 'short', year: 'numeric' });
export const ItalyForm = ({ e, head }: { e: NonNullable<FootballSeason['elo']>; head?: ReactNode }) => {
  const ms = e.italy, won = (m: typeof ms[number]) => (m.home === 'IT' ? m.hs > m.as : m.as > m.hs);
  const w = ms.filter(won).length, d = ms.filter(m => m.hs === m.as).length;
  const it = e.history.IT, peak = it?.years.reduce((a, y) => (y[1] > a[1] ? y : a), it.years[0]);
  return (
    <section className="ocard" data-full>
      {head ?? <h2>Italy, match by match</h2>}
      <p className="dek">The last {ms.length} matches: {w} wins, {d} draws, {ms.length - w - d} defeats. The bars show how many Elo points each result won or lost.{peak ? ` Italy's best year-end rating since 1990: ${peak[1]} in ${peak[0]}.` : ''}</p>
      <DiffBars color={AZZURRO} bars={[...ms].reverse().map(m => ({ label: '', value: m.change, tip: `${day(m.date)} · ${m.home === 'IT' ? 'Italy' : m.opp} ${m.hs}–${m.as} ${m.home === 'IT' ? m.opp : 'Italy'} · ${TYPE[m.type] ?? m.type} · Elo ${m.change > 0 ? '+' : ''}${m.change} → ${m.after}` }))} />
      <Src>Source: eloratings.net</Src>
    </section>
  );
};

/** What Italy did at every edition of the two tournaments. */
const ItalyRecord = () => (
  <section className="ocard" data-full>
    <h2>Italy at every tournament</h2>
    <div className="tm-pair">
      {([['World Cup', WC_FINALS], ['European Championship', EURO_FINALS]] as const).map(([t, list]) => (
        <div key={t}>
          <div className="lab">{t}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 6 }}>
            {list.map(f => { const [c, ink] = f.italy === 'Winners' ? [GOLD, '#111'] : /final|place|runners/i.test(f.italy) ? ['var(--o-accent-soft)', 'var(--o-ink)'] : ['var(--o-grid)', 'var(--o-ink3)']; return <div key={f.year} style={{ padding: '5px 8px', borderRadius: 4, background: c, color: ink, fontSize: 11.5 }}><b>{f.year}</b><br />{f.italy}</div>; })}
          </div>
        </div>
      ))}
    </div>
  </section>
);

export function ItalyScreen({ s }: { s: FootballSeason }) {
  const e = s.elo;
  return (
    <>
      {e && <ItalyForm e={e} />}
      <ItalyRecord />
      <ResultsList team={{ sport: 'soccer', league: 'all', id: '162' }} />
      {e && <section className="ocard" data-full>
        <h2>The last {e.italy.length} matches and their Elo points</h2>
        <div style={flow(420)}>{e.italy.map(m => { const home = m.home === 'IT', gf = home ? m.hs : m.as, ga = home ? m.as : m.hs; return (
          <div key={m.date + m.opp} style={{ ...line, gridTemplateColumns: '88px minmax(0, 1.2fr) 36px minmax(0, 1fr) 34px 38px', gap: 8, fontSize: 12.5, breakInside: 'avoid' }}>
            <span style={ink3}>{day(m.date)}</span><span style={cut}>{home ? '' : 'at '}{m.opp}</span>
            <Score as="b"><span style={{ color: gf > ga ? 'var(--o-s3)' : gf < ga ? 'var(--o-s2)' : 'var(--o-ink2)' }}>{gf}–{ga}</span></Score>
            <span style={{ ...cut, ...ink3 }}>{TYPE[m.type] ?? m.type}</span><span style={num}>{m.change > 0 ? '+' : ''}{m.change}</span><span style={{ ...num, ...ink3 }}>{m.after}</span>
          </div>); })}</div>
        <Src>Elo points won or lost, then the rating after the match · eloratings.net</Src>
      </section>}
    </>
  );
}

/* ───────────────────────────── History ───────────────────────────── */

type Latest = { year: number; abbr: string; runnerUp?: string; score?: string; hosts?: string; goals?: number; matches?: number } | null | undefined;
const name = (c: string) => COUNTRY[c] ?? c;
/** Every World Cup final, with the last edition from the collector if the list does not have it yet. */
const cups = (l: Latest): Final[] => [...WC_FINALS, ...(l && !WC_FINALS.some(f => f.year === l.year) ? [{ year: l.year, host: l.hosts ?? '', winner: l.abbr, second: l.runnerUp ?? '', score: l.score ?? '', goals: l.goals, matches: l.matches, italy: '–' }] : [])];

/** One tile per edition, Italy in blue. */
export const Tiles = ({ list }: { list: Final[] }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(62px, 1fr))', gap: 4 }}>
    {list.map(({ year, winner: c }) => <div key={year} title={`${year}: ${name(c)}`} style={{ padding: '5px 0', textAlign: 'center', borderRadius: 4, background: c === 'ITA' ? AZZURRO : 'var(--o-grid)', color: c === 'ITA' ? '#06121f' : 'var(--o-ink)', fontSize: 11 }}><b>{year}</b><br />{c}</div>)}
  </div>
);

/** Goals per match at every World Cup. */
export function GoalsPerMatch({ latest, head }: { latest: Latest; head: ReactNode }) {
  const list = cups(latest).filter(f => f.goals && f.matches), v = (f: Final) => f.goals! / f.matches!;
  const max = Math.max(...list.map(v));
  return (
    <section className="ocard" data-full>
      {head}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'min(8px, 0.6vw)', height: 190 }}>
        {list.map((f, i) => (
          <div key={f.year} title={`${f.year}: ${f.goals} goals in ${f.matches} matches`} style={{ flex: '1 1 0', minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', textAlign: 'center', fontSize: 'clamp(7px, 0.75vw, 11px)' }}>
            <b>{v(f).toFixed(1)}</b>
            <span style={{ height: `${(v(f) / max) * 80}%`, borderRadius: '3px 3px 0 0', background: i === list.length - 1 ? GOLD : 'var(--o-s1)' }} />
            <span style={{ ...ink3, paddingTop: 4 }}>’{String(f.year).slice(2)}</span>
          </div>
        ))}
      </div>
      <Src>From 5.4 in 1954 to 2.2 in 1990 · FIFA</Src>
    </section>
  );
}

/** The last finals, newest first. */
export function LastFinals({ latest, shown, head }: { latest: Latest; shown: number; head: ReactNode }) {
  const all = [...cups(latest).map(f => ({ ...f, cup: 'World Cup' })), ...EURO_FINALS.map(f => ({ ...f, cup: 'Euro' }))].sort((a, b) => b.year - a.year);
  return <section className="ocard">{head}{all.slice(0, 20).map((f, i) => <div key={f.cup + f.year} data-more={i >= shown || undefined} style={{ ...line, gridTemplateColumns: '108px minmax(0, 1fr) auto' }}><span style={ink3}>{f.cup} {f.year}</span><Score as="span"><b>{name(f.winner)}</b> {name(f.second)}</Score><Score as="b">{f.score.replace(/ \(.*/, '')}</Score></div>)}</section>;
}

export function HistoryScreen({ latest }: { latest: Latest }) {
  const wc = cups(latest);
  return (
    <>
      {([['World Cup', wc], ['European Championship', EURO_FINALS]] as const).map(([title, list]) => (
        <section key={title} className="ocard" data-full>
          <h2>{title}: every winner and every final</h2>
          <p className="dek">One tile per edition; Italy in blue. {title === 'World Cup' ? 'No tournament in 1942 and 1946 (war).' : 'Held every four years since 1960; 2020 was played in 2021.'}</p>
          <Tiles list={list} />
          <div style={{ ...flow(430), marginTop: 12 }}>
            {[...list].reverse().map(f => (
              <div key={f.year} style={{ ...line, gridTemplateColumns: '36px minmax(0, 1.5fr) auto', breakInside: 'avoid', alignItems: 'start' }}>
                <b style={{ color: 'var(--o-gold)' }}>{f.year}</b>
                <Score as="span"><b style={f.winner === 'ITA' ? { color: AZZURRO } : undefined}>{name(f.winner)}</b> beat {name(f.second)}<br /><small style={ink3}>in {f.host} · Italy: {f.italy.toLowerCase()}</small></Score>
                <Score as="b"><span style={num}>{f.score}</span></Score>
              </div>
            ))}
          </div>
          <Src>a.e.t.: after extra time · p: on penalties{title === 'World Cup' ? ' · 1950: deciding match of the final group' : ' · 1968: replay after a 1–1 draw'}</Src>
        </section>
      ))}
      <GoalsPerMatch latest={latest} head={<h2>Goals per match at every World Cup</h2>} />
    </>
  );
}

export function HowScreen() {
  const P = ({ children }: { children: ReactNode }) => <p style={{ margin: '0 0 10px', lineHeight: 1.55, fontSize: 14 }}>{children}</p>;
  return (
    <section className="ocard" data-full>
      <div className="tm-pair">
        <div>
          <h2>The World Cup</h2>
          <P><b>48 teams</b> since 2026 (it was 32): twelve groups of four, the top two and the eight best third-placed teams go to a round of 32, then knock-out to the final. Every four years; the 2030 edition is shared by Spain, Portugal and Morocco, with three opening games in South America for the centenary.</P>
          <P><b>Qualifying</b> is by confederation. For 2030 Europe has 14 direct places, plus those of the hosts Spain and Portugal, and one team in the intercontinental play-offs: the 36 best nations play in three groups of twelve, six matches each, and the first of the tables go through; the others meet in play-offs.</P>
        </div>
        <div>
          <h2>The European Championship</h2>
          <P><b>24 teams</b>, six groups of four; the top two and the four best third-placed teams go to the round of 16. Euro 2028 is in the United Kingdom and Ireland.</P>
          <P><b>Qualifying</b> for 2028 has twelve groups of four or five: the winners and the eight best runners-up go to the finals, the other runners-up to the play-offs in March 2028. Two places are kept for hosts that do not make it on the pitch.</P>
          <P>The <b>Nations League</b> fills the autumn: its table decides the pots of the qualifying draw and gives a second route, through play-offs, to teams that miss out in their group.</P>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────── Milan: Season and Power ───────────────────────────── */

const MILAN = 'AC Milan';
const ROSSO = '#fb090b';

function teamTotals(t: { games: SaGame[] }) {
  const g = t.games, n = g.length || 1, sum = (k: keyof SaGame) => g.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  const ppd = g.map(x => x.ppda).filter((x): x is number => x != null);
  return { games: g.length, pts: sum('pts'), xpts: sum('xpts'), gf: sum('gf'), ga: sum('ga'), xg: sum('xg') / n, xga: sum('xga') / n, npxg: sum('npxg') / n, npxga: sum('npxga') / n, ppda: ppd.reduce((a, x) => a + x, 0) / (ppd.length || 1), deep: sum('deep') / n, deepAllowed: sum('deepAllowed') / n, finishing: (sum('gf') - sum('xg')) / n, keeping: (sum('xga') - sum('ga')) / n, luck: sum('pts') - sum('xpts') };
}

/** Expected goals come from Understat alone: when it stops, the charts must say where they end. */
export function XgPause({ s, full }: { s: FootballSeason; full?: boolean }) {
  const games = s.serieA?.teams.find(t => t.name === MILAN)?.games ?? [];
  const last = games.length ? Date.parse(games[games.length - 1].date.replace(' ', 'T') + 'Z') : null;
  if (last == null || Date.now() - last < 25 * 86400e3) return null;
  return <section className="ocard" data-full={full || undefined} data-fixed><b>Expected goals stop at {new Date(last).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.</b><p className="dek" style={{ marginBottom: 0 }}>Understat, their only free source, has been offline since. The xG charts and the title race cover the first {games.length} matchdays and will catch up when it returns.</p></section>;
}

export function MilanSeason({ s }: { s: FootballSeason }) {
  const sa = s.serieA;
  const m = sa?.teams.find(t => t.name === MILAN);
  if (!sa || !m) return <section className="ocard"><p className="dek">Serie A data not available.</p></section>;
  // Points after each matchday, every team
  const n = Math.max(...sa.teams.map(t => t.games.length));
  const cum = (t: { games: SaGame[] }) => { let a = 0; return Array.from({ length: n }, (_, i) => (t.games[i] ? (a += t.games[i].pts) : null)); };
  const tops = [...sa.teams].sort((a, b) => teamTotals(b).pts - teamTotals(a).pts).slice(0, 4).map(t => t.name);
  return (
    <>
      <section className="s-two">
        <div className="ocard">
          <h2>Match by match</h2>
          <p className="dek">Expected goals for (blue) and against (orange) in every Serie A match: the quality of the chances, whatever the score.</p>
          <Dumbbells aLabel="xG against" bLabel="xG for" aColor="var(--o-s2)" bColor="var(--o-s1)" better="high" fmt={v => v.toFixed(2)} rows={m.games.map((g, i) => ({ id: String(i), label: `${g.home ? '' : '@'}${(g.opp ?? '').slice(0, 10)} ${g.gf}–${g.ga}`, a: g.xga, b: g.xg }))} />
        </div>
        <div className="ocard">
          <h2>Results against chances</h2>
          <p className="dek">Points won in each match against the expected points of the chances created and conceded (xPTS).</p>
          <DiffBars color={ROSSO} bars={m.games.map(g => ({ label: (g.opp ?? '').slice(0, 3).toUpperCase(), value: Math.round((g.pts - g.xpts) * 10) / 10, tip: `${g.home ? 'vs' : 'at'} ${g.opp}: ${g.gf}–${g.ga} · xG ${g.xg}–${g.xga} · ${g.pts} pts from ${g.xpts} expected` }))} />
        </div>
      </section>
      <section className="ocard" data-wide>
        <h2>The title race</h2>
        <p className="dek">Points after every matchday; Milan in red, the current top four in colour.</p>
        <Spaghetti height={250} zero={false} fmt={v => String(Math.round(v))} steps={Array.from({ length: n }, (_, i) => `MD${i + 1}`)} series={sa.teams.map(t => ({ id: t.id, label: t.name, values: cum(t), color: t.name === MILAN ? ROSSO : tops.includes(t.name) ? ['var(--o-s1)', 'var(--o-s3)', 'var(--o-s4)', 'var(--o-ink2)'][tops.indexOf(t.name)] : undefined }))} />
        <Src>Source: Understat</Src>
      </section>
    </>
  );
}

const STRIPS: StripMetric[] = [
  { key: 'xg', label: 'Chances created', note: 'xG per match', fmt: v => v.toFixed(2) },
  { key: 'xga', label: 'Chances conceded', note: 'xG against per match', fmt: v => v.toFixed(2), low: true },
  { key: 'finishing', label: 'Finishing', note: 'goals minus xG per match', fmt: v => `${v > 0 ? '+' : ''}${v.toFixed(2)}` },
  { key: 'keeping', label: 'Goalkeeping and defending', note: 'xG against minus goals against', fmt: v => `${v > 0 ? '+' : ''}${v.toFixed(2)}` },
  { key: 'ppda', label: 'Pressing', note: 'opponent passes per defensive action (lower = higher press)', fmt: v => v.toFixed(1), low: true },
  { key: 'deep', label: 'Getting into the box', note: 'passes into the area per match', fmt: v => v.toFixed(1) },
  { key: 'deepAllowed', label: 'Keeping them out', note: 'opponent passes into the area', fmt: v => v.toFixed(1), low: true },
  { key: 'xpts', label: 'Expected points', fmt: v => v.toFixed(1) },
  { key: 'luck', label: 'Points above expected', fmt: v => `${v > 0 ? '+' : ''}${v.toFixed(1)}` },
];

export function MilanPower({ s }: { s: FootballSeason }) {
  const sa = s.serieA;
  const V = useMemo(() => Object.fromEntries((sa?.teams ?? []).map(t => [t.name, teamTotals(t)])) as Record<string, Record<string, number>>, [sa]);
  if (!sa || !V[MILAN]) return <section className="ocard"><p className="dek">Serie A data not available.</p></section>;
  const rivals = ['Inter', 'Juventus', 'Napoli', 'Roma'].filter(r => V[r]);
  const rk = (k: string, low = false) => ranks(Object.fromEntries(Object.entries(V).map(([a, v]) => [a, v[k]])), low)[MILAN];
  const strong = STRIPS.map(m => ({ m, r: rk(m.key, m.low) })).sort((a, b) => a.r - b.r);
  const cols: GridCol[] = [{ key: 'pts', label: 'Points', fmt: v => String(v) }, { key: 'xpts', label: 'xPTS', fmt: v => v.toFixed(1) }, { key: 'xg', label: 'xG/90', fmt: v => v.toFixed(2) }, { key: 'xga', label: 'xGA/90', fmt: v => v.toFixed(2), low: true }, { key: 'finishing', label: 'Finishing', fmt: v => v.toFixed(2) }, { key: 'ppda', label: 'PPDA', fmt: v => v.toFixed(1), low: true }, { key: 'deep', label: 'Deep', fmt: v => v.toFixed(1) }, { key: 'deepAllowed', label: 'Deep allowed', fmt: v => v.toFixed(1), low: true }];
  return (
    <>
      <section className="ocard">
        <h2>Milan against Serie A</h2>
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', margin: '6px 0 12px' }}>
          <div className="kpi"><b>{V[MILAN].pts}</b><span>Points</span></div>
          <div className="kpi"><b>{V[MILAN].xpts.toFixed(1)}</b><span>Expected points</span></div>
          <div className="kpi"><b>{ordinal(rk('pts'))}</b><span>On points</span></div>
          <div className="kpi"><b>{ordinal(rk('xpts'))}</b><span>On chances</span></div>
          <div className="kpi"><b>{V[MILAN].gf}–{V[MILAN].ga}</b><span>Goals</span></div>
        </div>
        <p className="dek"><b>Best at:</b> {strong.slice(0, 3).map(x => `${x.m.label} (${ordinal(x.r)})`).join(', ')}. <b>Weakest at:</b> {strong.slice(-3).reverse().map(x => `${x.m.label} (${ordinal(x.r)})`).join(', ')}.</p>
        <div className="olegend"><span><i style={{ background: ROSSO }} />Milan</span>{rivals.map((r, i) => <span key={r}><i style={{ background: ['var(--o-s1)', 'var(--o-ink)', 'var(--o-s4)', 'var(--o-s2)'][i] }} />{r}</span>)}<span><i style={{ background: 'var(--o-other)' }} />Rest of Serie A</span></div>
        <RankStrips metrics={STRIPS} values={V} me={MILAN} color={ROSSO} labelOf={n => n} compare={rivals.map((r, i) => ({ id: r, color: ['var(--o-s1)', 'var(--o-ink)', 'var(--o-s4)', 'var(--o-s2)'][i] }))} />
        <Src>Source: Understat (Serie A only)</Src>
      </section>
      <section className="s-two">
        <div className="ocard">
          <h2>Attack against defence</h2>
          <p className="dek">Expected goals created and conceded per match, every Serie A team.</p>
          <QuadrantScatter height={360} invertY xLabel="xG for per match" yLabel="xG against (less ↑)" corners={['Dominant', 'Solid', 'Open', 'Struggling']}
            points={Object.entries(V).map(([n, v]) => ({ id: n, label: n.replace('AC ', ''), x: v.xg, y: v.xga, color: n === MILAN ? ROSSO : rivals.includes(n) ? 'var(--o-ink2)' : undefined, tip: <><div className="k">{n}</div>xG {v.xg.toFixed(2)} for, {v.xga.toFixed(2)} against per match · {v.pts} pts ({v.xpts.toFixed(1)} expected)</> }))} />
        </div>
        <div className="ocard">
          <h2>Every team</h2>
          <PercentileGrid rows={Object.keys(V).map(n => ({ id: n, label: n, values: V[n], me: n === MILAN }))} cols={cols} initial="pts" />
        </div>
      </section>
    </>
  );
}
