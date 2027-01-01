// FIA WEC screens beyond the home: every session of the season, the manufacturers'
// pace, the cars and crews, Le Mans history and the rules.
// Data: wec.json (calendar, standings), wec-season.json and wec-sessions/<year>/<id>.json.
import { useEffect, useState, type ReactNode } from 'react';
import { evenGrid } from '../components/evenGrid';
import { PercentileGrid, QuadrantScatter, Spaghetti, type GridCol } from '../components/power';
import { Chips, usePick } from '../components/tabs';
import { getJSON } from '../core/fetcher';
import { dayShort } from '../core/time';
import { tidyDriver, tidyTeam, type WecData } from '../sources/wec';
import { FastCars, ManufacturerForm } from './WecBlocks';

export const WEC_TABS = [['home', 'Home'], ['now', 'Race weekend'], ['power', 'Power'], ['cars', 'Cars & crews'], ['lemans', 'Le Mans'], ['history', 'History'], ['how', 'How it works']] as const;
export type WecTab = typeof WEC_TABS[number][0];

export interface WecRow { cls?: string; pos: number | null; number: string; brand: string | null; team: string; laps: number | null; time: string | null; gap: string | null; avg: number | null; best: string | null; bestOn: number | null }
export interface WecSessionFile { id: string; round: number; race: string; name: string; classes?: string[]; /** read while the race was on */ running?: boolean; rows: WecRow[] }
export interface WecWins { name: string; nation: string | null; wins: number; years: number[] }
export interface WecEdition { year: number; drivers: string[]; team: string | null; car: string; laps: number | null; km: number | null }
export interface WecSeasonFile {
  updated: string; year: number;
  rounds: { round: number; slug: string; name: string; start: string; end: string; raceId: string; sessions: { id: string; name: string }[] }[];
  cars: Record<string, { vehicle: string | null; cls: string | null; drivers: string[] } | null>;
  pace: Record<string, Record<string, number>>;
  leMans: { manufacturers: WecWins[]; teams?: WecWins[]; drivers: WecWins[]; editions?: WecEdition[] } | null;
  champions?: { season: string; drivers: string[]; team: string | null; manufacturer: string | null }[];
}
const brandName = (b: string) => (b === 'Bmw' ? 'BMW' : b === 'Mclaren' ? 'McLaren' : b);
const tidy = (d: WecSeasonFile): WecSeasonFile => ({
  ...d, pace: Object.fromEntries(Object.entries(d.pace).map(([b, v]) => [brandName(b), v])),
  cars: Object.fromEntries(Object.entries(d.cars).map(([n, c]) => [n, c && { ...c, vehicle: c.vehicle?.replace('McLAREN', 'McLaren').replace('Oreca 07 - ', 'Oreca 07 ').replace('GMR-001-Hypercar', 'GMR-001') ?? null, drivers: c.drivers.map(tidyDriver) }])),
});
export function useWecSeason(enabled = true) {
  const [d, setD] = useState<WecSeasonFile | null>(null);
  useEffect(() => { if (!enabled) return; let on = true; getJSON<WecSeasonFile>(`${import.meta.env.BASE_URL}data/wec-season.json`, 15 * 60e3).then(x => on && setD(tidy(x))).catch(() => {}); return () => { on = false; }; }, [enabled]);
  return d;
}
function useSession(year: number, id: string | null) {
  const [s, setS] = useState<WecSessionFile | null>(null);
  useEffect(() => { if (!id) return; let on = true; setS(null); fetch(`${import.meta.env.BASE_URL}data/wec-sessions/${year}/${id}.json`).then(r => r.json()).then((x: WecSessionFile) => on && setS({ ...x, rows: x.rows.map(r => ({ ...r, team: tidyTeam(r.team), brand: r.brand && brandName(r.brand) })) })).catch(() => {}); return () => { on = false; }; }, [year, id]);
  return s;
}

