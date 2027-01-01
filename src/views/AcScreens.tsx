// America's Cup screens beyond the home: every race of the preliminary regattas, who
// sails fastest, the teams and Naples 2027, the history since 1851 and the rules.
// Data: ac.json (regattas, races) and ac-history.json (Wikipedia).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { GOLD, Mark, Rank, Src, ink3, line, num, tally } from '../components/cards';
import { MultiLine } from '../components/charts';
import { Score } from '../components/common';
import { PercentileGrid, QuadrantScatter, type GridCol } from '../components/power';
import { Chips } from '../components/tabs';
import { getJSON } from '../core/fetcher';
import { dayShort } from '../core/time';
import type { AcData } from '../sources/ac';

export const AC_TABS = [['home', 'Home'], ['now', 'Regattas'], ['power', 'Power'], ['naples', 'Naples 2027'], ['history', 'History'], ['how', 'How it works']] as const;
export type AcTab = typeof AC_TABS[number][0];

export interface AcMatch { year: number; venue: string; defendingClub: string; defendingNation: string | null; defender: string; score: string | null; challenger: string; challengingClub: string; challengingNation: string | null; winner: 'defender' | 'challenger' | null }
export interface AcHistory { updated: string; matches: AcMatch[]; teams?: { team: string; nation: string | null; club: string; principal: string; helm: string }[] }
export function useAcHistory() {
  const [d, setD] = useState<AcHistory | null>(null);
  useEffect(() => { let on = true; getJSON<AcHistory>(`${import.meta.env.BASE_URL}data/ac-history.json`, 60 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, []);
  return d;
}

const TEAM: [RegExp, string][] = [[/Luna Rossa/, '#dc4a55'], [/New Zealand/, '#b4bdca'], [/Alinghi/, '#e08a35'], [/Roche-Posay|K-Challenge|France/, '#35a7c9'], [/GB\d?|Britannia|INEOS|Athena/, '#4f7fe0'], [/USA|American/, '#9478dc'], [/Austral/, '#4a9a4d']];
const youth = (t: string) => /Women|Youth|GB2|Pathway/i.test(t);
/** A team's colour; its second crew, women and youth, is the same and paler. */
export const ink = (t: string) => { const c = TEAM.find(([re]) => re.test(t))?.[1] ?? 'var(--o-other)'; return youth(t) ? `color-mix(in srgb, ${c} 45%, var(--o-card))` : c; };
export const shortTeam = (t: string) => t.replace('Emirates Team ', '').replace(/ Racing Team$/, '').replace(/ ?:? Women & Youth( Team)?/, ' W&Y').replace(/^Luna Rossa \d/, 'Luna Rossa').replace('Tudor Team ', '');

interface Crew { id: number | string; team: string; races: number; avg: number; wins: number; podium: number; sd: number; ptsPerRace: number }
/** Every crew over all the fleet races; a crew that changed name goes by the last one. */
export function crews(ac: AcData): Crew[] {
  const m = new Map<number | string, { team: string; pos: number[]; pts: number[] }>();
  for (const r of ac.races) {
    if (/final/i.test(r.name)) continue; // the deciding match between the first two
    for (const t of r.teams) { const k = t.teamId ?? t.team, x = m.get(k) ?? { team: t.team, pos: [], pts: [] }; x.team = t.team; if (t.position) x.pos.push(t.position); x.pts.push(Number(t.points) || 0); m.set(k, x); }
  }
  return [...m.entries()].map(([id, x]) => {
    const n = x.pos.length || 1, avg = x.pos.reduce((a, b) => a + b, 0) / n;
    return { id, team: x.team, races: x.pos.length, avg, wins: x.pos.filter(p => p === 1).length, podium: x.pos.filter(p => p <= 3).length / n, sd: Math.sqrt(x.pos.reduce((a, b) => a + (b - avg) ** 2, 0) / n), ptsPerRace: x.pts.reduce((a, b) => a + b, 0) / (x.pts.length || 1) };
  }).sort((a, b) => a.avg - b.avg);
}

/* ───────────────────────────── The regattas (in Now) ───────────────────────────── */

const useRegatta = (ac: AcData) => {
  const [reg, setReg] = useState(ac.regattas.at(-1)?.name ?? '');
  return { r: ac.regattas.find(x => x.name === reg), reg, chips: <Chips label="Regatta" items={ac.regattas.map(x => ({ k: x.name, label: x.name }))} value={reg} set={setReg} /> };
};

export function PointsRace({ ac, head }: { ac: AcData; head: ReactNode }) {
  const { r, chips } = useRegatta(ac);
  if (!r) return null;
  return (
    <section className="ocard" data-wide>
      {head}
      {chips}
      <p className="dek">Points added up after each fleet race, the first six.</p>
      <MultiLine unit="points" steps={r.standings[0]?.races.map(x => x.race) ?? []} series={r.standings.slice(0, 6).map(s => { let acc = 0; return { name: shortTeam(s.team), color: ink(s.team), values: s.races.map(x => (acc += Number(x.points) || 0)) }; })} />
    </section>
  );
}

const MEDAL: Record<number, { background: string; color: string }> = { 1: { background: GOLD, color: '#14110a' }, 2: { background: '#a8aeb8', color: '#14110a' }, 3: { background: '#b0764a', color: '#fff' } };
export function RacesTable({ ac }: { ac: AcData }) {
  const { r, reg, chips } = useRegatta(ac);
  const races = ac.races.filter(x => x.regatta === reg);
  return (
    <section className="ocard" data-full>
      <h2>Every race</h2>
      {chips}
      <p className="dek">Finishing place of every boat in every race. The winner of a fleet race scores 10 points, the second 9 and so on; the first two in the table sail the final, one boat against the other.</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="otable" style={{ fontSize: 12.5 }}>
          <thead><tr><th>Team</th><th className="n">Pts</th>{races.map(x => <th key={x.id} className="n" title={dayShort(Date.parse(x.start))}>{x.name}</th>)}</tr></thead>
          <tbody>{r?.standings.map(s => <tr key={s.teamId}><td style={{ whiteSpace: 'nowrap' }}><Mark c={ink(s.team)} />{s.team}</td><td className="n"><Score as="b">{s.total}</Score></td>
            {races.map(x => { const p = x.teams.find(y => (y.teamId != null ? y.teamId === s.teamId : y.team === s.team))?.position; const m = MEDAL[p ?? 0]; return <td key={x.id} className="n" style={{ ...m, fontWeight: m ? 700 : 400 }}><Score>{p ?? ''}</Score></td>; })}</tr>)}</tbody>
        </table>
      </div>
      <Src>Source: americascup.com</Src>
    </section>
  );
}

/* ───────────────────────────── Power ───────────────────────────── */

export function PowerScreen({ ac }: { ac: AcData }) {
  const stats = useMemo(() => crews(ac), [ac]);
  const cols: GridCol[] = [{ key: 'avg', label: 'Avg place', fmt: v => v.toFixed(1), low: true }, { key: 'ptsPerRace', label: 'Pts/race', fmt: v => v.toFixed(1) }, { key: 'wins', label: 'Race wins', fmt: v => String(v) }, { key: 'podium', label: 'Top three', fmt: v => `${Math.round(v * 100)}%` }, { key: 'sd', label: 'Consistency', fmt: v => `±${v.toFixed(1)}`, low: true, title: 'Spread of the finishing places: lower is more consistent' }];
  const senior = stats.filter(s => !youth(s.team));
  const most = [...senior].sort((a, b) => b.wins - a.wins)[0];
  return (
    <>
      <section className="ocard" data-full>
        <h2>Who sails fastest</h2>
        <p className="dek">Over the {ac.races.filter(r => !/final/i.test(r.name)).length} fleet races of the preliminary regattas the best average place belongs to <b>{senior[0]?.team}</b>, the most race wins to <b>{most?.team}</b> ({most?.wins}). These regattas are sailed in identical AC40 foiling boats: they measure the crews, not the AC75s that will race the Cup. Paler colours are the women's and youth crews.</p>
      </section>
      <section className="ocard" data-wide>
        <h2>Speed and regularity</h2>
        <QuadrantScatter invertY xLabel="Share of top-three finishes" yLabel="Average place (better ↑)" fmt={v => v.toFixed(1)} fmtX={v => `${Math.round(v * 100)}%`} corners={['Fast and steady', '', '', 'Off the pace']}
          points={stats.map(s => ({ id: String(s.id), label: shortTeam(s.team), x: s.podium, y: s.avg, color: ink(s.team), tip: <><div className="k">{s.team}</div>Average place {s.avg.toFixed(1)} over {s.races} races · {s.wins} wins · top three {Math.round(s.podium * 100)}%</> }))} />
      </section>
      <section className="ocard"><h2>Races won</h2><Rank first="200px" rows={[...stats].sort((a, b) => b.wins - a.wins).map(s => ({ k: String(s.id), label: shortTeam(s.team), v: s.wins, color: ink(s.team) }))} /></section>
      <section className="ocard"><h2>In the top three</h2><Rank first="200px" last="44px" rows={[...stats].sort((a, b) => b.podium - a.podium).map(s => ({ k: String(s.id), label: shortTeam(s.team), v: s.podium, text: `${Math.round(s.podium * 100)}%`, color: ink(s.team) }))} /></section>
      <section className="ocard" data-full>
        <h2>Every crew</h2>
        <PercentileGrid rows={stats.map(s => ({ id: String(s.id), label: s.team, values: { avg: s.avg, ptsPerRace: s.ptsPerRace, wins: s.wins, podium: s.podium, sd: s.sd } }))} cols={cols} initial="avg" />
        <Src>Computed from americascup.com results</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── Naples 2027 ───────────────────────────── */

const COUNTRY: Record<string, string> = { US: 'United States', USA: 'United States', NZ: 'New Zealand', NZL: 'New Zealand', CH: 'Switzerland', SUI: 'Switzerland', AUS: 'Australia', GBR: 'Great Britain', ITA: 'Italy', FRA: 'France', CAN: 'Canada' };
const country = (c: string | null) => COUNTRY[c ?? ''] ?? c ?? '–';

export function Fleet({ h, head }: { h: AcHistory; head: ReactNode }) {
  if (!h.teams?.length) return null;
  return (
    <section className="ocard" data-full>
      {head}
      <div style={{ overflowX: 'auto' }}><table className="otable">
        <thead><tr><th>Team</th><th>Country</th><th>Club</th><th>Team principal</th><th>Helm</th></tr></thead>
        <tbody>{h.teams.map((t, i) => <tr key={t.team}><td style={{ whiteSpace: 'nowrap' }}><Mark c={ink(t.team)} /><b>{t.team}</b> {i === 0 && <small style={ink3}>defender</small>}</td><td>{country(t.nation)}</td><td>{t.club}</td><td>{t.principal}</td><td>{t.helm || '–'}</td></tr>)}</tbody>
      </table></div>
      <Src>Source: Wikipedia, 2027 America's Cup</Src>
    </section>
  );
}

const P = ({ children }: { children: ReactNode }) => <p style={{ margin: '0 0 10px', lineHeight: 1.55, fontSize: 14 }}>{children}</p>;
export function NaplesScreen({ h }: { h: AcHistory }) {
  return (
    <>
      <section className="ocard" data-full><div className="tm-pair">
        <div>
          <h2>The 38th America's Cup</h2>
          <P><b>Naples, 10–18 July 2027:</b> the first America's Cup ever sailed in Italy, in the Gulf of Naples. The defender is <b>Emirates Team New Zealand</b> (Royal New Zealand Yacht Squadron), winner in 2017, 2021 and 2024.</P>
          <P>The challengers first race each other for the <b>Louis Vuitton Cup</b>; the winner meets the defender in the <b>Match</b>, first to seven wins.</P>
          <P><b>Luna Rossa</b> sails for the Circolo del Remo e della Vela Italia, a club of Naples: a Cup finalist in 2000 and 2021, it won both preliminary regattas of 2026.</P>
        </div>
        <div>
          <h2>The boats</h2>
          <P><b>AC75:</b> 75-foot monohulls that fly on hydrofoils, carried by two swinging foil arms, at over 50 knots (about 95 km/h). In 2027 batteries power every manoeuvre: the cyclors who pedalled in 2024 are gone, and the crew is smaller.</P>
          <P><b>AC40:</b> the smaller one-design version of the preliminary regattas and of the women's and youth events: every team races the same boat.</P>
        </div>
      </div></section>
      <Fleet h={h} head={<h2>The teams</h2>} />
      <section className="ocard" data-full>
        <h2>From here to the Match</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0 24px' }}>{([['May 2026', 'Cagliari, Sardinia', 'First preliminary regatta, AC40'], ['September 2026', 'Naples', 'Second preliminary regatta, AC40'], ['2027', 'Naples', 'Last preliminary regatta and Louis Vuitton Cup, AC75; dates to be published'], ['10–18 July 2027', 'Naples', "The America's Cup Match, AC75"]] as const).map(([d, w, t]) => <div key={d} style={{ ...line, alignItems: 'start' }}><span><small style={ink3}>{d}</small><br /><b>{w}</b><br /><small style={ink3}>{t}</small></span></div>)}</div>
        <Src>Sources: Wikipedia, americascup.com</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── History ───────────────────────────── */

const side = (m: AcMatch, won: boolean) => ((m.winner === 'defender') === won ? { boat: m.defender, club: m.defendingClub, nation: m.defendingNation } : { boat: m.challenger, club: m.challengingClub, nation: m.challengingNation });
/** "3–4" with the challenger winning reads 4–3 for the winner */
const forWinner = (m: AcMatch) => (m.winner === 'challenger' && m.score ? m.score.split('–').reverse().join('–') : m.score);

export function CupsByNation({ h, head }: { h: AcHistory; head: ReactNode }) {
  return <section className="ocard">{head}<Rank first="130px" rows={tally(h.matches.filter(m => m.winner).map(m => country(side(m, true).nation))).map(([k, v]) => ({ k, label: k, v }))} /><Src>1851 included · Wikipedia</Src></section>;
}

const ITALY: [number, string, string][] = [
  [1983, 'Azzurra', 'Semifinal of the first Louis Vuitton Cup, Newport'],
  [1992, 'Il Moro di Venezia', 'Won the Louis Vuitton Cup; lost the Match 1–4 to America³'],
  [2000, 'Luna Rossa', 'Won the Louis Vuitton Cup; lost the Match 0–5 to Team New Zealand'],
  [2007, 'Luna Rossa', 'Challengers\u2019 final, lost 0–5 to Team New Zealand'],
  [2013, 'Luna Rossa', 'Challengers\u2019 final, lost 1–7 to Team New Zealand'],
  [2021, 'Luna Rossa', 'Won the Prada Cup; lost the Match 3–7 to Team New Zealand'],
  [2024, 'Luna Rossa', 'Challengers\u2019 final, lost 4–7 to INEOS Britannia'],
];
export function ItaliansAtTheCup({ head }: { head: ReactNode }) {
  return <section className="ocard">{head}{ITALY.map(([y, b, t]) => <div key={y} style={{ ...line, gridTemplateColumns: '38px 1fr', alignItems: 'start' }}><b style={{ ...num, color: /^Won/.test(t) ? 'var(--o-gold)' : 'var(--o-ink3)' }}>{y}</b><span><b>{b}</b><br /><small style={ink3}>{t}</small></span></div>)}</section>;
}

// The challengers' selection since it has a trophy of its own; 2021 was named after Prada
const CHALLENGERS: [number, string, string, string][] = [
  [2024, 'INEOS Britannia', 'Luna Rossa', '7–4'], [2021, 'Luna Rossa', 'INEOS Team UK', '7–1'], [2017, 'Emirates Team New Zealand', 'Artemis Racing', '5–2'], [2013, 'Emirates Team New Zealand', 'Luna Rossa', '7–1'], [2007, 'Emirates Team New Zealand', 'Luna Rossa', '5–0'], [2003, 'Alinghi', 'BMW Oracle', '5–1'],
  [2000, 'Prada Challenge, Luna Rossa', 'AmericaOne', '5–4'], [1995, 'Team New Zealand', 'oneAustralia', '5–1'], [1992, 'Il Moro di Venezia', 'New Zealand Challenge', '5–3'], [1987, 'Stars & Stripes', 'New Zealand Challenge', '4–1'], [1983, 'Australia II', "Victory '83", '4–1'],
];

export function LastMatches({ h, n, head }: { h: AcHistory; n?: number; head: ReactNode }) {
  const rows = [...h.matches].reverse().filter(m => m.winner || !n).slice(0, n);
  return (
    <section className="ocard" data-full>
      {head}
      <div style={{ overflowX: 'auto' }}><table className="otable" style={{ fontSize: 12.5 }}><thead><tr><th>Year</th><th>Venue</th><th>Winner</th><th>Club</th><th className="n">Score</th><th>Loser</th></tr></thead>
        <tbody>{rows.map(m => { if (!m.winner) return <tr key={m.year}><td>{m.year}</td><td>{m.venue}</td><td colSpan={4} style={ink3}>{m.defender} (defender) against the winner of the Louis Vuitton Cup</td></tr>;
          const w = side(m, true), l = side(m, false); return <tr key={m.year}><td>{m.year}</td><td>{m.venue}</td><td><b>{w.boat}</b>{m.winner === 'challenger' ? <small style={{ color: 'var(--o-gold)' }}> challenger</small> : null}</td><td style={ink3}>{w.club}, {country(w.nation)}</td><td className="n">{forWinner(m)}</td><td>{l.boat}</td></tr>; })}</tbody></table></div>
      <Src>Winner's score first; "challenger" where the Cup changed hands · Wikipedia</Src>
    </section>
  );
}

export function HistoryScreen({ h }: { h: AcHistory }) {
  const done = h.matches.filter(m => m.winner), took = done.filter(m => m.winner === 'challenger').length;
  return (
    <>
      <section className="ocard" data-full>
        <h2>Since 1851</h2>
        <p className="dek">The oldest trophy in international sport. After the first race around the Isle of Wight, {done.length - 1} matches: the challenger has taken the Cup away {took - 1} times. The New York Yacht Club held it for 132 years, until Australia II in 1983.</p>
      </section>
      <CupsByNation h={h} head={<h2>Cups won, by country</h2>} />
      <section className="ocard"><h2>Cups won, by club</h2><Rank first="230px" rows={tally(done.map(m => side(m, true).club)).map(([k, v]) => ({ k, label: k, v }))} /></section>
      <ItaliansAtTheCup head={<h2>Italy at the Cup</h2>} />
      <section className="ocard">
        <h2>Louis Vuitton Cup finals</h2>
        <table className="otable" style={{ fontSize: 12.5 }}><tbody>{CHALLENGERS.map(([y, w, l, sc]) => <tr key={y}><td>{y}</td><td><b>{w}</b><br /><small style={ink3}>beat {l}</small></td><td className="n">{sc}</td></tr>)}</tbody></table>
        <Src>The challengers' final; the Prada Cup in 2021 · Wikipedia</Src>
      </section>
      <LastMatches h={h} head={<h2>Every match</h2>} />
    </>
  );
}

export function HowScreen() {
  return (
    <section className="ocard" data-full><div className="tm-pair">
      <div>
        <h2>The rules of the Cup</h2>
        <P>The Cup is a <b>challenge</b>: the holder (the defending yacht club) sets the venue and, with the first challenger to sign up (the Challenger of Record), writes the rules of the next edition in the <b>Protocol</b>, including the class of boat.</P>
        <P><b>The Match</b> is one boat against another, first to seven race wins (2024). Starts are a duel: the boats enter the box two minutes before the gun and fight for the favoured side.</P>
      </div>
      <div>
        <h2>The road to the Match</h2>
        <P><b>Preliminary regattas</b> (2026): fleet racing in AC40s, points for every race and a final between the first two; a warm-up that gives prestige and data, not places in the Cup.</P>
        <P><b>Louis Vuitton Cup</b>: the challengers race in AC75s, round robins then knock-out, to choose the one that meets the defender.</P>
        <P>The <b>women's</b> and <b>youth</b> America's Cups run alongside, in AC40s.</P>
      </div>
    </div></section>
  );
}
