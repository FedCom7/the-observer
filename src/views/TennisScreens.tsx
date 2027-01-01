// Tennis screens beyond the home: every Slam of the season round by round, strength by
// surface (Elo), the players, the four Slams and their history, the rules.
// Data: tennis.json (calendar, rankings, champions) and tennis-season.json (draws, Elo).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { GOLD, Rank, Src, cut, flow, ink3, num, tally } from '../components/cards';
import { MultiLine } from '../components/charts';
import { Score } from '../components/common';
import { evenGrid } from '../components/evenGrid';
import { PercentileGrid, QuadrantScatter, RankStrips, ordinal, type GridCol, type StripMetric } from '../components/power';
import { Chips, usePick } from '../components/tabs';
import { getJSON } from '../core/fetcher';
import { dayShort, fmt, hhmm } from '../core/time';
import { ROUNDS, type DrawMatch, type DrawPlayer, type TennisData } from '../sources/tennis';

export const TENNIS_TABS = [['home', 'Home'], ['now', 'Scores & ranking'], ['power', 'Power'], ['players', 'Players'], ['slams', 'The Slams'], ['history', 'History'], ['how', 'How it works']] as const;
export type TennisTab = typeof TENNIS_TABS[number][0];

interface EloRow { rank: number; name: string; age: number | null; elo: number; hardRank: number; hard: number; clayRank: number; clay: number; grassRank: number; grass: number; peak: number; peakMonth: string | null; atp: number | null }
export interface DrawOf { slam: string; year: number; surface: string; start: string; matches: DrawMatch[] }
export interface TennisSeason { updated: string; draws: Record<string, DrawOf>; elo: { updated: string | null; rows: EloRow[] } | null }
export function useTennisSeason() {
  const [d, setD] = useState<TennisSeason | null>(null);
  useEffect(() => { let on = true; getJSON<TennisSeason>(`${import.meta.env.BASE_URL}data/tennis-season.json`, 30 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, []);
  return d;
}

// The champions' list calls Roland Garros "French Open"
export const SLAM_ORDER = ['Australian Open', 'French Open', 'Wimbledon', 'US Open'];
export const listed = (slam: string) => (slam === 'Roland Garros' ? 'French Open' : slam);
export const slamColor = (n: string) => ({ 'Australian Open': '#22a3dd', 'French Open': '#dd6433', Wimbledon: '#4a9a4d', 'US Open': '#4f78d6' })[listed(n)] ?? 'var(--o-s1)';
export const NATION_NAME: Record<string, string> = { USA: 'United States', AUS: 'Australia', GBR: 'Great Britain', FRA: 'France', ESP: 'Spain', SWE: 'Sweden', SRB: 'Serbia', SUI: 'Switzerland', TCH: 'Czechoslovakia', CZE: 'Czechia', GER: 'Germany', FRG: 'Germany', ITA: 'Italy', NZL: 'New Zealand', ARG: 'Argentina', RUS: 'Russia', EGY: 'Egypt', BRA: 'Brazil', AUT: 'Austria', CRO: 'Croatia', HUN: 'Hungary', MEX: 'Mexico', ROU: 'Romania', ROM: 'Romania', RSA: 'South Africa', ECU: 'Ecuador', NED: 'Netherlands' };
/** Titles counted for the records: the French ones before 1925 were for club members only. */
export const counted = (cs: TennisData['champions']) => cs.filter(c => !(c.slam === 'French Open' && c.year < 1925));

// The three sources spell some names differently: "Alex de Minaur", "Auger-Aliassime", "Čilić"
const plainName = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
export const sameName = (a: string, b: string) => plainName(a) === plainName(b);
export const surname = (n: string) => { const w = n.split(' '); const i = w.findIndex((x, k) => k > 0 && /^(de|del|van|von|di|da)$/i.test(x)); return i > 0 ? w.slice(i).join(' ') : w.length > 2 ? w.slice(1).join(' ') : w.at(-1)!; };

const SURF: Record<string, string> = { Hard: 'var(--o-s1)', Clay: '#dd6433', Grass: '#4a9a4d' };
const reached = (matches: DrawMatch[], name: string) => {
  let best = -1, won = false;
  for (const m of matches) { const p = m.players.find(x => sameName(x.name, name)); if (p) { best = Math.max(best, m.r); if (m.r === 6 && p.winner) won = true; } }
  return best < 0 ? null : won ? 'W' : ['R1', 'R2', 'R3', 'R4', 'QF', 'SF', 'F'][best];
};

/** Games per set, with the tie-break points of the set's loser as a superscript (7–6⁵). */
const Sets = ({ p }: { p: DrawPlayer }) => <>{p.sets.map((s, i) => <span key={i} style={{ marginLeft: 6, display: 'inline-block', minWidth: 9 }}>{s.g}{s.tb != null && !s.won ? <sup style={{ fontSize: '0.7em' }}>{s.tb}</sup> : null}</span>)}</>;

export function MatchBox({ m, color, big }: { m: DrawMatch; color: string; big?: boolean }) {
  return (
    <div style={{ border: '1px solid var(--o-line)', borderLeft: `3px solid ${color}`, borderRadius: 6, padding: big ? '9px 12px' : '4px 8px', fontSize: big ? 15 : 12, lineHeight: big ? 1.7 : undefined, background: m.state === 'in' ? 'color-mix(in srgb, #ff453a 8%, var(--o-card))' : undefined }}>
      {m.players.map((p, i) => <div key={p.id + i} style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontWeight: p.winner ? 700 : 400, color: p.winner || m.state !== 'post' ? 'var(--o-ink)' : 'var(--o-ink3)' }}>
        <span style={cut}>{p.seed ? <small style={ink3}>[{p.seed}] </small> : null}<Score>{big ? p.name : p.short ?? p.name}</Score></span><Score><span style={{ ...num, whiteSpace: 'nowrap' }}><Sets p={p} /></span></Score>
      </div>)}
      {m.state === 'in' && <div style={{ color: '#ff6a60', fontSize: 10.5 }}>● {m.detail}</div>}
      {m.state === 'pre' && m.date && <div style={{ ...ink3, fontSize: 10.5 }}>{dayShort(Date.parse(m.date))} {hhmm(Date.parse(m.date))}{m.court ? ` · ${m.court}` : ''}</div>}
    </div>
  );
}