const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
// Manufacturer colours, close to the liveries and readable on dark and light
const BRAND: Record<string, string> = { Toyota: '#ee7c8b', Ferrari: '#dc2626', Porsche: '#9aa1ab', Cadillac: '#7a6be0', BMW: '#3f86e6', Alpine: '#2fb4e8', Peugeot: '#9dbf3b', 'Aston Martin': '#1f9d84', Lamborghini: '#c9a227', Genesis: '#c77d33', McLaren: '#ff8000', Corvette: '#e3bd1c', Ford: '#4a6fc4', Lexus: '#7d8590', Mercedes: '#00a19c', Audi: '#d9a02b', Jaguar: '#2f8f5b', Bentley: '#8e7fe0', 'Alfa Romeo': '#a8434b', Matra: '#5d7fe8' };
export const brandInk = (b: string | null | undefined) => (b && BRAND[b]) || 'var(--o-other)';
/** The make behind a team, a car or a joint effort */
export const brandOf = (s: string | null | undefined) => (s ? Object.keys(BRAND).find(b => s.toLowerCase().includes(b.toLowerCase())) ?? (/AF Corse/i.test(s) ? 'Ferrari' : null) : null);
export const short = (n: string) => n.replace(/^(TotalEnergies|ROLEX|Bapco Energies)\s+/i, '').replace(/^\d+ Hours of (the )?/, '').replace('Lone Star Le Mans', 'Austin').replace('-Francorchamps', '').replace(/ 1812km$/, '');
/** Practice, qualifying, race: the pages list them in no fixed order */
const ORDER = [/practice 1/i, /practice 2/i, /practice 3/i, /qualifying.*GT3/i, /hyperpole.*GT3/i, /qualifying/i, /hyperpole/i, /practice 4/i, /warm/i, /race/i];
const sessionLabel = (n: string) => n.replace('HYPERCAR', 'Hypercar').replace(' - ', ' · ');

/* ───────────────────────────── Season ───────────────────────────── */

export function SeasonScreen({ d }: { d: WecSeasonFile }) {
  const [pickR, setR] = usePick('round');
  const r = d.rounds.find(x => String(x.round) === pickR) ?? d.rounds.at(-1);
  const [pickS, setS] = useState<string | null>(null);
  const sid = r?.sessions.some(s => s.id === pickS) ? pickS : r?.sessions.find(s => /^race$/i.test(s.name))?.id ?? r?.sessions[0]?.id ?? null;
  const [pickC, setC] = useState('HYPERCAR');
  const s = useSession(d.year, sid);
  if (!r) return <section className="ocard"><p className="dek">No round run yet.</p></section>;
  const race = /^race$/i.test(s?.name ?? '');
  const cls = s?.classes?.includes(pickC) ? pickC : s?.classes?.[0];
  const rows = s?.rows.filter(x => !x.cls || x.cls === cls) ?? [], lead = rows[0];
  return (
    <section className="ocard" data-full>
      <h2>The {d.year} season, session by session</h2>
      <p className="dek">Pick a round, a session and a class. Positions are those within the class.</p>
      <Chips label="Round" items={d.rounds.map(x => ({ k: String(x.round), label: `${x.round} ${short(x.name)}` }))} value={String(r.round)} set={k => { setR(k); setS(null); }} />
      <Chips label="Session" items={[...r.sessions].sort((a, b) => ORDER.findIndex(o => o.test(a.name)) - ORDER.findIndex(o => o.test(b.name)) || a.name.localeCompare(b.name)).map(x => ({ k: x.id, label: sessionLabel(x.name) }))} value={sid ?? ''} set={setS} />
      {(s?.classes?.length ?? 0) > 1 && <Chips label="Class" items={s!.classes!.map(k => ({ k, label: k === 'HYPERCAR' ? 'Hypercar' : k }))} value={cls ?? ''} set={setC} />}
      {s?.running && <p className="dek"><b style={{ color: '#ff453a' }}>Race still running</b>: the order at the last reading, not the result.</p>}
      {!s ? <p className="dek">Loading…</p> : <>
        <p className="dek">{r.name} · {dayShort(Date.parse(r.start))} to {dayShort(Date.parse(r.end))} · {sessionLabel(s.name)}</p>
        <div style={{ overflowX: 'auto' }}>
          <table className="otable" style={{ fontSize: 12.5 }}>
            <thead><tr><th className="n">Pos</th><th className="n">#</th><th>Car</th><th>Team</th><th>Crew</th><th className="n">Laps</th>{race && <th className="n">Time</th>}<th className="n">Gap</th>{race && <th className="n">Avg km/h</th>}<th className="n">Best lap</th><th className="n">On lap</th></tr></thead>
            <tbody>{rows.map(x => { const c = d.cars[x.number]; return (
              <tr key={x.number}><td className="n">{x.pos ?? '–'}</td><td className="n"><span style={{ display: 'inline-block', width: 4, height: 12, background: brandInk(x.brand), marginRight: 5, verticalAlign: -1 }} />{x.number}</td><td style={{ whiteSpace: 'nowrap' }}>{c?.vehicle ?? x.brand}</td><td>{x.team}</td><td style={{ fontSize: 11.5, color: 'var(--o-ink2)' }}>{c?.drivers.join(', ')}</td><td className="n">{x.laps}</td>{race && <td className="n">{x === lead ? x.time : ''}</td>}<td className="n">{x === lead ? '' : x.gap && /^\d/.test(x.gap) ? `+${x.gap}` : x.gap}</td>{race && <td className="n">{x.avg}</td>}<td className="n">{x.best}</td><td className="n">{x.bestOn}</td></tr>
            ); })}</tbody>
          </table>
        </div>
      </>}
      <Src>Source: fiawec.com official results</Src>
    </section>
  );
}

