// More Sports in depth: MotoGP (every classification, riders and manufacturers), the points of
// Formula 2 and 3 race by race, the WRC by surface. Data: more.json (the more collector) and more-season.json + motogp-events/.
import { useEffect, useState, type ReactNode } from 'react';
import { PercentileGrid, QuadrantScatter, type GridCol } from '../components/power';
import { Chips, usePick } from '../components/tabs';
import { getJSON } from '../core/fetcher';
import { dayLong } from '../core/time';
import type { Feeder, MoreData, Wrc } from '../sources/more';

export const MORE_TABS = [['home', 'Home'], ['now', 'Coming up'], ['motogp', 'MotoGP'], ['feeder', 'F2 & F3'], ['wrc', 'WRC'], ['classics', 'Indy & Daytona'], ['vendee', 'Vendée Globe']] as const;
export type MoreTab = typeof MORE_TABS[number][0];

interface MgpRow { pos: number | null; rider: string; number: number | null; nation: string; team: string; make: string; laps: number | null; time: string | null; gap: string | null; speed: number | null; points: number; status: string | null; grid?: number }
interface MgpEvent { id: string; round: number; name: string; circuit: string; country: string; date: string; grid: MgpRow[]; sprint: MgpRow[]; race: MgpRow[]; practice?: { key: string; name: string; rows: MgpRow[] }[]; /** the Grand Prix was called off */ cancelled?: boolean }
export interface MoreSeason {
  updated: string; year: number; rounds: { id: string; round: number; name: string; circuit: string; country: string; date: string }[];
  riders: { rider: string; number: number | null; nation: string; team: string; make: string; grid: number | null; race: number | null; sprint: number | null; gained: number | null; racePts: number; sprintPts: number; dnf: number; starts: number; wins: number; podiums: number }[];
  makes: { make: string; pts: Record<string, number>; best: Record<string, number>; bestSprint: Record<string, number>; total: number; wins: number; avgBest: number | null }[];
}
export function useMoreSeason(enabled = true) {
  const [d, setD] = useState<MoreSeason | null>(null);
  useEffect(() => { if (!enabled) return; let on = true; getJSON<MoreSeason>(`${import.meta.env.BASE_URL}data/more-season.json`, 15 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, [enabled]);
  return d;
}

const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const MAKE: Record<string, string> = { Ducati: '#dc2626', Aprilia: '#1f9d84', KTM: '#ff7a1a', Honda: '#c9a227', Yamaha: '#3f86e6' };
export const makeInk = (m: string) => MAKE[m] ?? 'var(--o-other)';
const shortCountry = (c: string) => ({ 'United Kingdom of Great Britain and Northern Ireland': 'UK', 'United States of America': 'USA' } as Record<string, string>)[c] ?? c;
const title = (s: string) => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bOf\b/g, 'of');

/* ───────────────────────────── MotoGP ───────────────────────────── */

export function MotoGPScreen({ s: current, more }: { s: MoreSeason; more: MoreData }) {
  const [pick, setPick] = usePick('round');
  // Seasons over are files of their own, listed in index.json
  const [past, setPast] = useState<number[]>([]);
  const [year, setYear] = useState(current.year);
  const [old, setOld] = useState<MoreSeason | null>(null);
  const base = `${import.meta.env.BASE_URL}data/motogp-events`;
  useEffect(() => { getJSON<number[]>(`${base}/index.json`, 24 * 60 * 60e3).then(setPast).catch(() => {}); }, [base]);
  useEffect(() => { if (year === current.year) return; let on = true; getJSON<MoreSeason>(`${base}/${year}/season.json`, 24 * 60 * 60e3).then(x => on && setOld(x)).catch(() => {}); return () => { on = false; }; }, [base, year, current.year]);
  const s = year !== current.year && old?.year === year ? old : current;
  const r = s.rounds.find(x => String(x.round) === pick) ?? s.rounds.at(-1);
  const [ev, setEv] = useState<MgpEvent | null>(null);
  const [kind, setKind] = useState<string>('race');
  useEffect(() => { if (!r) return; let on = true; setEv(null); fetch(`${import.meta.env.BASE_URL}data/motogp-events/${s.year}/${r.id}.json`).then(x => x.json()).then(x => on && setEv(x)).catch(() => {}); return () => { on = false; }; }, [s.year, r]);
  const rounds = s.rounds.map(x => String(x.round));
  const makeRows = s.makes.map(m => ({ id: m.make, label: <><span style={{ display: 'inline-block', width: 4, height: 12, background: makeInk(m.make), marginRight: 6, verticalAlign: -1 }} />{m.make}</>, values: { ...Object.fromEntries(rounds.map(k => [`b${k}`, m.best[k] ?? null])), total: m.total, wins: m.wins, avgBest: m.avgBest } }));
  const cols: GridCol[] = [{ key: 'total', label: 'Points', group: 'Season', fmt: v => String(v) }, { key: 'wins', label: 'Wins', group: 'Season', fmt: v => String(v) }, { key: 'avgBest', label: 'Avg best', group: 'Season', fmt: v => v.toFixed(1), low: true }, ...rounds.map(k => ({ key: `b${k}`, label: k, group: 'Best finish, round by round', fmt: (v: number) => String(v), low: true }))];
  // Practice sessions are timed only: best lap and gap, no laps counted nor points
  const practice = ev?.practice?.find(p => p.key === kind);
  const timed = kind === 'grid' || Boolean(practice);
  const sessions = [...(ev?.practice ?? []).filter(p => p.key !== 'wup').map(p => ({ k: p.key, label: p.name })), { k: 'grid', label: 'Grid (qualifying)' }, { k: 'sprint', label: 'Sprint' },
    ...(ev?.practice ?? []).filter(p => p.key === 'wup').map(p => ({ k: p.key, label: p.name })), { k: 'race', label: 'Grand Prix' }];
  const off = kind === 'race' && ev?.cancelled;
  const list = !ev ? [] : practice ? practice.rows : kind === 'sprint' ? ev.sprint : kind === 'grid' ? ev.grid.map(g => ({ ...g, pos: g.grid ?? g.pos })) : ev.race;
  const riders = s.riders.filter(x => x.starts >= 5);
  return (
    <>
        <section className="ocard" data-wide>
          <h2>Saturday against Sunday</h2>
          <p className="dek">Average finish in sprints against average finish in Grands Prix (riders with five starts or more). Top right are fast in both.</p>
          <QuadrantScatter height={380} invertY xLabel="Sprint (better →)" yLabel="Grand Prix (better ↑)" fmt={v => Math.abs(v).toFixed(0)} corners={['Strong in both', 'Grand Prix rider', 'Sprint rider', 'Back of the field']}
            points={riders.filter(x => x.sprint && x.race).map(x => ({ id: x.rider, label: x.rider.split(' ').slice(-1)[0], x: -x.sprint!, y: x.race!, color: makeInk(x.make), tip: <><div className="k">{x.rider} · {x.make}</div>Sprint avg {x.sprint} · GP avg {x.race} · grid avg {x.grid} · {x.racePts + x.sprintPts} pts</> }))} />
        </section>
        <section className="ocard" data-wide>
          <h2>Qualifying against race craft</h2>
          <p className="dek">Average grid position against places gained from the grid to the flag in Grands Prix. Right qualifies well, up gains places on Sunday.</p>
          <QuadrantScatter height={380} xLabel="Grid (better →)" yLabel="Places gained" fmt={v => v.toFixed(1)} fmtX={v => Math.abs(v).toFixed(0)} corners={['Fast and racy', 'Comes through the field', 'Fades', 'Struggling']}
            points={riders.filter(x => x.grid && x.gained != null).map(x => ({ id: x.rider, label: x.rider.split(' ').slice(-1)[0], x: -x.grid!, y: x.gained!, color: makeInk(x.make), tip: <><div className="k">{x.rider}</div>Grid avg {x.grid} · gained {x.gained} · {x.dnf} retirements</> }))} />
        </section>
      <section className="ocard" data-full>
        <h2>The {s.year} MotoGP season, round by round</h2>
        {past.length > 0 && <Chips label="Season" items={[current.year, ...past].map(y => ({ k: y, label: String(y) }))} value={year} set={y => { setYear(y); setPick(null); }} />}
        <Chips label="Round" items={s.rounds.map(x => ({ k: String(x.round), label: `${x.round} ${shortCountry(x.country)}` }))} value={String(r?.round ?? '')} set={setPick} />
        <Chips label="Session" items={sessions} value={kind} set={setKind} />
        {!ev ? <p className="dek">{r ? 'Loading…' : 'No round yet.'}</p> : <>
          <p className="dek">{title(ev.name)} · {ev.circuit} · {dayLong(Date.parse(`${ev.date}T12:00:00Z`))}</p>
          {off ? <p className="dek">The Grand Prix was cancelled: only the sprint counted for the championship.</p> : <div style={{ overflowX: 'auto' }}><table className="otable" style={{ fontSize: 12.5 }}>
            <thead><tr><th className="n">Pos</th><th>Rider</th><th>Team</th><th>Bike</th>{!timed && <th className="n">Laps</th>}<th className="n">{timed ? 'Best lap' : 'Time / gap'}</th>{!timed && <th className="n">Avg km/h</th>}{!timed && <th className="n">Pts</th>}</tr></thead>
            <tbody>{list.map((x, i) => <tr key={x.rider + i}><td className="n">{x.pos ?? (x.status === 'OUTSTND' ? '–' : 'R')}</td><td><b>{x.number}</b> {x.rider} <small style={{ color: 'var(--o-ink3)' }}>{x.nation}</small></td><td>{x.team}</td><td><span style={{ display: 'inline-block', width: 4, height: 12, background: makeInk(x.make), marginRight: 5, verticalAlign: -1 }} />{x.make}</td>{!timed && <td className="n">{x.laps}</td>}<td className="n">{kind === 'grid' ? x.time : x.pos === 1 ? x.time : x.gap && x.gap !== '0.000' ? `+${x.gap}` : ''}</td>{!timed && <td className="n">{x.speed}</td>}{!timed && <td className="n">{x.points || ''}</td>}</tr>)}</tbody>
          </table></div>}
        </>}
        <Src>Source: MotoGP results API</Src>
      </section>
      <section className="ocard" data-full>
        <h2>The manufacturers</h2>
        <p className="dek">Points of all of each make's riders (sprints included), wins, and the best finish of its bikes in every Grand Prix. Blue among the best.</p>
        <PercentileGrid head="Make" rows={makeRows} cols={cols} initial="total" />
      </section>
      <section className="ocard" data-full>
        <h2>The riders</h2>
        <div style={{ overflowX: 'auto' }}><table className="otable" style={{ fontSize: 12.5 }}>
          <thead><tr><th>#</th><th>Rider</th><th>Bike</th><th className="n">Points</th><th className="n">GP</th><th className="n">Sprint</th><th className="n">Wins</th><th className="n">Podiums</th><th className="n">Avg grid</th><th className="n">Avg finish</th><th className="n">Retired</th></tr></thead>
          <tbody>{s.riders.slice(0, 25).map((x, i) => <tr key={x.rider}><td>{i + 1}</td><td>{x.rider} <small style={{ color: 'var(--o-ink3)' }}>{x.nation}</small></td><td><span style={{ display: 'inline-block', width: 4, height: 12, background: makeInk(x.make), marginRight: 5, verticalAlign: -1 }} />{x.make}</td><td className="n"><b>{x.racePts + x.sprintPts}</b></td><td className="n">{x.racePts}</td><td className="n">{x.sprintPts}</td><td className="n">{x.wins}</td><td className="n">{x.podiums}</td><td className="n">{x.grid}</td><td className="n">{x.race}</td><td className="n">{x.dnf}</td></tr>)}</tbody>
        </table></div>
        <p className="dek" style={{ fontSize: 11.5 }}>Computed from the classifications; the official standings (with any penalty) are at the top.{s.year === current.year && more.motogp?.moto2?.[0] ? ` Moto2 leader: ${more.motogp.moto2[0].name}; Moto3: ${more.motogp.moto3[0]?.name}.` : ''}</p>
      </section>
    </>
  );
}

/* ───────────────────────────── F2 & F3 ───────────────────────────── */

/** Who scores where: sprint points against feature points. */
export function FeederSplit({ f }: { f: Feeder }) {
  const split = f.drivers.map(d => { let sr = 0, fr = 0; d.perRace.forEach((p, i) => { if (p == null) return; if (f.races[i] === 'SR') sr += p; else fr += p; }); return { ...d, sr, fr }; });
  return (
      <section className="ocard" data-wide>
        <h2>Sprint against feature</h2>
        <p className="dek">Points scored in the sprint races against those of the feature races.</p>
        <QuadrantScatter height={380} xLabel="Feature race points" yLabel="Sprint race points" fmt={v => v.toFixed(0)} corners={['Strong in both', 'Sprint specialist', 'Feature specialist', '']}
          points={split.filter(d => d.points > 0).map(d => ({ id: d.name, label: d.pos <= 10 ? d.name : '', x: d.fr, y: d.sr, color: d.pos <= 3 ? 'var(--o-s1)' : undefined, tip: <><div className="k">{d.name}</div>{d.points} pts: {d.fr} in features, {d.sr} in sprints</> }))} />
        <Src>Source: fiaformula{f.series.slice(1)}.com</Src>
      </section>
  );
}

export function FeederTable({ f }: { f: Feeder }) {
  return (
      <section className="ocard" data-full>
        <h2>Race by race</h2>
        <div style={{ overflowX: 'auto' }}>
          <table className="otable stick1" style={{ fontSize: 11 }}>
            <thead><tr><th>Driver</th><th className="n">Pts</th>{f.races.map((k, i) => <th key={i} className="n" style={{ color: k === 'FR' ? 'var(--o-ink)' : 'var(--o-ink3)' }}>{k}</th>)}</tr></thead>
            <tbody>{f.drivers.slice(0, 22).map(d => <tr key={d.name}><td style={{ whiteSpace: 'nowrap' }}>{d.pos}. {d.name}</td><td className="n"><b>{d.points}</b></td>{d.perRace.map((p, i) => <td key={i} className="n" style={{ background: p ? `color-mix(in srgb, var(--o-s1) ${Math.round(Math.min(1, p / 25) * 70 + 8)}%, var(--o-card))` : undefined, color: p && p >= 18 ? 'var(--o-on)' : 'var(--o-ink2)', padding: '4px 2px' }}>{p ?? ''}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <Src>SR sprint race, FR feature race. Source: fiaformula{f.series.slice(1)}.com</Src>
      </section>
  );
}

/* ───────────────────────────── WRC ───────────────────────────── */

export function WrcSurfaces({ w }: { w: Wrc }) {
  const surfaces = [...new Set(w.rounds.map(r => r.surface))];
  const winners = [...new Set(w.rounds.filter(r => r.winner).map(r => r.winner!.driver))];
  const count = (d: string, s: string) => w.rounds.filter(r => r.surface === s && r.winner?.driver === d).length;
  return (
    <section className="ocard">
      <h2>Who wins where, {w.season}</h2>
      <p className="dek">Rally wins by surface: each rewards a different set-up and a different kind of driver.</p>
      <table className="otable stick1" style={{ fontSize: 12.5 }}>
        <thead><tr><th>Driver</th>{surfaces.map(s => <th key={s} className="n">{s}</th>)}</tr></thead>
        <tbody>{winners.map(d => <tr key={d}><td>{d}</td>{surfaces.map(s => { const n = count(d, s); return <td key={s} className="n" style={{ background: n ? `color-mix(in srgb, var(--o-s1) ${n * 25 + 15}%, var(--o-card))` : undefined }}>{n || ''}</td>; })}</tr>)}</tbody>
      </table>
      <Src>Source: Wikipedia</Src>
    </section>
  );
}