/* ───────────────────────────── The draws (in Now) ───────────────────────────── */

export function DrawScreen({ draws, live }: { draws: DrawOf[]; live: boolean }) {
  const id = (x: DrawOf) => `${x.slam} ${x.year}`;
  const [pick, setPick] = usePick('slam');
  const d = draws.find(x => id(x) === pick) ?? draws.at(-1);
  const [round, setRound] = useState<number | null>(null);
  // The bracket from the round of 16 on, ordered so that each pair feeds the next match
  const bracket = useMemo(() => {
    const cols = [3, 4, 5, 6].map(r => (d?.matches ?? []).filter(m => m.r === r));
    for (let k = cols.length - 2; k >= 0; k--) {
      const order = cols[k + 1].flatMap(m => m.players.map(p => cols[k].find(x => x.players.some(q => q.id === p.id && q.winner)))).filter(Boolean) as DrawMatch[];
      if (order.length === cols[k].length) cols[k] = order;
    }
    return cols;
  }, [d]);
  if (!d) return null;
  const color = slamColor(d.slam);
  const champ = d.matches.find(m => m.r === 6)?.players.find(p => p.winner);
  const path = champ ? d.matches.filter(m => m.players.some(p => p.id === champ.id)).sort((a, b) => a.r - b.r) : [];
  const upsets = d.matches.filter(m => m.state === 'post').flatMap(m => { const w = m.players.find(p => p.winner), l = m.players.find(p => !p.winner); return w && l?.seed && l.seed <= 16 && (w.seed ?? 99) > l.seed ? [{ m, w, l }] : []; }).sort((a, b) => a.l.seed! - b.l.seed!);
  const rounds = ROUNDS.map((_, i) => i).filter(i => d.matches.some(m => m.r === i));
  const shown = round != null && rounds.includes(round) ? round : Math.min(2, rounds.at(-1) ?? 0);
  const upsetsCard = upsets.length > 0 && <div>
    <h2>The upsets</h2>
    <p className="dek">The highest seeds beaten by a lower ranked player.</p>
    <table className="otable" style={{ fontSize: 12.5 }}><tbody>{upsets.slice(0, 7).map(({ m, w, l }) => <tr key={m.id}><td className="n">[{l.seed}]</td><td>{l.name}</td><td style={ink3}>{ROUNDS[m.r]}</td><td>by <b>{w.name}</b> {w.seed ? <small style={ink3}>[{w.seed}]</small> : null}</td></tr>)}</tbody></table>
  </div>;
  return (
    <>
      <section className="ocard" data-full>
        <h2>{d.slam} {d.year}: men's singles{live && d === draws.at(-1) ? ' · live' : ''}</h2>
        <Chips label="Slam" items={draws.map(x => ({ k: id(x), label: id(x) }))} value={id(d)} set={k => { setPick(k); setRound(null); }} />
        <p className="dek">{d.surface} courts. From the last sixteen to the final; seeds in brackets, winners in bold.</p>
        {bracket[0].length > 0 && <div style={{ overflowX: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(170px, 1fr))', gap: 12, minWidth: 720 }}>
            {bracket.map((col, k) => <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="lab">{['Last 16', 'Quarterfinals', 'Semifinals', 'Final'][k]}</div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-around', gap: 6 }}>{col.map(m => <MatchBox key={m.id} m={m} color={color} big={k === 3} />)}</div>
            </div>)}
          </div>
        </div>}
        <Src>Source: ESPN</Src>
      </section>
      {path.length > 0 && <section className="ocard" data-full><div className="tm-pair">
        <div>
          <h2><Score>How {champ!.name} won it</Score></h2>
          <p className="dek">Seven matches, round by round.</p>
          <table className="otable" style={{ fontSize: 12.5 }}><tbody>{path.map(m => { const opp = m.players.find(p => p.id !== champ!.id)!, me = m.players.find(p => p.id === champ!.id)!; return <tr key={m.id}><td style={ink3}>{ROUNDS[m.r]}</td><td>{opp.name} {opp.seed ? <small style={ink3}>[{opp.seed}]</small> : null}</td><td className="n" style={{ whiteSpace: 'nowrap' }}><Score>{me.sets.map((s, i) => `${s.g}–${opp.sets[i]?.g ?? ''}`).join('  ')}</Score></td></tr>; })}</tbody></table>
        </div>
        {upsetsCard}
      </div></section>}
      <section className="ocard" data-full>
        <h2>Every match, {d.slam} {d.year}</h2>
        <Chips label="Round" items={rounds.map(i => ({ k: i, label: ROUNDS[i] }))} value={shown} set={setRound} />
        <div style={evenGrid(d.matches.filter(m => m.r === shown).length, [5, 4, 3], 230)}>{d.matches.filter(m => m.r === shown).map(m => <MatchBox key={m.id} m={m} color={color} />)}</div>
      </section>
    </>
  );
}

const RUN: Record<string, { bg: string; ink: string }> = { W: { bg: GOLD, ink: '#14110a' }, F: { bg: 'color-mix(in srgb, var(--o-s1) 75%, transparent)', ink: 'var(--o-on)' }, SF: { bg: 'color-mix(in srgb, var(--o-s1) 50%, transparent)', ink: 'var(--o-ink)' }, QF: { bg: 'color-mix(in srgb, var(--o-s1) 28%, transparent)', ink: 'var(--o-ink)' } };
/** How far the best-ranked players went in each Slam of the last season. */
export function SlamRuns({ draws, t, head }: { draws: DrawOf[]; t: TennisData; head: ReactNode }) {
  const year = draws.at(-1)!.year, of = draws.filter(d => d.year === year);
  return (
    <section className="ocard" data-wide>
      {head}
      <table className="otable" style={{ fontSize: 12.5 }}>
        <thead><tr><th>Player</th>{of.map(d => <th key={d.slam} style={{ textAlign: 'center' }} title={d.slam}>{({ 'Australian Open': 'AO', 'Roland Garros': 'RG', Wimbledon: 'WIM', 'US Open': 'USO' } as Record<string, string>)[d.slam] ?? d.slam}</th>)}</tr></thead>
        <tbody>{(t.rankings?.ranks ?? []).slice(0, 20).map((r, i) => <tr key={r.id} data-more={i >= 10 || undefined}><td style={{ whiteSpace: 'nowrap' }}><span style={{ ...ink3, display: 'inline-block', width: 20 }}>{r.rank}</span>{r.name}</td>{of.map(d => { const k = reached(d.matches, r.name); const c = RUN[k ?? '']; return <td key={d.slam} style={{ textAlign: 'center' }}><Score><span style={{ display: 'inline-block', minWidth: 30, padding: '1px 4px', borderRadius: 4, background: c?.bg, color: c?.ink ?? 'var(--o-ink3)', fontWeight: c ? 700 : 400 }}>{k ?? '–'}</span></Score></td>; })}</tr>)}</tbody>
      </table>
      <Src>AO Australian Open · RG Roland Garros · WIM Wimbledon · USO US Open · W won it · F final · SF semifinal · QF quarterfinal · R round · – did not play</Src>
    </section>
  );
}

/* ───────────────────────────── The records ───────────────────────────── */

export function TitlesChart({ d, shown }: { d: TennisData; shown: number }) {
  const by = new Map<string, Record<string, number>>();
  for (const c of counted(d.champions)) { const r = by.get(c.name) ?? {}; r[c.slam] = (r[c.slam] ?? 0) + 1; by.set(c.name, r); }
  const rows = [...by.entries()].map(([name, r]) => ({ name, r, total: Object.values(r).reduce((a, b) => a + b, 0) })).sort((a, b) => b.total - a.total).slice(0, shown + 12);
  const max = rows[0]?.total ?? 1;
  return (
    <>
      <div className="olegend">{SLAM_ORDER.map(s => <span key={s}><i style={{ background: slamColor(s), height: 8 }} />{s}</span>)}</div>
      {rows.map((x, i) => (
        <div key={x.name} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 130px) 1fr 28px', gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }}>
          <span style={cut}>{x.name}</span>
          <div style={{ display: 'flex', gap: 1, height: 10, width: `${(x.total / max) * 100}%` }} title={SLAM_ORDER.map(s => `${s} ${x.r[s] ?? 0}`).join(' · ')}>
            {SLAM_ORDER.map(s => x.r[s] ? <div key={s} style={{ flex: x.r[s], background: slamColor(s), borderRadius: 2 }} /> : null)}
          </div>
          <b style={num}>{x.total}</b>
        </div>
      ))}
    </>
  );
}