/* ───────────────────────────── Power ───────────────────────────── */

export function PowerScreen({ d, wec }: { d: WecSeasonFile; wec: WecData }) {
  const brands = Object.keys(d.pace);
  const rounds = d.rounds;
  if (!rounds.length) return <section className="ocard"><p className="dek">No round run yet.</p></section>;
  const avg = (b: string, k: string) => { const xs = rounds.map(r => d.pace[b]?.[`${k}${r.round}`]).filter((x): x is number => x != null); return xs.length ? xs.reduce((a, v) => a + v, 0) / xs.length : null; };
  const V = Object.fromEntries(brands.map(b => [b, { quali: avg(b, 'hyperpole') ?? avg(b, 'quali'), race: avg(b, 'race'), avgGap: avg(b, 'avg'), pos: avg(b, 'pos'), ...Object.fromEntries(rounds.flatMap(r => [[`q${r.round}`, d.pace[b]?.[`hyperpole${r.round}`] ?? d.pace[b]?.[`quali${r.round}`] ?? null], [`r${r.round}`, d.pace[b]?.[`race${r.round}`] ?? null], [`p${r.round}`, d.pace[b]?.[`pos${r.round}`] ?? null]])) }])) as Record<string, Record<string, number | null>>;
  const rows = brands.map(b => ({ id: b, label: <><span style={{ display: 'inline-block', width: 4, height: 12, background: brandInk(b), marginRight: 6, verticalAlign: -1 }} />{b}</>, values: V[b] }));
  const by = (k: string) => [...brands].filter(b => V[b][k] != null).sort((a, b) => (V[a][k] as number) - (V[b][k] as number));
  const roundCols = (p: string, label: string, fmt: (v: number) => string): GridCol[] => rounds.map(r => ({ key: `${p}${r.round}`, label: short(r.name), group: label, fmt, low: true }));
  return (
    <>
      <section className="ocard">
        <h2>Who has the fastest Hypercar</h2>
        <p className="dek">Over one lap (hyperpole) the quickest manufacturer on average has been <b>{by('quali')[0] ?? '–'}</b>; on the best race lap <b>{by('race')[0] ?? '–'}</b>; the best finisher on average <b>{by('pos')[0] ?? '–'}</b>. Gaps are in percent of a lap; the Balance of Performance (weight and power set by the organisers before each race) keeps them small on purpose.</p>
      </section>
      {brands.length > 1 && <section className="ocard">
        <h2>One lap against the race</h2>
        <p className="dek">Average gap to the fastest car in hyperpole against the gap of the manufacturer's best race lap. Top right are fast in both.</p>
        <QuadrantScatter height={380} invertY xLabel="Hyperpole gap (closer →)" yLabel="Race best-lap gap (closer ↑)" fmt={v => `${Math.abs(v).toFixed(1)}%`} corners={['Fast everywhere', 'Race pace', 'One-lap pace', 'Off the pace']}
          points={brands.filter(b => V[b].quali != null && V[b].race != null).map(b => ({ id: b, label: b, x: -(V[b].quali as number), y: V[b].race as number, color: brandInk(b), tip: <><div className="k">{b}</div>Hyperpole +{(V[b].quali as number).toFixed(2)}% · race best lap +{(V[b].race as number).toFixed(2)}% · average best finish {(V[b].pos as number)?.toFixed(1)}</> }))} />
        <Src>Computed from fiawec.com results</Src>
      </section>}
      <FastCars d={d} head={<h2>From the fastest to the slowest</h2>} />
      <ManufacturerForm wec={wec} />
      {rounds.length > 1 && <section className="ocard" data-wide>
        <h2>Best race lap, round by round</h2>
        <p className="dek">Gap of each manufacturer's best race lap to the fastest one, in percent. Lower is better.</p>
        <Spaghetti zero={false} fmt={v => `${v.toFixed(1)}%`} steps={rounds.map(r => wec.standings?.rounds[r.round - 1] ?? short(r.name).slice(0, 3))} series={brands.map(b => ({ id: b, label: b, values: rounds.map(r => V[b][`r${r.round}`]), color: brandInk(b) }))} />
        <Src>Computed from fiawec.com results</Src>
      </section>}
      <section className="ocard" data-full>
        <h2>Round by round</h2>
        <p className="dek">Gap of each manufacturer's best car to the fastest, in percent: hyperpole, best race lap, and the best finishing position.</p>
        <PercentileGrid rows={rows} cols={roundCols('q', 'Hyperpole gap %', v => v.toFixed(2))} />
        <div style={{ height: 14 }} />
        <PercentileGrid rows={rows} cols={roundCols('r', 'Best race lap gap %', v => v.toFixed(2))} />
        <div style={{ height: 14 }} />
        <PercentileGrid rows={rows} cols={roundCols('p', 'Best finish', v => `P${v}`)} />
        <Src>Computed from fiawec.com results</Src>
      </section>
    </>
  );
}

