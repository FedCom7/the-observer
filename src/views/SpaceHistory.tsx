// The history of human spaceflight: every crewed launch since 1961 and SpaceX year by year.
// Data: space-history.json (scripts/collect/spaceHistory.mjs), from Launch Library.
import { useEffect, useState, type ReactNode } from 'react';
import { Rank, Src, flow, line, tally } from '../components/cards';
import { YearBars } from '../components/charts';
import { getJSON } from '../core/fetcher';

interface Flight { id: string; date: string; rocket: string; mission: string; status: string }
export interface SpaceHistory { updated: string; crewed: Flight[]; spacex: Record<string, number> }
export function useSpaceHistory() {
  const [d, setD] = useState<SpaceHistory | null>(null);
  useEffect(() => { let on = true; getJSON<SpaceHistory>(`${import.meta.env.BASE_URL}data/space-history.json`, 60 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, []);
  return d;
}

const WHO = [
  { k: 'ru', label: 'Soviet Union & Russia', color: '#dc5a4e' },
  { k: 'us', label: 'United States · NASA and the Air Force', color: '#3f86e6' },
  { k: 'pv', label: 'United States · private companies', color: 'var(--oc-spa)' },
  { k: 'cn', label: 'China', color: '#c9a227' },
] as const;
type Who = typeof WHO[number]['k'];
export const whose = (f: Flight): Who => (/shenzhou|long march/i.test(`${f.rocket} ${f.mission}`) ? 'cn' : /soyuz|vostok|voskhod/i.test(f.rocket) ? 'ru' : /falcon|starship|starliner|new shepard|spaceship|atlas v/i.test(f.rocket) ? 'pv' : 'us');
const yearOf = (f: Flight) => new Date(f.date).getUTCFullYear();

/** The spacecraft people flew in, from the rocket and the mission. */
const craft = (f: Flight) => {
  const s = `${f.rocket} ${f.mission}`;
  return /shenzhou/i.test(s) ? 'Shenzhou' : /shuttle|\bSTS-/i.test(s) ? 'Space Shuttle' : /voskhod/i.test(f.mission) ? 'Voskhod' : /vostok/i.test(f.mission) ? 'Vostok' : /soyuz/i.test(f.rocket) ? 'Soyuz'
    : /new shepard/i.test(s) ? 'New Shepard' : /spaceship/i.test(s) ? (/one/i.test(f.rocket) ? 'SpaceShipOne' : 'SpaceShipTwo') : /x-15/i.test(s) ? 'X-15' : /starliner/i.test(s) ? 'Starliner' : /falcon/i.test(s) ? 'Crew Dragon' : /starship/i.test(s) ? 'Starship'
    : /artemis/i.test(s) ? 'Orion' : /gemini|titan/i.test(s) ? 'Gemini' : /apollo|skylab|saturn/i.test(s) ? 'Apollo' : /mercury|redstone|atlas/i.test(s) ? 'Mercury' : f.rocket;
};
const CRAFT_INK: Record<string, string> = { Soyuz: WHO[0].color, Vostok: WHO[0].color, Voskhod: WHO[0].color, Shenzhou: WHO[3].color, 'Crew Dragon': WHO[2].color, 'New Shepard': WHO[2].color, SpaceShipOne: WHO[2].color, SpaceShipTwo: WHO[2].color, Starliner: WHO[2].color };

const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function CrewedByYear({ h, head, full, height }: { h: SpaceHistory; head: ReactNode; full?: boolean; height?: number }) {
  const n: Record<string, number> = {};
  h.crewed.forEach(f => { const k = `${yearOf(f)}${whose(f)}`; n[k] = (n[k] ?? 0) + 1; });
  return (
    <section className="ocard" data-full={full || undefined}>
      {head}
      <YearBars height={height} label="Crewed launches per year" years={span(1961, yearOf(h.crewed.at(-1)!))} parts={WHO.map(w => ({ ...w, v: y => n[`${y}${w.k}`] ?? 0 }))} />
      <div className="sp-legend">{WHO.map(w => <span key={w.k}><i style={{ background: w.color }} />{w.label}</span>)}</div>
    </section>
  );
}

export function SpacexYears({ h, head }: { h: SpaceHistory; head: ReactNode }) {
  const years = Object.keys(h.spacex).map(Number).sort((a, b) => a - b);
  if (years.length < 5) return null;
  return <section className="ocard">{head}<YearBars label="SpaceX launches per year" years={years} parts={[{ k: 'n', color: 'var(--o-s1)', label: 'Launches', v: y => h.spacex[y] ?? 0 }]} /></section>;
}

const MILESTONES: [string, string, string][] = [
  ['12 Apr 1961', 'First human in space', 'Yuri Gagarin, one orbit in Vostok 1'],
  ['5 May 1961', 'First American in space', 'Alan Shepard, Freedom 7'],
  ['20 Feb 1962', 'First American in orbit', 'John Glenn, Friendship 7'],
  ['16 Jun 1963', 'First woman in space', 'Valentina Tereshkova, Vostok 6'],
  ['18 Mar 1965', 'First spacewalk', 'Alexei Leonov, Voskhod 2'],
  ['16 Mar 1966', 'First docking', 'Neil Armstrong and David Scott, Gemini 8'],
  ['24 Dec 1968', 'First crew around the Moon', 'Borman, Lovell and Anders, Apollo 8'],
  ['20 Jul 1969', 'First people on the Moon', 'Neil Armstrong and Buzz Aldrin, Apollo 11'],
  ['19 Apr 1971', 'First space station', 'Salyut 1'],
  ['17 Jul 1975', 'Americans and Soviets meet in orbit', 'Apollo–Soyuz'],
  ['12 Apr 1981', 'First Space Shuttle flight', 'John Young and Robert Crippen, Columbia'],
  ['28 Jan 1986', 'Challenger lost', 'Seven crew, 73 seconds after launch'],
  ['20 Feb 1986', 'Mir launched', 'In orbit until March 2001'],
  ['20 Nov 1998', 'First module of the ISS', 'Zarya'],
  ['2 Nov 2000', 'The ISS is crewed', 'Expedition 1; never empty since'],
  ['28 Apr 2001', 'First space tourist', 'Dennis Tito, Soyuz TM-32'],
  ['1 Feb 2003', 'Columbia lost', 'Seven crew, on the way home'],
  ['15 Oct 2003', 'China sends its first astronaut', 'Yang Liwei, Shenzhou 5'],
  ['8 Jul 2011', 'Last Space Shuttle launch', 'Atlantis, STS-135'],
  ['30 May 2020', 'First crew on a private spacecraft to orbit', 'Doug Hurley and Bob Behnken, Crew Dragon Demo-2'],
  ['16 Nov 2022', 'Artemis I', 'Orion around the Moon, without a crew'],
  ['1 Apr 2026', 'Back to the Moon', 'Wiseman, Glover, Koch and Hansen, Artemis II'],
];
export function Milestones({ head }: { head: ReactNode }) {
  return (
    <section className="ocard" data-full>
      {head}
      <div style={flow(300)}>{MILESTONES.map(([d, t, w]) => (
        <div key={d} style={{ ...line, gridTemplateColumns: '84px minmax(0, 1fr)', breakInside: 'avoid', alignItems: 'start' }}>
          <span style={{ color: 'var(--o-ink3)', fontVariantNumeric: 'tabular-nums' }}>{d}</span>
          <span><b>{t}</b><br /><small style={{ color: 'var(--o-ink3)' }}>{w}</small></span>
        </div>
      ))}</div>
    </section>
  );
}

const LANDINGS: [string, string, string, string, number, string][] = [
  ['Apollo 11', '20 Jul 1969', 'Sea of Tranquility', 'Neil Armstrong, Buzz Aldrin', 1, 'Michael Collins'],
  ['Apollo 12', '19 Nov 1969', 'Ocean of Storms', 'Pete Conrad, Alan Bean', 2, 'Richard Gordon'],
  ['Apollo 14', '5 Feb 1971', 'Fra Mauro', 'Alan Shepard, Edgar Mitchell', 2, 'Stuart Roosa'],
  ['Apollo 15', '30 Jul 1971', 'Hadley Rille', 'David Scott, James Irwin', 3, 'Alfred Worden'],
  ['Apollo 16', '21 Apr 1972', 'Descartes Highlands', 'John Young, Charles Duke', 3, 'Ken Mattingly'],
  ['Apollo 17', '11 Dec 1972', 'Taurus–Littrow', 'Gene Cernan, Harrison Schmitt', 3, 'Ronald Evans'],
];

export function HistoryScreen({ h }: { h: SpaceHistory | null }) {
  if (!h) return <section className="ocard"><p className="dek">Loading the history…</p></section>;
  const who = tally(h.crewed.map(whose)), decade = tally(h.crewed.map(f => `${Math.floor(yearOf(f) / 10) * 10}s`)).sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <>
      <CrewedByYear h={h} full height={240} head={<><h2>Crewed launches, year by year</h2><p className="dek">{h.crewed.length} launches with people aboard since 1961, including the suborbital flights that crossed 80 km (X-15, SpaceShipOne and Two, New Shepard).</p></>} />
      <section className="ocard"><h2>By country</h2><Rank first="170px" rows={who.map(([k, v]) => { const w = WHO.find(x => x.k === k)!; return { k, label: w.label.replace('United States · ', 'US · ').replace('NASA and the Air Force', 'NASA, Air Force'), v, color: w.color, title: w.label }; })} />
        <h2 style={{ marginTop: 16 }}>By decade</h2><Rank first="60px" color="var(--oc-spa)" rows={decade.map(([k, v]) => ({ k, label: k, v }))} /></section>
      <section className="ocard"><h2>By spacecraft</h2><Rank first="120px" shown={10} rows={tally(h.crewed.map(craft)).map(([k, v]) => ({ k, label: k, v, color: CRAFT_INK[k] ?? WHO[1].color }))} /></section>
      <SpacexYears h={h} head={<><h2>SpaceX launches per year</h2><p className="dek">All launches, with and without a crew.</p></>} />
      <Milestones head={<h2>Milestones</h2>} />
      <section className="ocard" data-full>
        <h2>On the Moon</h2>
        <p className="dek">Six landings and twelve people, in three and a half years.</p>
        <div style={{ overflowX: 'auto' }}><table className="otable">
          <thead><tr><th>Mission</th><th>Landed</th><th>Where</th><th>On the surface</th><th className="n">Moonwalks</th><th>In orbit</th></tr></thead>
          <tbody>{LANDINGS.map(([m, d, w, c, n, o]) => <tr key={m}><td><b>{m}</b></td><td>{d}</td><td>{w}</td><td>{c}</td><td className="n">{n}</td><td>{o}</td></tr>)}</tbody>
        </table></div>
        <Src>Launches from Launch Library; milestones and landings from NASA's records (UTC dates).</Src>
      </section>
    </>
  );
}