const RACE_FROM = 1995;
const INKS = ['var(--o-s1)', 'var(--o-s2)', 'var(--o-s3)', 'var(--o-s4)', 'var(--oc-tech)', 'var(--oc-cul)', 'var(--o-ink2)'];
/** Career titles year after year, for the great players of the last thirty years. */
export function RecordRace({ t, head }: { t: TennisData; head: ReactNode }) {
  const end = Math.max(...t.champions.map(c => c.year)), years = Array.from({ length: end - RACE_FROM + 1 }, (_, i) => RACE_FROM + i);
  const recent = new Set(t.champions.filter(c => c.year >= RACE_FROM).map(c => c.name));
  const top = tally(t.champions.map(c => c.name)).filter(([n, v]) => recent.has(n) && v >= 4).slice(0, 7);
  return (
    <section className="ocard" data-wide>
      {head}
      <p className="dek">Grand Slam titles in a career, year after year.</p>
      <MultiLine unit="titles" steps={years.map(String)} series={top.map(([n], i) => {
        const won = t.champions.filter(c => c.name === n).map(c => c.year), a = Math.min(...won), b = Math.max(...won);
        // Each line starts with the first title; a career over stays flat
        return { name: surname(n), color: INKS[i], values: years.map(y => (y < a - 1 ? null : won.filter(w => w <= y).length)), dash: b < end - 4 };
      })} />
    </section>
  );
}