/* ───────────────────────────── Cars ───────────────────────────── */

export function CarsScreen({ d }: { d: WecSeasonFile }) {
  return (
    <>
      {([['Hypercar', 'The prototypes of the manufacturers, racing for the overall win.'], ['LMGT3', 'Cars based on road GTs, with professional and amateur drivers.'], ['LMP2', 'Prototypes with the same engine for everyone: they only join the 24 Hours of Le Mans.']] as const).map(([cls, dek]) => {
        const byModel = new Map<string, [string, NonNullable<WecSeasonFile['cars'][string]>][]>();
        for (const [n, c] of Object.entries(d.cars).sort((a, b) => Number(a[0]) - Number(b[0]))) if (c && (c.cls ?? '').toLowerCase() === cls.toLowerCase()) byModel.set(c.vehicle ?? '–', [...(byModel.get(c.vehicle ?? '–') ?? []), [n, c]]);
        if (!byModel.size) return null;
        const one = byModel.size === 1, line = ([n, c]: [string, NonNullable<WecSeasonFile['cars'][string]>]) => <div key={n} style={{ fontSize: 13, padding: '5px 0', borderTop: '1px solid var(--o-line)' }}><b>#{n}</b> <span style={{ color: 'var(--o-ink2)' }}>{c.drivers.join(' · ')}</span></div>;
        return (
          <section key={cls} className="ocard" data-full>
            <h2>{cls}, {d.year}{one ? ` · ${[...byModel.keys()][0]}` : ''}</h2>
            <p className="dek">{dek}</p>
            {one ? <div style={evenGrid([...byModel.values()][0].length, [4, 3, 2], 280)}>{[...byModel.values()][0].map(line)}</div>
              : <div style={evenGrid(byModel.size, [5, 4, 3], 230)}>{[...byModel.entries()].map(([model, cars]) => <div key={model} style={{ borderTop: `3px solid ${brandInk(brandOf(model))}`, paddingTop: 6 }}><b style={{ display: 'block', marginBottom: 5 }}>{model}</b>{cars.map(line)}</div>)}</div>}
            <Src>Source: fiawec.com car pages</Src>
          </section>
        );
      })}
    </>
  );
}

