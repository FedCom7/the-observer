// Olympic screens beyond Now: where Italy is strong, Italy at every Games, the all-time
// medal table and how the Games work. Data: olympics-history.json (Wikipedia).
import { useEffect, useState, type ReactNode } from 'react';
import { Src, cut, flow, ink3, num } from '../components/cards';
import { Score } from '../components/common';
import { Chips } from '../components/tabs';
import { getJSON } from '../core/fetcher';
import { NOC } from '../sources/olympics';

export const OLY_TABS = [['home', 'Home'], ['now', 'Next Games'], ['power', 'Power'], ['italy', 'Italy at the Games'], ['history', 'All-time'], ['how', 'How it works']] as const;
export type OlyTab = typeof OLY_TABS[number][0];

type Medals = { gold: number; silver: number; bronze: number; total?: number };
type ItalyGames = { year: number; athletes: number; rank: number | null; host: boolean } & Medals;
export interface OlyHistory {
  updated: string;
  italy: { summer: ItalyGames[]; winter: ItalyGames[]; summerSports: ({ sport: string } & Medals)[]; winterSports: ({ sport: string } & Medals)[] } | null;
  allTime: { code: string; summer: { games: number } & Medals; winter: { games: number } & Medals; total: Medals }[];
}
export function useOlyHistory(enabled = true) {
  const [d, setD] = useState<OlyHistory | null>(null);
  useEffect(() => { if (!enabled) return; let on = true; getJSON<OlyHistory>(`${import.meta.env.BASE_URL}data/olympics-history.json`, 60 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, [enabled]);
  return d;
}

export const MEDAL = { gold: '#d4a62a', silver: '#a7adb4', bronze: '#b4744a' };
const AZZURRO = '#3f8fe0';
export const tot = (m: Medals) => m.total ?? m.gold + m.silver + m.bronze;
export const byGold = (a: Medals, b: Medals) => b.gold - a.gold || tot(b) - tot(a);

const HOSTS: Record<'summer' | 'winter', Record<number, string>> = {
  summer: { 1896: 'Athens', 1900: 'Paris', 1904: 'St. Louis', 1908: 'London', 1912: 'Stockholm', 1920: 'Antwerp', 1924: 'Paris', 1928: 'Amsterdam', 1932: 'Los Angeles', 1936: 'Berlin', 1948: 'London', 1952: 'Helsinki', 1956: 'Melbourne', 1960: 'Rome', 1964: 'Tokyo', 1968: 'Mexico City', 1972: 'Munich', 1976: 'Montreal', 1980: 'Moscow', 1984: 'Los Angeles', 1988: 'Seoul', 1992: 'Barcelona', 1996: 'Atlanta', 2000: 'Sydney', 2004: 'Athens', 2008: 'Beijing', 2012: 'London', 2016: 'Rio de Janeiro', 2020: 'Tokyo', 2024: 'Paris', 2028: 'Los Angeles' },
  winter: { 1924: 'Chamonix', 1928: 'St. Moritz', 1932: 'Lake Placid', 1936: 'Garmisch', 1948: 'St. Moritz', 1952: 'Oslo', 1956: 'Cortina', 1960: 'Squaw Valley', 1964: 'Innsbruck', 1968: 'Grenoble', 1972: 'Sapporo', 1976: 'Innsbruck', 1980: 'Lake Placid', 1984: 'Sarajevo', 1988: 'Calgary', 1992: 'Albertville', 1994: 'Lillehammer', 1998: 'Nagano', 2002: 'Salt Lake City', 2006: 'Turin', 2010: 'Vancouver', 2014: 'Sochi', 2018: 'PyeongChang', 2022: 'Beijing', 2026: 'Milan Cortina', 2030: 'French Alps' },
};
export const hostOf = (season: 'summer' | 'winter', year: number) => HOSTS[season][year] ?? '';

export function Stack({ m, max, h = 12 }: { m: Medals; max: number; h?: number }) {
  return <span style={{ display: 'flex', height: h, width: `${(tot(m) / (max || 1)) * 100}%`, borderRadius: 2, overflow: 'hidden' }}><span style={{ flex: m.gold, background: MEDAL.gold }} /><span style={{ flex: m.silver, background: MEDAL.silver }} /><span style={{ flex: m.bronze, background: MEDAL.bronze }} /></span>;
}
export const MedalLegend = () => <div className="olegend" style={{ marginTop: 8 }}>{(['gold', 'silver', 'bronze'] as const).map(k => <span key={k}><i style={{ background: MEDAL[k] }} />{k[0].toUpperCase() + k.slice(1)}</span>)}</div>;
/** Rows of name, stacked bar and medals; those past `shown` only if the card has room. */
export function MedalRows({ rows, shown = rows.length, first = '130px', me }: { rows: ({ k: string; label: ReactNode } & Medals)[]; shown?: number; first?: string; me?: string }) {
  const max = Math.max(1, ...rows.map(tot));
  return <>{rows.map((r, i) => (
    <div key={r.k} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: `minmax(0, ${first}) minmax(0, 1fr) 118px`, gap: 8, alignItems: 'center', fontSize: 13, padding: '3px 0', breakInside: 'avoid', fontWeight: r.k === me ? 700 : 400 }}>
      <span style={{ ...cut, color: r.k === me ? AZZURRO : undefined }}>{r.label}</span><Stack m={r} max={max} />
      <span style={{ ...num, color: 'var(--o-ink2)', whiteSpace: 'nowrap' }}><b style={{ color: 'var(--o-ink)' }}>{r.gold}</b> · {r.silver} · {r.bronze}</span>
    </div>
  ))}</>;
}

