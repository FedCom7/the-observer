// Cycling's roll of honour: every winner of the Grand Tours, the Monuments and the world road race.
// Data: cycling-history.json (scripts/collect/cyclingHistory.mjs), from Wikipedia.
import { useEffect, useState } from 'react';
import { CyclingPast } from '../components/Archives';
import { Rank, Src, tally } from '../components/cards';
import { YearBars } from '../components/charts';
import { Score } from '../components/common';
import { getJSON } from '../core/fetcher';

interface Win { name: string; nat: string }
const RACES = [['giro', 'Giro'], ['tour', 'Tour'], ['vuelta', 'Vuelta'], ['sanremo', 'Sanremo'], ['flanders', 'Flanders'], ['roubaix', 'Roubaix'], ['liege', 'Liège'], ['lombardia', 'Lombardia'], ['worlds', 'Worlds']] as const;
type RaceKey = typeof RACES[number][0];
type Row = { year: number } & Partial<Record<RaceKey, Win>>;
export interface CyHistory { updated: string; rows: Row[] }
export function useCyclingHistory() {
  const [d, setD] = useState<CyHistory | null>(null);
  useEffect(() => { let on = true; getJSON<CyHistory>(`${import.meta.env.BASE_URL}data/cycling-history.json`, 60 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, []);
  return d;
}

const SETS: Record<string, RaceKey[]> = { grands: ['giro', 'tour', 'vuelta'], monuments: ['sanremo', 'flanders', 'roubaix', 'liege', 'lombardia'], worlds: ['worlds'] };
const allWins = (rows: Row[], keys: readonly RaceKey[]) => rows.flatMap(r => keys.flatMap(k => (r[k] ? [{ year: r.year, k, ...r[k]! }] : [])));

/** Who won the most of a set of races, with the count of each race on hover. */
export function winsOf(rows: Row[], set: keyof typeof SETS) {
  const all = allWins(rows, SETS[set]);
  return tally(all.map(w => w.name)).map(([name, n]) => {
    const own = all.filter(w => w.name === name);
    return { name, n, nat: own[0].nat, detail: `${SETS[set].map(k => [RACES.find(r => r[0] === k)![1], own.filter(w => w.k === k).length] as const).filter(x => x[1]).map(([l, c]) => `${l} ${c}`).join(' · ')} · ${own[0].year}–${own.at(-1)!.year}` };
  });
}

const NATIONS = [
  { k: 'BEL', label: 'Belgium', color: '#c9a227' }, { k: 'ITA', label: 'Italy', color: 'var(--oc-spa)' }, { k: 'FRA', label: 'France', color: '#3f86e6' },
  { k: 'ESP', label: 'Spain', color: '#dc5a4e' }, { k: 'NED', label: 'Netherlands', color: '#ff7a1a' }, { k: 'SLO', label: 'Slovenia', color: '#a478e8' }, { k: '', label: 'Others', color: 'var(--o-other)' },
];

export function HistoryScreen({ h }: { h: CyHistory | null }) {
  const [all, setAll] = useState(false);
  if (!h) return <section className="ocard"><p className="dek">Loading the roll of honour…</p></section>;
  const wins = allWins(h.rows, RACES.map(r => r[0]));
  const n: Record<string, number> = {};
  for (const w of wins) { const k = `${Math.floor(w.year / 10) * 10}${NATIONS.some(x => x.k === w.nat) ? w.nat : ''}`; n[k] = (n[k] ?? 0) + 1; }
  const decades: number[] = [];
  for (let y = Math.floor(h.rows[0].year / 10) * 10; y <= h.rows.at(-1)!.year; y += 10) decades.push(y);
  const list = (set: string, title: string, color: string) => <section className="ocard"><h2>{title}</h2><Rank first="150px" last="24px" color={color} shown={10} rows={winsOf(h.rows, set).filter(w => w.n > 1).slice(0, 20).map(w => ({ k: w.name, label: <>{w.name} <small style={{ color: 'var(--o-ink3)' }}>{w.nat}</small></>, v: w.n, title: w.detail }))} /></section>;
  const rows = [...h.rows].reverse();
  return (
    <>
      <section className="ocard" data-full>
        <h2>Whose riders won, decade by decade</h2>
        <p className="dek">{wins.length} wins in the three Grand Tours, the five Monuments and the men's world road race, by the winner's country.</p>
        <YearBars height={230} label="Wins by country and decade" years={decades} name={y => `${y}s`} parts={NATIONS.map(x => ({ ...x, v: y => n[`${y}${x.k}`] ?? 0 }))} />
        <div className="sp-legend">{NATIONS.map(x => <span key={x.label}><i style={{ background: x.color }} />{x.label}</span>)}</div>
      </section>
      {list('grands', 'Most Grand Tours', 'var(--o-s1)')}
      {list('monuments', 'Most Monuments', 'var(--o-s2)')}
      {list('worlds', 'Most world titles, road race', 'var(--oc-tech)')}
      <section className="ocard" data-full>
        <h2>Year by year</h2>
        <div style={{ overflowX: 'auto' }}><table className="otable snug">
          <thead><tr><th>Year</th>{RACES.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
          <tbody>{(all ? rows : rows.slice(0, 25)).map(r => <tr key={r.year}><td><b>{r.year}</b></td>{RACES.map(([k]) => <td key={k}>{r[k] ? <Score>{r[k]!.name}</Score> : <span style={{ color: 'var(--o-ink3)' }}>–</span>}</td>)}</tr>)}</tbody>
        </table></div>
        {!all && <button className="btn" style={{ marginTop: 10, color: 'var(--o-ink)', borderColor: 'var(--o-line)', background: 'transparent', alignSelf: 'flex-start' }} onClick={() => setAll(true)}>All the years since {h.rows[0].year}</button>}
        <Src>Source: Wikipedia. A dash is an edition not held, not yet run, or a title taken away and left without a winner (Tour 1999–2005).</Src>
      </section>
      <CyclingPast />
    </>
  );
}