/* ───────────────────────────── How it works ───────────────────────────── */

export function HowScreen() {
  const P = ({ children }: { children: ReactNode }) => <p style={{ breakInside: 'avoid', margin: '0 0 10px', lineHeight: 1.55, fontSize: 14 }}>{children}</p>;
  return (
    <section className="ocard" data-full>
      <div style={{ columns: '360px 3', columnGap: 36 }}>
        <h2 style={{ breakAfter: 'avoid' }}>The championship</h2>
        <P><b>Two classes</b> race together: <b>Hypercar</b>, the prototypes of the manufacturers (Toyota, Ferrari, BMW, Cadillac, Alpine, Aston Martin, Peugeot and Genesis in 2026), and <b>LMGT3</b>, cars based on road GTs with professional and amateur drivers. LMP2 prototypes join them only at Le Mans. Each car has a crew of two or three drivers who take turns.</P>
        <P><b>Races</b> last six hours or more (1,812 km in Qatar, eight hours in Bahrain); the longest is the 24 Hours of Le Mans. The winner is the car that covers the most distance.</P>
        <P><b>Qualifying</b> is in two steps: a first session, then the ten fastest of each class go to the <b>Hyperpole</b> for the front of the grid.</P>
        <h2 style={{ breakAfter: 'avoid' }}>Points</h2>
        <div style={{ breakInside: 'avoid', marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end' }}>
            {[25, 18, 15, 12, 10, 8, 6, 4, 2, 1].map((p, i) => <div key={i} style={{ flex: 1, textAlign: 'center' }}><b style={{ fontSize: 12 }}>{p}</b><div style={{ height: p * 3, background: ['#d4af37', '#a8a9ad', '#b0764a'][i] ?? 'var(--o-s1)', borderRadius: 2 }} /><small style={{ color: 'var(--o-ink3)' }}>P{i + 1}</small></div>)}
          </div>
        </div>
        <P>A six-hour race pays the points above; the <b>24 Hours of Le Mans pays double</b>, longer rounds such as Qatar and Bahrain one and a half times. Pole position adds one point.</P>
        <h2 style={{ breakAfter: 'avoid' }}>Balance of Performance</h2>
        <P>The Hypercars are built to different concepts (hybrid or not, different engines), so before each race the organisers set each model's weight and power, the <b>BoP</b>, to keep them within a few tenths of each other. A car that wins a lot can be slowed down at the next race.</P>
        <P>That is why the gaps in the Power screen are small and change from race to race: they measure the cars as balanced, plus the teams and drivers.</P>
        <h2 style={{ breakAfter: 'avoid' }}>Reading the numbers</h2>
        <P><b>Hyperpole gap:</b> how far each manufacturer's best lap was from the fastest one, in percent. On a 90-second lap, 0.5% is about 0.45 seconds.</P>
        <P><b>Best race lap gap:</b> the same, with the fastest lap each manufacturer set in the race. It shows speed on a clear track, not the pace over a whole stint.</P>
      </div>
    </section>
  );
}