/** Medals at every edition, stacked by colour; the Games at home framed in blue. */
export function ItalyBars({ games, season, height = 190 }: { games: ItalyGames[]; season: 'summer' | 'winter'; height?: number }) {
  const max = Math.max(1, ...games.map(tot));
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 'min(4px, 0.5vw)', height: height + 20 }}>
      {games.map(g => (
        <div key={g.year} title={`${hostOf(season, g.year)} ${g.year}: ${g.gold} gold, ${g.silver} silver, ${g.bronze} bronze · ${g.athletes} athletes${g.rank ? ` · place in the table: ${g.rank}` : ''}`} style={{ flex: '1 1 0', minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', textAlign: 'center', fontSize: 'clamp(7px, 0.7vw, 10.5px)' }}>
          <b>{tot(g) || ''}</b>
          <span style={{ height: `${(tot(g) / max) * 78}%`, display: 'flex', flexDirection: 'column', borderRadius: 2, outline: g.host ? `2px solid ${AZZURRO}` : undefined }}><span style={{ flex: g.gold, background: MEDAL.gold }} /><span style={{ flex: g.silver, background: MEDAL.silver }} /><span style={{ flex: g.bronze, background: MEDAL.bronze }} /></span>
          <span style={{ ...ink3, paddingTop: 4 }}>’{String(g.year).slice(2)}</span>
        </div>
      ))}
    </div>
  );
}

const SEASONS = [{ k: 'summer', label: 'Summer' }, { k: 'winter', label: 'Winter' }] as const;

export function PowerScreen({ h }: { h: OlyHistory }) {
  const it = h.italy;
  if (!it) return null;
  return (
    <>
      {SEASONS.map(({ k, label }) => {
        const sports = [...(k === 'summer' ? it.summerSports : it.winterSports)].sort(byGold), last3 = it[k].slice(-3);
        return (
          <section key={k} className="ocard" data-full>
            <h2>Where Italy is strong: {label} Games</h2>
            <p className="dek">Every Olympic medal Italy has won, sport by sport: golds, silvers, bronzes. The last three Games: {last3.map(g => `${hostOf(k, g.year)} ${g.year}, ${tot(g)} medals (${g.gold} gold)`).join('; ')}.</p>
            {sports.length ? <div style={flow(440)}><MedalRows first="170px" rows={sports.map(x => ({ k: x.sport, label: x.sport, ...x }))} /></div> : <p className="dek">Not available at the moment.</p>}
            <MedalLegend />
            <Src>Source: Wikipedia, Italy at the Olympics</Src>
          </section>
        );
      })}
    </>
  );
}