/* ───────────────────────────── Power ───────────────────────────── */

const COLS: GridCol[] = [
  { key: 'elo', label: 'Elo', group: 'Overall', fmt: v => v.toFixed(0) },
  { key: 'hard', label: 'Hard', group: 'By surface', fmt: v => v.toFixed(0) },
  { key: 'clay', label: 'Clay', group: 'By surface', fmt: v => v.toFixed(0) },
  { key: 'grass', label: 'Grass', group: 'By surface', fmt: v => v.toFixed(0) },
  { key: 'peak', label: 'Peak', group: 'Career', fmt: v => v.toFixed(0) },
  { key: 'atp', label: 'ATP rank', group: 'Official', fmt: v => String(v), low: true },
  { key: 'age', label: 'Age', group: 'Official', fmt: v => v.toFixed(1), neutral: true },
];

export function PowerScreen({ s }: { s: TennisSeason }) {
  const rows = s.elo?.rows ?? [];
  const top = rows.slice(0, 40);
  if (!rows.length) return <section className="ocard"><p className="dek">Elo ratings not available.</p></section>;
  const best = (k: 'hard' | 'clay' | 'grass') => [...top].sort((a, b) => b[k] - a[k])[0];
  // Specialists: surface Elo far above the player's own average
  const spec = top.map(r => { const avg = (r.hard + r.clay + r.grass) / 3; return { r, d: { hard: r.hard - avg, clay: r.clay - avg, grass: r.grass - avg } }; });
  // Grass ratings are lower for everybody: a specialist stands out from what is usual on that surface
  for (const k of ['hard', 'clay', 'grass'] as const) { const usual = spec.reduce((a, x) => a + x.d[k], 0) / spec.length; spec.forEach(x => { x.d[k] -= usual; }); }
  const most = (k: 'hard' | 'clay' | 'grass') => [...spec].sort((a, b) => b.d[k] - a.d[k]).slice(0, 4).map(x => x.r.name);
  return (
    <>
      <section className="ocard" data-full>
        <h2>Who is strongest, and where</h2>
        <p className="dek">Elo ratings weigh every win by the strength of the opponent, unlike the ATP ranking, which adds up points from tournaments. The best on hard courts: <b>{best('hard').name}</b>; on clay: <b>{best('clay').name}</b>; on grass: <b>{best('grass').name}</b>. Most specialised on clay: {most('clay').join(', ')}; on grass: {most('grass').join(', ')}.</p>
        <p className="dek" style={{ fontSize: 12.5 }}>A 100-point Elo gap means about a 64% chance of winning a match; 200 points, about 76%.</p>
      </section>
      <section className="ocard" data-wide>
          <h2>Clay against grass</h2>
          <p className="dek">Elo on clay against Elo on grass, the top 40. Dots far from the diagonal are specialists; the colour is the best surface.</p>
          <QuadrantScatter xLabel="Clay Elo" yLabel="Grass Elo" fmt={v => v.toFixed(0)} corners={['Everywhere', 'Grass', 'Clay', '']}
            points={top.map(r => { const bestS = r.hard >= r.clay && r.hard >= r.grass ? 'Hard' : r.clay >= r.grass ? 'Clay' : 'Grass'; return { id: r.name, label: r.rank <= 12 ? surname(r.name) : '', x: r.clay, y: r.grass, color: SURF[bestS], tip: <><div className="k">{r.name} · Elo #{r.rank}</div>Hard {r.hard.toFixed(0)} · Clay {r.clay.toFixed(0)} · Grass {r.grass.toFixed(0)} · ATP {r.atp ?? '–'}</> }; })} />
      </section>
      <section className="ocard">
        <h2>The specialists</h2>
        <p className="dek">Elo points a player gains on a surface compared with what is usual among the top 40.</p>
        {(['clay', 'grass', 'hard'] as const).map(k => <div key={k} style={{ marginBottom: 10 }}><div className="lab">{k === 'hard' ? 'Hard courts' : k === 'clay' ? 'Clay' : 'Grass'}</div><Rank first="150px" last="44px" shown={5} color={SURF[k === 'hard' ? 'Hard' : k === 'clay' ? 'Clay' : 'Grass']} rows={[...spec].sort((a, b) => b.d[k] - a.d[k]).slice(0, 8).map(x => ({ k: x.r.name, label: x.r.name, v: x.d[k], text: `+${x.d[k].toFixed(0)}` }))} /></div>)}
      </section>
      <section className="ocard" data-wide>
          <h2>Ranking against strength</h2>
          <p className="dek">ATP ranking against Elo rank. Top left, players ranked higher than their results deserve (often thanks to easy draws or points still to defend); bottom right, the opposite.</p>
          <QuadrantScatter invertY xLabel="Elo rank (better →)" yLabel="ATP rank (better ↑)" fmt={v => String(Math.round(Math.abs(v)))} corners={['', 'Ranked too high', 'Ranked too low', '']}
            points={top.filter(r => r.atp && r.atp <= 60).map(r => ({ id: r.name, label: Math.abs((r.atp ?? 0) - r.rank) >= 8 || r.rank <= 6 ? surname(r.name) : '', x: -r.rank, y: r.atp!, tip: <><div className="k">{r.name}</div>Elo #{r.rank} · ATP #{r.atp}</> }))} />
      </section>
      <section className="ocard" data-full>
        <h2>The top 40 on every surface</h2>
        <PercentileGrid head="Player" rows={top.map(r => ({ id: r.name, label: <>{r.rank}. {r.name}</>, values: { elo: r.elo, hard: r.hard, clay: r.clay, grass: r.grass, peak: r.peak, atp: r.atp, age: r.age } }))} cols={COLS} initial="elo" />
        <Src>Source: Tennis Abstract Elo ratings, updated {s.elo?.updated}</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── Players ───────────────────────────── */

const STRIPS: StripMetric[] = [{ key: 'elo', label: 'Overall Elo', fmt: v => v.toFixed(0) }, { key: 'hard', label: 'Hard courts', fmt: v => v.toFixed(0) }, { key: 'clay', label: 'Clay', fmt: v => v.toFixed(0) }, { key: 'grass', label: 'Grass', fmt: v => v.toFixed(0) }];

export function PlayersScreen({ s, t }: { s: TennisSeason; t: TennisData }) {
  const rows = s.elo?.rows.slice(0, 50) ?? [];
  const [pick, setPick] = usePick('player');
  const p = rows.find(r => r.name === pick) ?? rows[0];
  const V = useMemo(() => Object.fromEntries(rows.map(r => [r.name, { elo: r.elo, hard: r.hard, clay: r.clay, grass: r.grass }])), [rows]);
  if (!p) return null;
  const titles = t.champions.filter(c => sameName(c.name, p.name));
  const draws = Object.values(s.draws).sort((a, b) => a.start.localeCompare(b.start)).slice(-4);
  const best = Math.max(p.hard, p.clay, p.grass);
  const atp = t.rankings?.ranks.find(r => sameName(r.name, p.name));
  return (
    <>
      <section className="ocard" data-full>
        <h2>Pick a player</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{rows.map(r => <button key={r.name} className="btn" aria-pressed={r.name === p.name} onClick={() => setPick(r.name)} style={{ textTransform: 'none', letterSpacing: 0, fontSize: 11.5, padding: '3px 7px', color: 'var(--o-ink)', background: r.name === p.name ? 'var(--o-accent-soft)' : 'transparent', borderColor: r.name === p.name ? 'var(--o-accent)' : 'var(--o-line)' }}>{r.rank}. {r.name}</button>)}</div>
      </section>
      <section className="ocard" data-full>
        <h2>{p.name}</h2>
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', margin: '6px 0 12px' }}>
          <div className="kpi"><b>{atp ? ordinal(atp.rank) : p.atp ? ordinal(p.atp) : '–'}</b><span>ATP ranking</span></div>
          <div className="kpi"><b>{ordinal(p.rank)}</b><span>Elo</span></div>
          <div className="kpi"><b>{p.age?.toFixed(0)}</b><span>Age</span></div>
          <div className="kpi"><b>{best === p.clay ? 'Clay' : best === p.grass ? 'Grass' : 'Hard'}</b><span>Best surface</span></div>
          <div className="kpi"><b>{titles.length}</b><span>Slam titles</span></div>
          <div className="kpi"><b>{p.peak.toFixed(0)}</b><span>Peak Elo{p.peakMonth ? `, ${p.peakMonth}` : ''}</span></div>
        </div>
        <RankStrips metrics={STRIPS} values={V} me={p.name} color="var(--o-s1)" labelOf={surname} />
        {draws.length > 0 && <><div className="lab" style={{ marginTop: 10 }}>The last four Slams</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{draws.map(d => <div key={d.slam + d.year} style={{ border: '1px solid var(--o-line)', borderTop: `3px solid ${slamColor(d.slam)}`, borderRadius: 6, padding: '6px 10px', textAlign: 'center', minWidth: 90 }}><div style={{ fontSize: 11, color: 'var(--o-ink3)' }}>{d.slam} {d.year}</div><b style={{ fontSize: 16 }}>{reached(d.matches, p.name) ?? '–'}</b></div>)}</div></>}
        {titles.length > 0 && <p className="dek" style={{ marginTop: 10 }}>Slam titles: {titles.map(c => `${c.slam} ${c.year}`).join(', ')}.</p>}
        <Src>Sources: Tennis Abstract, ESPN, Wikipedia</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── The Slams ───────────────────────────── */

export function SlamsScreen({ t }: { t: TennisData }) {
  const slams = [...new Map(t.slams.map(x => [x.name, x])).values()];
  const [pick, setPick] = useState(slams[0]?.name ?? 'Australian Open');
  const sl = slams.find(x => x.name === pick);
  const ch = t.champions.filter(c => c.slam === listed(pick));
  const most = tally(ch.map(c => c.name)).slice(0, 18);
  const nations = tally(ch.map(c => NATION_NAME[c.country ?? ''] ?? c.country));
  const firsts = ch.filter((c, i) => !ch.slice(0, i).some(x => x.name === c.name)).reverse();
  const FACTS: Record<string, string> = {
    'Australian Open': 'Melbourne Park, January. Hard courts (GreenSet since 2020), three courts with a roof; the heat policy can stop play.',
    'Roland Garros': 'Paris, late May to early June. Red clay: the slowest surface, long rallies, high bounces; the only Slam on clay.',
    Wimbledon: 'London, late June to July. Grass: the fastest surface, low bounces, short points; the oldest tournament (1877), all-white dress code.',
    'US Open': 'New York, late August to September. Hard courts (Laykold), night sessions, a final-set tie-break at 6–6 like every Slam since 2022.',
  };
  const color = slamColor(pick);
  return (
    <>
      <section className="ocard" data-full>
        <h2>The four Slams</h2>
        <Chips label="Slam" items={slams.map(x => ({ k: x.name, label: x.name }))} value={pick} set={setPick} />
        <p className="dek">{FACTS[pick] ?? ''}{sl ? ` Next: ${fmt(Date.parse(sl.start), { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''}</p>
      </section>
      <section className="ocard"><h2>Most titles</h2><Rank first="160px" shown={10} color={color} rows={most.map(([k, v]) => ({ k, label: k, v }))} /></section>
      <section className="ocard"><h2>Champions by country</h2><Rank first="130px" shown={10} color={color} rows={nations.map(([k, v]) => ({ k, label: k, v }))} /><Src>Since the first edition, {ch[0]?.year}</Src></section>
      <section className="ocard"><h2>First-time champions</h2><p className="dek">The latest players to win it for the first time.</p>
        <table className="otable" style={{ fontSize: 13 }}><tbody>{firsts.slice(0, 18).map((c, i) => <tr key={c.year + c.name} data-more={i >= 9 || undefined}><td style={num}>{c.year}</td><td><b>{c.name}</b></td><td style={ink3}>{NATION_NAME[c.country ?? ''] ?? c.country}</td></tr>)}</tbody></table></section>
      <section className="ocard" data-full>
        <h2>Every champion of the {pick}</h2>
        <p className="dek">{ch.length} editions, the latest first.{pick === 'Roland Garros' ? ' Before 1925 only members of French clubs could enter.' : ''}</p>
        <div style={flow(210)}>{[...ch].reverse().map(c => <div key={c.year + c.name} style={{ display: 'flex', gap: 10, fontSize: 12.5, padding: '2px 0', breakInside: 'avoid' }}><span style={{ ...ink3, ...num, width: 30 }}>{c.year}</span><span style={cut}><Score>{c.name}</Score> <small style={ink3}>{c.country}</small></span></div>)}</div>
        <Src>Source: Wikipedia</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── How it works ───────────────────────────── */

export function HowScreen() {
  const P = ({ children }: { children: ReactNode }) => <p style={{ margin: '0 0 10px', lineHeight: 1.55, fontSize: 14 }}>{children}</p>;
  return (
    <section className="ocard" data-full><div className="tm-pair">
      <div>
        <h2>A Grand Slam</h2>
        <P><b>128 players</b> in the men's draw (104 or so by ranking, 16 from qualifying, 8 wild cards), <b>seven rounds</b> over two weeks. The 32 best-ranked are seeded so they cannot meet early: the top two only in the final.</P>
        <P><b>Best of five sets</b> for men. At 6–6 in the deciding set a tie-break to 10 points decides the match (the same rule at all four Slams since 2022).</P>
        <P>Ranking points: 2,000 to the champion, 1,300 to the finalist, 800 to a semi-finalist, down to 10 for a first-round loss.</P>
      </div>
      <div>
        <h2>Rankings and ratings</h2>
        <P><b>ATP ranking:</b> the points of a player's best 19 tournaments over the last 52 weeks (the four Slams and the Masters count automatically). Points from a year ago drop off, so the ranking also reflects what a player has to defend.</P>
        <P><b>Elo rating</b> (Tennis Abstract): every match moves points from the loser to the winner, more when the winner was the underdog. It measures strength right now, and can be split by surface. A 100-point gap is about a 64% chance of winning.</P>
      </div>
    </div></section>
  );
}
