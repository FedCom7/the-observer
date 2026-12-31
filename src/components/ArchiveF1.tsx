// Formula 1 since 1950: every Grand Prix with its race, qualifying and sprint (Jolpica,
// the successor of Ergast) and, from 2023, the practice sessions (OpenF1). Read on demand.
import { useEffect, useState } from 'react';
import { DAY } from '../core/time';
import { memJSON } from '../sources/gamecast';
import { Score } from './common';
import { Chips } from './tabs';

const ERGAST = 'https://api.jolpi.ca/ergast/f1';
const OPENF1 = 'https://api.openf1.org/v1';
const NOW = new Date().getFullYear();

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Table { cols: string[]; rows: (string | number)[][] }

function useLoad<T>(load: (() => Promise<T>) | null, key: string) {
  const [x, setX] = useState<{ key: string; data?: T; failed?: boolean } | null>(null);
  useEffect(() => {
    if (!load) return;
    let on = true;
    load().then(data => on && setX({ key, data })).catch(() => on && setX({ key, failed: true }));
    return () => { on = false; };
  }, [key]);
  return x?.key === key ? x : null;
}

const mr = async (path: string) => (await memJSON<any>(`${ERGAST}/${path}`, DAY)).MRData;
const who = (d: any) => `${d.givenName} ${d.familyName}`;
const secs = (s: number) => { const m = Math.floor(s / 60); return m ? `${m}:${(s - m * 60).toFixed(3).padStart(6, '0')}` : s.toFixed(3); };

async function practice(year: number, date: string, name: string): Promise<Table | null> {
  const list = await memJSON<any[]>(`${OPENF1}/sessions?year=${year}&session_type=Practice`, DAY);
  // The weekend's sessions: the same name in the four days up to the race
  const end = Date.parse(`${date}T23:59:59Z`);
  const s = list.find(x => x.session_name === name && Date.parse(x.date_start) <= end && Date.parse(x.date_start) > end - 4 * DAY);
  if (!s) return null;
  const res = await memJSON<any[]>(`${OPENF1}/session_result?session_key=${s.session_key}`, DAY);
  const drivers = await memJSON<any[]>(`${OPENF1}/drivers?session_key=${s.session_key}`, DAY);
  const D = new Map(drivers.map(d => [d.driver_number, d]));
  const rows = [...res].sort((a, b) => (a.position ?? 99) - (b.position ?? 99)).map(r => {
    const d = D.get(r.driver_number);
    return [r.position ?? '–', d ? `${d.first_name} ${d.last_name}` : `#${r.driver_number}`, d?.team_name ?? '', r.duration ? secs(r.duration) : '–', r.gap_to_leader ? `+${Number(r.gap_to_leader).toFixed(3)}` : '', r.number_of_laps ?? ''];
  });
  return rows.length ? { cols: ['Pos', 'Driver', 'Team', 'Best lap', 'Gap', 'Laps'], rows } : null;
}

async function classification(year: number, round: string, kind: string, date: string): Promise<Table | null> {
  if (kind.startsWith('Practice')) return practice(year, date, kind);
  const path = { Race: 'results', Qualifying: 'qualifying', Sprint: 'sprint' }[kind]!;
  const race = (await mr(`${year}/${round}/${path}.json?limit=40`)).RaceTable.Races[0];
  if (!race) return null;
  if (kind === 'Qualifying') return { cols: ['Pos', 'Driver', 'Team', 'Q1', 'Q2', 'Q3'], rows: race.QualifyingResults.map((r: any) => [r.position, who(r.Driver), r.Constructor.name, r.Q1 ?? '', r.Q2 ?? '', r.Q3 ?? '']) };
  return {
    cols: ['Pos', 'Driver', 'Team', 'Grid', 'Laps', 'Time / status', 'Best lap', 'Pts'],
    rows: (race.Results ?? race.SprintResults).map((r: any) => [r.positionText, who(r.Driver), r.Constructor.name, r.grid, r.laps, r.Time?.time ?? r.status, r.FastestLap?.Time?.time ?? '', r.points === '0' ? '' : r.points]),
  };
}