export function ItalyScreen({ h }: { h: OlyHistory }) {
  const it = h.italy;
  if (!it) return null;
  return (
    <>
      {SEASONS.map(({ k, label }) => {
        const games = it[k], best = [...games].sort(byGold)[0];
        return (
          <section key={k} className="ocard" data-full>
            <h2>Italy at every {label} Games</h2>
            <p className="dek">Medals at every edition; framed in blue when Italy was the host. The most golds: {best ? `${best.gold} in ${hostOf(k, best.year)} ${best.year}` : '–'}.</p>
            <ItalyBars games={games} season={k} />
            <MedalLegend />
          </section>
        );
      })}
      <section className="ocard" data-full>
        <h2>The numbers of every Games</h2>
        <div className="tm-pair">
          {SEASONS.map(({ k, label }) => (
            <table key={k} className="otable" style={{ fontSize: 12.5 }}><thead><tr><th>{label}</th><th className="n">Athletes</th><th className="n">G</th><th className="n">S</th><th className="n">B</th><th className="n">Total</th><th className="n">Rank</th></tr></thead>
              <tbody>{[...it[k]].reverse().map(g => <tr key={g.year} className={g.host ? 'me' : ''}><td>{hostOf(k, g.year)} {g.year}{g.host ? ' (host)' : ''}</td><td className="n">{g.athletes}</td><td className="n">{g.gold}</td><td className="n">{g.silver}</td><td className="n">{g.bronze}</td><td className="n"><b>{tot(g)}</b></td><td className="n">{g.rank ?? '–'}</td></tr>)}</tbody></table>
          ))}
        </div>
        <Src>Source: Wikipedia, Italy at the Olympics</Src>
      </section>
    </>
  );
}

export function HistoryScreen({ h }: { h: OlyHistory }) {
  const [season, setSeason] = useState<'summer' | 'winter' | 'total'>('total');
  const all = [...h.allTime].sort((a, b) => byGold(a[season], b[season])), i = all.findIndex(r => r.code === 'ITA');
  return (
    <section className="ocard" data-full>
      <h2>The all-time medal table</h2>
      <Chips label="Games" items={[{ k: 'total', label: 'All Games' }, { k: 'summer', label: 'Summer' }, { k: 'winter', label: 'Winter' }]} value={season} set={setSeason} />
      <p className="dek">Ranked by gold medals, as the official tables are; the nations of the past stand on their own (Soviet Union, East and West Germany). Italy is number {i + 1}.</p>
      <Score as="div"><div style={{ columns: '3 340px', columnGap: 30 }}>
        <MedalRows first="150px" me="ITA" rows={all.slice(0, 45).map((r, n) => ({ k: r.code, label: `${n + 1}. ${NOC[r.code] ?? r.code}`, ...r[season] }))} />
      </div></Score>
      <MedalLegend />
      <Src>Source: Wikipedia, All-time Olympic Games medal table</Src>
    </section>
  );
}

export function HowScreen() {
  const P = ({ children }: { children: ReactNode }) => <p style={{ margin: '0 0 10px', lineHeight: 1.55, fontSize: 14 }}>{children}</p>;
  return (
    <section className="ocard" data-full>
      <div className="tm-pair">
        <div>
          <h2>Los Angeles 2028</h2>
          <P>The third Games in Los Angeles (after 1932 and 1984), 14–30 July 2028. New or returning sports: <b>flag football</b>, <b>cricket</b> (T20), <b>lacrosse</b> (sixes), <b>squash</b>, and <b>baseball and softball</b>; breaking leaves the programme.</P>
          <P><b>Qualification</b> is sport by sport: world championships, continental events, rankings and qualifying tournaments in 2027 and the first half of 2028 hand out places to each national committee, which then names the athletes.</P>
        </div>
        <div>
          <h2>French Alps 2030</h2>
          <P>The Winter Games return to France (after Chamonix 1924, Grenoble 1968 and Albertville 1992), 1–17 February 2030, spread over the Alps, with the ice events on the coast in Nice.</P>
          <P><b>The medal table</b> ranks nations by golds, then silvers, then bronzes; the Italy screen shows every edition, with the home Games framed.</P>
        </div>
      </div>
    </section>
  );
}