async function standings(year: number) {
  const [d, c] = await Promise.all([mr(`${year}/driverstandings.json?limit=40`), year >= 1958 ? mr(`${year}/constructorstandings.json?limit=40`) : null]);
  return {
    drivers: (d.StandingsTable.StandingsLists[0]?.DriverStandings ?? []).map((r: any) => [r.positionText, who(r.Driver), r.Constructors.at(-1)?.name ?? '', r.wins, r.points]) as string[][],
    teams: (c?.StandingsTable.StandingsLists[0]?.ConstructorStandings ?? []).map((r: any) => [r.positionText, r.Constructor.name, r.wins, r.points]) as string[][],
  };
}

const Grid = ({ cols, rows }: Table) => (
  <div style={{ overflowX: 'auto' }}>
    <table className="otable" style={{ fontSize: 12.5 }}>
      <thead><tr>{cols.map((c, i) => <th key={c} className={i === 1 || i === 2 ? undefined : 'n'}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((r, k) => <tr key={k}>{r.map((v, i) => <td key={i} className={i === 1 || i === 2 ? undefined : 'n'}>{v}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

export function F1Archive() {
  const [year, setYear] = useState(NOW - 1);
  const [round, setRound] = useState<string | null>(null);
  const [kind, setKind] = useState('Race');
  const season = useLoad(() => Promise.all([mr(`${year}.json?limit=40`), standings(year)]), String(year));
  const races: any[] = season?.data?.[0].RaceTable.Races ?? [];
  const race = races.find(r => r.round === round) ?? races[0];
  const kinds = ['Race', 'Qualifying', ...(race?.Sprint ? ['Sprint'] : []), ...(year >= 2023 ? ['Practice 1', ...(race?.Sprint ? [] : ['Practice 2', 'Practice 3'])] : [])];
  const shownKind = kinds.includes(kind) ? kind : 'Race';
  const table = useLoad(race ? () => classification(year, race.round, shownKind, race.date) : null, `${year}/${race?.round}/${shownKind}`);
  return (
    <>
      <section className="ocard arc" data-full>
        <h2>Past seasons, race by race</h2>
        <p className="dek">Every Grand Prix since 1950: the race, qualifying and the sprint; practice from 2023.</p>
        <Chips label="Season" items={Array.from({ length: NOW - 1949 }, (_, i) => ({ k: NOW - i, label: String(NOW - i) }))} value={year} set={y => { setYear(y); setRound(null); }} />
        {!season ? <p className="dek">Loading the season…</p> : season.failed ? <p className="dek">The results service did not answer: try again in a moment.</p> : !race ? <p className="dek">No race.</p> : <>
          <Chips label="Grand Prix" items={races.map(r => ({ k: r.round as string, label: `${r.round} ${r.raceName.replace(' Grand Prix', '')}` }))} value={race.round as string} set={setRound} />
          <p className="dek">{race.raceName} · {race.Circuit.circuitName} · {race.date}</p>
          <Chips label="Session" items={kinds.map(k => ({ k, label: k }))} value={shownKind} set={setKind} />
          {!table ? <p className="dek">Loading…</p> : table.failed ? <p className="dek">The results service did not answer: try again in a moment.</p> : table.data ? (year === NOW ? <Score as="div" key={`${race.round}/${shownKind}`}><Grid {...table.data} /></Score> : <Grid {...table.data} />) : <p className="dek">No classification for this session.</p>}
        </>}
        <div className="osrc">Sources: Jolpica (Ergast), OpenF1</div>
      </section>
      {season?.data && year < NOW && <section className="ocard arc" data-full><div className="tm-pair">
        <div><h2>{year} drivers</h2><Grid cols={['Pos', 'Driver', 'Team', 'Wins', 'Pts']} rows={season.data[1].drivers} /></div>
        {season.data[1].teams.length > 0 && <div><h2>{year} constructors</h2><Grid cols={['Pos', 'Team', 'Wins', 'Pts']} rows={season.data[1].teams} />
          {/* The points as bars fill the room beside the longer table of the drivers */}
          <div style={{ marginTop: 18 }}>{season.data[1].teams.map(t => { const max = Math.max(1, ...season.data![1].teams.map(x => +(x.at(-1) ?? 0))), v = +(t.at(-1) ?? 0); return <div key={String(t[1])} style={{ display: 'grid', gridTemplateColumns: '130px 1fr 44px', gap: 8, alignItems: 'center', fontSize: 13, padding: '5px 0' }}><span>{t[1]}</span><span style={{ height: 10, borderRadius: 2, width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: 'var(--o-s1)' }} /><b style={{ textAlign: 'right' }}>{v}</b></div>; })}</div></div>}
      </div></section>}
    </>
  );
}
