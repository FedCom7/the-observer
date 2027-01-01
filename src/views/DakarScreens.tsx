// Dakar screens beyond the home: the last edition stage by stage, the manufacturers, the
// route on small maps, the history and the rules.
// Data: dakar.json (route, rankings with every stage) and dakar-season.json (winners since 1979).
import { geoBounds, geoMercator, geoPath } from 'd3-geo';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { onColor } from '../components/cards';
import { useWidth } from '../components/charts';
import { evenGrid } from '../components/evenGrid';
import { Score } from '../components/common';
import { Chips } from '../components/tabs';
import { useCountries } from '../components/Theatre';
import { getJSON } from '../core/fetcher';
import { useData } from '../core/store';
import { dayShort } from '../core/time';
import { racing, type DakarData, type DakarEvolution, type DakarRankings, type DakarRow, type DakarStage } from '../sources/dakar';
import { TRACKS } from '../sources/dakarTrack';

export const DAKAR_TABS = [['home', 'Home'], ['now', 'This edition'], ['power', 'Manufacturers'], ['route', 'Route'], ['history', 'History'], ['how', 'How it works']] as const;
export type DakarTab = typeof DAKAR_TABS[number][0];

interface Winner { name: string | null; nation: string | null; make: string | null }
export interface DakarSeason { updated: string; winners: { year: number; cancelled?: boolean; route?: string; car?: Winner; bike?: Winner; truck?: Winner | null }[] }
export function useDakarSeason(enabled = true) {
  const [d, setD] = useState<DakarSeason | null>(null);
  useEffect(() => { if (!enabled) return; let on = true; getJSON<DakarSeason>(`${import.meta.env.BASE_URL}data/dakar-season.json`, 60 * 60e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, [enabled]);
  return d;
}

const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
// One colour per make, close to its own and readable on dark and light
export const MAKES: Record<string, string> = { Toyota: '#ee7c8b', Dacia: '#1f9d84', Ford: '#4a6fc4', Mini: '#9aa1ab', Peugeot: '#9dbf3b', Mitsubishi: '#dc2626', Volkswagen: '#2fb4e8', Audi: '#d9a02b', Citroën: '#c77d33', Porsche: '#7d8590', Schlesser: '#7a6be0', 'Range Rover': '#2f8f5b', Renault: '#e3bd1c', KTM: '#ff7a1a', Honda: '#dc2626', Yamaha: '#4a6fc4', BMW: '#2fb4e8', Cagiva: '#7a6be0', Hero: '#ee7c8b', Husqvarna: '#9aa1ab', 'Gas Gas': '#e3bd1c', Kamaz: '#3f86e6', Iveco: '#1f9d84', Tatra: '#c9a227', 'Mercedes-Benz': '#9aa1ab', Perlini: '#dc2626', DAF: '#ff7a1a', 'Can-Am': '#c9a227', Polaris: '#5b7fd6', Defender: '#2f8f5b' };
export const ink = (m: string | null | undefined) => (m && MAKES[m]) || 'var(--o-other)';
/** Black or white, whichever reads better on a make's colour. */
const onMake = (m: string | null | undefined) => onColor(ink(m));
const title = (s: string) => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
/** The make from the team name in the official classification ("RED BULL KTM FACTORY RACING" → KTM); else the team. */
export const makeOfTeam = (t: string) => Object.keys(MAKES).find(m => t.toUpperCase().includes(m.toUpperCase()))
  ?? (/\bX-RAID\b/i.test(t) ? 'Mini' : /SANDRIDER/i.test(t) ? 'Dacia' : /HILUX|GAZOO|LAND CRUISER/i.test(t) ? 'Toyota' : /RAPTOR/i.test(t) ? 'Ford' : /RZR/i.test(t) ? 'Polaris' : /DE ROOY/i.test(t) ? 'Iveco' : title(t).slice(0, 22));

/** The organiser's categories, the main ones first. */
export const CAT_ORDER = ['Bikes', 'Cars', 'Trucks', 'Challenger', 'SSV', 'Stock', 'Quads', 'Classic', 'Future Mission'];
export const byCat = (a: string, b: string) => (CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99);

/** Gap as the organiser writes it (+1h 05' 12") in seconds. */
export const secs = (g: string) => {
  const m = g.match(/(?:(\d+)h\s*)?(\d+)'\s*(\d+)"/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
};
export const gapText = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = Math.round(s % 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : m ? `${m} min ${String(x).padStart(2, '0')} s` : `${x} s`;
};
const clock = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}' ${String(s % 60).padStart(2, '0')}"`; };
const stageName = (n: number) => (n === 0 ? 'Prologue' : `Stage ${n}`);
const stageCode = (n: number) => (n === 0 ? 'P' : String(n));
const Bar = ({ m }: { m: string }) => <span style={{ display: 'inline-block', width: 4, height: 12, background: ink(m), marginRight: 6, verticalAlign: -1, borderRadius: 1 }} />;
/** Categories timed to the second (the Classic is a regularity contest, its gaps are all zero). */
const timed = (r: DakarRankings) => Object.keys(r.general).filter(c => (r.general[c] ?? []).some(x => secs(x.gap) > 0)).sort(byCat);

/** Who is who in the stage-by-stage data. */
const who = (ev: DakarEvolution, cat: string, bib: number) => {
  const [crew = `#${bib}`, nation = '', team = ''] = ev.bibs[`${cat}:${bib}`] ?? [];
  return { crew, first: crew.split(' / ')[0], nation, team, make: makeOfTeam(team) };
};

// ---------------------------------------------------------------- Last edition

export function ResultsScreen({ dk }: { dk: DakarData }) {
  const r = dk.rankings;
  const cats = r ? Object.keys(r.general).sort(byCat) : [];
  const [cat, setCat] = useState(cats.includes('Cars') ? 'Cars' : cats[0] ?? '');
  if (!r) return null;
  const live = r.edition === dk.edition;
  const g = r.general[cat] ?? [];
  const ev = r.evolution;
  const isTimed = timed(r).includes(cat);
  return (
    <>
      <section className="ocard" data-full>
        <h2>Dakar {r.edition}{live ? `, after ${stageName(r.stage).toLowerCase()}` : ': how the race was won'}</h2>
        <Chips label="Category" items={cats.map(c => ({ k: c, label: c }))} value={cat} set={setCat} />
        {!live && <p className="dek">The {dk.edition} standings replace these once the rally starts.</p>}
        {isTimed ? <div className="tm-pair">
          <div>{ev ? <GapStory ev={ev} cat={cat} live={live} /> : <p className="dek">The stage-by-stage data is not available.</p>}</div>
          <GapBars rows={g} live={live} />
        </div> : <p className="dek">The {cat} category is decided on regularity points rather than time, so there are no gaps to chart.</p>}
      </section>
      {ev && isTimed && <LeadersAndWinners ev={ev} cat={cat} />}
      <section className="ocard" data-full>
        <h2>{live ? `General classification after ${stageName(r.stage).toLowerCase()}` : 'The final classification'} · {cat}</h2>
        <p className="dek">Time is the total of every special stage plus penalties; the gap is to the {live ? 'leader' : 'winner'}.</p>
        <div style={{ overflowX: 'auto' }}>
          <table className="otable" style={{ fontSize: 12.5 }}>
            <thead><tr><th className="n">Pos</th><th className="n">Bib</th><th>Crew</th><th>Team</th><th className="n">Time</th><th className="n">Gap</th><th className="n">Penalty</th></tr></thead>
            <tbody>{g.map(x => <tr key={x.bib}><td className="n">{x.pos}</td><td className="n">{x.bib}</td><td><Score>{x.crew.join(' / ')}</Score> <small style={{ color: 'var(--o-ink3)' }}>{x.nation}</small></td><td><Bar m={makeOfTeam(x.team)} />{x.team}</td><td className="n" style={{ whiteSpace: 'nowrap' }}><Score>{x.time}</Score></td><td className="n" style={{ whiteSpace: 'nowrap' }}><Score>{x.gap}</Score></td><td className="n" style={{ whiteSpace: 'nowrap' }}>{x.penalty}</td></tr>)}</tbody>
          </table>
        </div>
        <Src>Source: dakar.com official rankings</Src>
      </section>
    </>
  );
}

/** The general classification as gaps to the leader, each bar in its make's colour. */
function GapBars({ rows, live }: { rows: DakarRow[]; live: boolean }) {
  const max = Math.max(1, ...rows.map(x => secs(x.gap))), makes = [...new Set(rows.map(x => makeOfTeam(x.team)))];
  return (
    <div>
      <p className="dek">Gap to the {live ? 'leader' : 'winner'} of the first ten, in the colour of the make.</p>
      <div className="dk-gaps">
        {rows.map(x => {
          const g = secs(x.gap), m = makeOfTeam(x.team);
          return (
            <div key={x.bib} style={{ padding: '5px 0' }}>
              <span className="p">{x.pos}</span>
              <span className="n"><Score as="b">{x.crew[0]}</Score> <small>{x.nation}</small></span>
              <span className="g">
                {x.pos === 1 ? <Score className="w">{x.time} <small>{live ? 'leader' : 'winner'}</small></Score> : <>
                  <Score className="t"><i style={{ width: `${(g / max) * 100}%`, background: ink(m) }} /></Score>
                  <Score className="v">+{gapText(g)}</Score>
                </>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="olegend">{makes.map(m => <span key={m}><i style={{ background: ink(m), height: 10 }} />{m}</span>)}</div>
      <Src>Source: dakar.com official rankings</Src>
    </div>
  );
}

const PALETTE = ['var(--o-s1)', 'var(--o-s2)', 'var(--o-s3)', 'var(--o-s4)', 'var(--oc-cul)', 'var(--oc-int)'];

/** The final (or current) top six, their gap to the leader after every stage. */
function GapStory({ ev, cat, live }: { ev: DakarEvolution; cat: string; live: boolean }) {
  const st = ev.stages.filter(s => s.cats[cat]?.top.length);
  const last = st[st.length - 1]?.cats[cat];
  if (!last) return null;
  const bibs = last.top.slice(0, 6).map(t => t[0]);
  const series = bibs.map((b, i) => ({
    name: who(ev, cat, b).first, color: PALETTE[i],
    values: st.map(s => {
      const top = s.cats[cat].top, me = top.find(t => t[0] === b), lead = top[0]?.[1];
      return me?.[1] != null && lead != null ? (me[1] - lead) / 60000 : null;
    }),
  }));
  return (
    <>
      <p className="dek">Minutes behind the {live ? 'leader' : 'leader of the moment'} after each stage, for the {live ? 'current' : 'final'} top six. A line at the top is a car or bike in front; gaps only show while the crew is inside the top fifteen.</p>
      <GapLines steps={st.map(s => stageCode(s.stage))} series={series} />
      <Src>Source: dakar.com, general classification after each stage</Src>
    </>
  );
}

/** Lines of the gap to the leader, the leader along the top edge. */
function GapLines({ steps, series }: { steps: string[]; series: { name: string; color: string; values: (number | null)[] }[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 290, l = 44, r = 130, t = 14, b = 24, n = steps.length;
  const max = Math.max(1, ...series.flatMap(s => s.values.filter((v): v is number => v != null)));
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 300, 600].find(s => max / s <= 6) ?? 600;
  const hi = Math.ceil(max / step) * step;
  const x = (i: number) => l + (i / Math.max(1, n - 1)) * (W - l - r);
  const y = (v: number) => t + (v / hi) * (H - t - b);
  const fmt = (v: number) => (v >= 60 ? `${Math.floor(v / 60)}h${v % 60 ? String(Math.round(v % 60)).padStart(2, '0') : ''}` : `${Math.round(v)}′`);
  const ends = series.map(s => { const i = s.values.reduce<number>((a, v, k) => (v != null ? k : a), -1); return { s, i, yy: i >= 0 ? y(s.values[i]!) : 0 }; }).filter(e => e.i >= 0).sort((a, b2) => a.yy - b2.yy);
  for (let k = 1; k < ends.length; k++) if (ends[k].yy - ends[k - 1].yy < 13) ends[k].yy = ends[k - 1].yy + 13;
  return (
    <div ref={ref} className="ochart">
      <Score as="div">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Gap to the leader after each stage">
          {Array.from({ length: hi / step + 1 }, (_, k) => k * step).map(v => <g key={v}><line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke="var(--o-grid)" /><text x={l - 6} y={y(v) + 4} textAnchor="end">{v === 0 ? 'Lead' : fmt(v)}</text></g>)}
          {steps.map((s, i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle">{s}</text>)}
          {series.map(s => {
            let d = '', pen = false;
            s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i)},${y(v)} `; pen = true; });
            return <g key={s.name}>
              <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) => v != null && <circle key={i} cx={x(i)} cy={y(v)} r={2.4} fill={s.color}><title>{`${s.name}, after ${steps[i] === 'P' ? 'the prologue' : `stage ${steps[i]}`}: ${v === 0 ? 'leader' : `+${gapText(v * 60)}`}`}</title></circle>)}
            </g>;
          })}
          {ends.map(({ s, i, yy }) => <text key={s.name} className="lbl" x={W - r + 8} y={yy + 4} style={{ fontSize: 11.5, fill: s.color }}>{s.name} <tspan style={{ fill: 'var(--o-ink3)', fontWeight: 400 }}>{s.values[i] ? `+${fmt(s.values[i]!)}` : 'leads'}</tspan></text>)}
        </svg>
      </Score>
    </div>
  );
}

/** Who led after each stage, and who won each stage. */
function LeadersAndWinners({ ev, cat }: { ev: DakarEvolution; cat: string }) {
  const st = ev.stages.filter(s => s.cats[cat]?.top.length);
  // Spells in the lead: the same leader on consecutive stages
  const spells: { bib: number; from: number; to: number }[] = [];
  for (const s of st) {
    const b = s.cats[cat].top[0][0], o = spells[spells.length - 1];
    if (o && o.bib === b) o.to = s.stage; else spells.push({ bib: b, from: s.stage, to: s.stage });
  }
  const wins = Object.entries(st.reduce<Record<number, number>>((a, s) => { const w = s.cats[cat].podium[0]?.[0]; if (w != null) a[w] = (a[w] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  return (
    <section className="ocard" data-full>
      <div className="tm-pair" style={{ gap: 28 }}>
      <div>
        <h2>In the lead · {cat}</h2>
        <p className="dek">The leader of the general after each stage, in the make's colour.</p>
        <Score as="div"><div className="dk-tiles" style={{ gridTemplateColumns: `repeat(${st.length}, minmax(0, 1fr))` }}>
          {st.map(s => { const w = who(ev, cat, s.cats[cat].top[0][0]); return <span key={s.stage} title={`${stageName(s.stage)}: ${w.crew}`} style={{ background: ink(w.make), color: onMake(w.make), height: 26, fontSize: 10 }}>{stageCode(s.stage)}</span>; })}
        </div></Score>
        <div className="dk-spells">
          {spells.map((x, i) => { const w = who(ev, cat, x.bib); return <div key={i}><Bar m={w.make} /><Score as="b">{w.crew}</Score> <small>{w.nation} · {w.make}</small><span>{x.from === x.to ? `after ${stageName(x.from).toLowerCase()}` : `${stageCode(x.from)}–${x.to}`}</span></div>; })}
        </div>
        {wins.length > 0 && <>
          <div className="lab" style={{ marginTop: 14 }}>Stage wins</div>
          {wins.slice(0, 8).map(([b, n]) => { const w = who(ev, cat, Number(b)); return <div key={b} className="dk-hbar"><span><Score>{w.first}</Score></span><span><i style={{ width: `${(n / wins[0][1]) * 100}%`, background: ink(w.make) }} /></span><b>{n}</b></div>; })}
        </>}
      </div>
      <div>
        <h2>Stage by stage · {cat}</h2>
        <div style={{ overflowX: 'auto' }}><table className="otable" style={{ fontSize: 12 }}>
          <thead><tr><th>Stage</th><th>Winner</th><th className="n">Time</th><th className="n">Margin</th><th>Leader after</th></tr></thead>
          <tbody>{st.map(s => {
            const [a, b] = s.cats[cat].podium, w = a && who(ev, cat, a[0]), l = who(ev, cat, s.cats[cat].top[0][0]);
            return <tr key={s.stage}><td>{stageCode(s.stage)}</td><td>{w ? <><Bar m={w.make} /><Score>{w.first}</Score></> : '–'}</td><td className="n"><Score>{a?.[1] != null ? clock(a[1]) : ''}</Score></td><td className="n"><Score>{a?.[1] != null && b?.[1] != null ? gapText((b[1] - a[1]) / 1000) : ''}</Score></td><td><Score>{l.first}</Score></td></tr>;
          })}</tbody>
        </table></div>
      </div>
      </div>
      <Src>Source: dakar.com</Src>
    </section>
  );
}

/** How many vehicles were still classified after each stage, per category. */
export function Attrition({ ev, edition }: { ev: DakarEvolution; edition: number | null }) {
  const cats = [...new Set(ev.stages.flatMap(s => Object.keys(s.cats)))].sort(byCat);
  return (
    <section className="ocard">
      <h2>Still in the race, {edition}</h2>
      <p className="dek">Crews classified at the first stage of their category and at the end: the rest retired, were excluded or ran out of time.</p>
      {cats.map(c => {
        const seen = ev.stages.filter(s => s.cats[c]);
        const a = seen[0]?.cats[c].n ?? 0, b = seen[seen.length - 1]?.cats[c].n ?? 0;
        return (
          <div key={c} className="dk-att">
            <span>{c}</span>
            <span className="t"><i style={{ width: '100%' }} /><i style={{ width: `${(b / (a || 1)) * 100}%` }} /></span>
            <small><b>{b}</b> of {a} · {Math.round((b / (a || 1)) * 100)}%</small>
          </div>
        );
      })}
      <Src>Source: dakar.com, rankings after each stage</Src>
    </section>
  );
}

// ---------------------------------------------------------------- Manufacturers

type Kind = 'car' | 'bike' | 'truck';
const KINDS: Kind[] = ['car', 'bike', 'truck'], LABEL = { car: 'Cars', bike: 'Bikes', truck: 'Trucks' } as const;
const run = (s: DakarSeason, k: Kind) => s.winners.filter(x => !x.cancelled && x[k]?.name);
const tally = (xs: (string | null | undefined)[]) => Object.entries(xs.reduce<Record<string, number>>((a, k) => { if (k) a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
const Bars = ({ rows, shown, make }: { rows: [string, number][]; shown: number; make?: (k: string) => string | null | undefined }) => <>{rows.map(([k, n], i) => <div key={k} data-more={i >= shown || undefined} className="dk-hbar"><span>{k}</span><span><i style={{ width: `${(n / rows[0][1]) * 100}%`, background: make ? ink(make(k)) : 'var(--o-s4)' }} /></span><b>{n}</b></div>)}</>;

/** Most wins by make, or by crew in the colour of the make they won most with. */
export function DakarTally({ s, k, by, head, shown, since }: { s: DakarSeason; k: Kind; by: 'make' | 'name' | 'nation'; head: ReactNode; shown: number; since?: number }) {
  const w = run(s, k).filter(x => !since || x.year >= since);
  return <section className="ocard">{head}<Bars shown={shown} rows={tally(w.map(x => x[k]?.[by])).slice(0, 16)} make={by === 'nation' ? undefined : n => (by === 'make' ? n : tally(w.filter(x => x[k]?.name === n).map(x => x[k]?.make))[0]?.[0])} /><Src>Source: Wikipedia, Dakar Rally</Src></section>;
}

export function LastWinners({ s, head, shown }: { s: DakarSeason; head: ReactNode; shown: number }) {
  return (
    <section className="ocard">
      {head}
      {[...s.winners].reverse().filter(x => x.car?.name).slice(0, 14).map((x, i) => <div key={x.year} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', gap: 8, padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13, alignItems: 'center' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{x.year}</b><span>{KINDS.filter(k => x[k]?.name).map(k => <span key={k} style={{ display: 'block' }}><Bar m={x[k]?.make ?? ''} />{x[k]!.name} <small style={{ color: 'var(--o-ink3)' }}>{LABEL[k].toLowerCase()} · {x[k]!.make}</small></span>)}</span></div>)}
      <Src>Source: Wikipedia, Dakar Rally</Src>
    </section>
  );
}

/** The winning make of every edition, one square a year. */
export function MakesCard({ s, head, since = 1979, full }: { s: DakarSeason; head: ReactNode; since?: number; full?: boolean }) {
  const years = s.winners.filter(x => x.year >= since);
  return (
    <section className="ocard" data-full={full || undefined}>
      {head}
      <p className="dek">Every edition since {since}, one square per year in the winner's colour.</p>
      {KINDS.map(k => (
        <div key={k} style={{ marginBottom: 10 }}>
          <div className="lab">{LABEL[k]}</div>
          <div className="dk-tiles" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${full ? 22 : 14}px, 1fr))` }}>
            {years.map(x => <span key={x.year} title={`${x.year}: ${x.cancelled ? 'cancelled' : `${x[k]?.make ?? 'not held'} · ${x[k]?.name ?? ''}`}`} style={{ background: x[k]?.make ? ink(x[k]?.make) : 'transparent', color: x[k]?.make ? onMake(x[k]?.make) : 'var(--o-ink3)', border: x[k]?.make ? 0 : '1px dashed var(--o-line)' }}>{String(x.year).slice(2)}</span>)}
          </div>
          <div className="olegend">{tally(run(s, k).filter(x => x.year >= since).map(x => x[k]?.make)).slice(0, full ? 12 : 4).map(([m, n]) => <span key={m}><i style={{ background: ink(m), height: 10 }} />{m} {n}</span>)}</div>
        </div>
      ))}
      <Src>Dashed: cancelled or not held. Source: Wikipedia, Dakar Rally</Src>
    </section>
  );
}

export function PowerScreen({ dk, s }: { dk: DakarData; s: DakarSeason }) {
  const r = dk.rankings;
  const [cat, setCat] = useState<Kind>('car');
  const label = LABEL[cat], top = r?.general[label] ?? [], ev = r?.evolution;
  const byMake = Object.entries(top.reduce<Record<string, number[]>>((a, x) => { const m = makeOfTeam(x.team); (a[m] ??= []).push(x.pos); return a; }, {})).sort((a, b) => Math.min(...a[1]) - Math.min(...b[1]));
  const stageWins = ev ? tally(ev.stages.map(x => { const p = x.cats[label]?.podium[0]; return p ? who(ev, label, p[0]).make : null; })) : [];
  const led = ev ? tally(ev.stages.map(x => { const p = x.cats[label]?.top[0]; return p ? who(ev, label, p[0]).make : null; })) : [];
  const last = s.winners.at(-1)?.year ?? 2026;
  const Placed = ({ m, ps }: { m: string; ps: number[] }) => <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 110px) minmax(0, 1fr)', gap: 8, alignItems: 'center', fontSize: 12.5, margin: '4px 0' }}><span>{m}</span><span style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 3 }}>{Array.from({ length: 10 }, (_, i) => <span key={i} style={{ height: 18, borderRadius: 3, background: ps.includes(i + 1) ? ink(m) : 'var(--o-grid)', color: onMake(m), fontSize: 10, display: 'grid', placeItems: 'center' }}>{ps.includes(i + 1) ? i + 1 : ''}</span>)}</span></div>;
  return (
    <>
      <section className="ocard" data-full>
        <h2>The manufacturers</h2>
        <Chips label="Category" items={KINDS.map(k => ({ k, label: LABEL[k] }))} value={cat} set={setCat} />
      </section>
      {top.length > 0 && <section className="ocard"><h2>The top ten of {r?.edition}, by make</h2><div>{byMake.map(([m, ps]) => <Placed key={m} m={m} ps={ps} />)}</div><Src>Finishing positions. Source: dakar.com</Src></section>}
      {stageWins.length > 0 && <section className="ocard"><h2>Stage wins in {r?.edition}</h2><Bars rows={stageWins} shown={12} make={m => m} /><Src>Prologue included. Source: dakar.com</Src></section>}
      {led.length > 0 && <section className="ocard"><h2>Stages ended in the lead, {r?.edition}</h2><Bars rows={led} shown={12} make={m => m} /><Src>Source: dakar.com</Src></section>}
      <DakarTally s={s} k={cat} by="make" shown={10} head={<h2>Wins since 1979 · {label}</h2>} />
      <DakarTally s={s} k={cat} by="make" shown={10} since={last - 9} head={<h2>Wins in the last ten editions · {label}</h2>} />
      <DakarTally s={s} k={cat} by="name" shown={8} head={<h2>Most wins · {label}</h2>} />
      <MakesCard full s={s} head={<h2>The winning makes</h2>} />
    </>
  );
}

// ---------------------------------------------------------------- Route

const W0 = 180, H0 = 128;

/** Every day of the rally on its own small map, the whole route in the background. */
export function RouteScreen({ dk }: { dk: DakarData }) {
  const st = dk.stages;
  const { now } = useData();
  const countries = useCountries(true);
  const track = dk.edition ? TRACKS[dk.edition] : undefined;
  const lineOf = (s: DakarStage): [number, number][] | null => {
    const k = s.transfer ? 'T' : s.num === 0 ? 'P' : s.num != null ? String(s.num) : '';
    return track?.[k] ?? (s.fromLoc && s.toLoc && s.from !== s.to ? [s.fromLoc, s.toLoc] : null);
  };
  const geo = useMemo(() => {
    const pts = st.flatMap(s => [...(lineOf(s) ?? []), ...(s.fromLoc ? [s.fromLoc] : []), ...(s.toLoc ? [s.toLoc] : [])]);
    if (!pts.length) return null;
    const proj = geoMercator().fitExtent([[8, 8], [W0 - 8, H0 - 8]], { type: 'MultiPoint', coordinates: pts });
    const path = geoPath(proj);
    const [x0, x1] = [Math.min(...pts.map(p => p[0])) - 6, Math.max(...pts.map(p => p[0])) + 6], [y0, y1] = [Math.min(...pts.map(p => p[1])) - 5, Math.max(...pts.map(p => p[1])) + 5];
    const land = countries?.features.filter(f => { const [[a, b], [c, d]] = geoBounds(f); return c >= x0 && a <= x1 && d >= y0 && b <= y1; })
      .map(f => ({ d: path(f) ?? '', host: !!dk.countries?.includes(f.properties.name) })) ?? [];
    const all = st.map(lineOf).filter((l): l is [number, number][] => !!l).map(l => path({ type: 'LineString', coordinates: l }) ?? '').join(' ');
    return { proj, path, land, all };
  }, [dk, countries]);
  const total = st.reduce((a, x) => a + (x.totalKm ?? 0), 0), special = st.reduce((a, x) => a + (x.specialKm ?? 0), 0);
  const max = Math.max(1, ...st.map(x => x.totalKm ?? 0));
  const next = st.find(s => racing(s) && Date.parse(s.date) > now - 8 * 3600e3);
  return (
    <>
      <section className="ocard" data-full>
        <h2>Dakar {dk.edition}, day by day</h2>
        <p className="dek">{total.toLocaleString('en-GB')} km in all, of which {special.toLocaleString('en-GB')} against the clock ({Math.round((special / (total || 1)) * 100)}%). Each map shows one day over the whole route; the lines follow the organiser's route map, so they are right in broad strokes, not turn by turn.</p>
        <div style={evenGrid(st.length, [5, 4, 3], 190)}>
          {st.map((s, i) => {
            const line = lineOf(s), p = s.fromLoc && geo ? geo.proj(s.fromLoc) : null;
            const marathon = /refuge|marathon/i.test(`${s.from} ${s.to}`);
            return (
              <div key={i} className={`dk-map ${s === next ? 'hot' : ''}`}>
                <div className="h"><b>{s.rest ? 'Rest day' : s.transfer ? 'Transfer' : s.label}</b><small>{dayShort(Date.parse(s.date))}</small></div>
                {geo && <svg viewBox={`0 0 ${W0} ${H0}`} width="100%" role="img" aria-label={`Map of ${s.label}`}>
                  {geo.land.map((f, k) => <path key={k} d={f.d} fill={f.host ? 'var(--o-grid)' : 'none'} stroke="var(--o-line)" strokeWidth={0.6} />)}
                  <path d={geo.all} fill="none" stroke="var(--o-ink3)" strokeOpacity={0.35} strokeWidth={1} />
                  {line && <path d={geo.path({ type: 'LineString', coordinates: line }) ?? ''} fill="none" stroke="var(--oc-mot)" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.transfer ? '2 4' : undefined} />}
                  {p && <circle cx={p[0]} cy={p[1]} r={s.rest ? 5 : 3} fill={s.rest ? 'none' : 'var(--oc-mot)'} stroke={s.rest ? 'var(--oc-mot)' : 'var(--o-card)'} strokeWidth={1.5} />}
                </svg>}
                <div className="f">{s.rest ? `Rest in ${s.from}` : s.from === s.to ? `Loop around ${s.from}` : `${s.from} → ${s.to}`}{marathon && <span className="tag">Marathon</span>}</div>
                {!s.rest && !s.transfer ? <>
                  <span className="bar" style={{ width: `${((s.totalKm ?? 0) / max) * 100}%` }}><i style={{ flex: s.specialKm ?? 0 }} /><i style={{ flex: (s.totalKm ?? 0) - (s.specialKm ?? 0) }} /></span>
                  <small><b>{s.specialKm ?? '–'} km</b> special · {s.totalKm ?? '–'} km in all</small>
                </> : <small>{s.rest ? 'Crews and mechanics rebuild the vehicles at the bivouac.' : 'The convoy moves to the next bivouac; nothing is timed.'}</small>}
              </div>
            );
          })}
        </div>
        <div className="olegend" style={{ marginTop: 10 }}><span><i style={{ background: 'var(--o-s4)', height: 10 }} />Special (timed)</span><span><i style={{ background: 'color-mix(in srgb, var(--o-s4) 30%, var(--o-card))', height: 10 }} />Liaison</span></div>
        <Src>Sources: dakar.com route and official route map</Src>
      </section>
    </>
  );
}

// ---------------------------------------------------------------- History

export function HistoryScreen({ s }: { s: DakarSeason }) {
  const [cat, setCat] = useState<Kind>('car');
  // Winners in more than one category (bikes and cars, usually)
  const cross = Object.entries(s.winners.reduce<Record<string, Set<string>>>((a, x) => { for (const k of KINDS) { const n = x[k]?.name; if (n && !x.cancelled) (a[n] ??= new Set()).add(LABEL[k]); } return a; }, {}))
    .filter(([, v]) => v.size > 1).map(([n, v]) => ({ n, cats: [...v], wins: s.winners.filter(x => !x.cancelled && KINDS.some(k => x[k]?.name === n)).length })).sort((a, b) => b.wins - a.wins);
  const eras = [['Africa', 1979, 2007], ['South America', 2009, 2019], ['Saudi Arabia', 2020, 2026], ['Portugal and Morocco', 2027, 2100]] as const;
  const held = eras.filter(([, a, b]) => s.winners.some(x => !x.cancelled && x.year >= a && x.year <= b));
  return (
    <>
      <section className="ocard" data-full>
        <h2>The Dakar since 1979</h2>
        <Chips label="Category" items={KINDS.map(k => ({ k, label: LABEL[k] }))} value={cat} set={setCat} />
        <p className="dek">Paris–Dakar and Africa until 2007 (the 2008 edition was cancelled over security threats in Mauritania), South America 2009–2019, Saudi Arabia 2020–2026, and back to Africa in 2027, from Portugal across Morocco.</p>
        <div className="dk-eras">
          {held.map(([era, a, b]) => {
            const ed = s.winners.filter(x => x.year >= a && x.year <= b && !x.cancelled), top = tally(ed.map(x => x[cat]?.make))[0];
            return <div key={era}><div className="lab">{era}</div><b>{ed.length}</b><small>editions, {ed[0]?.year}–{ed[ed.length - 1]?.year}</small>{top && <small><Bar m={top[0]} />{top[0]} won {top[1]}</small>}</div>;
          })}
        </div>
      </section>
      <DakarTally s={s} k={cat} by="name" shown={10} head={<h2>Most wins · {LABEL[cat]}</h2>} />
      <DakarTally s={s} k={cat} by="nation" shown={8} head={<h2>Wins by nationality · {LABEL[cat]}</h2>} />
      {cross.length > 0 && (
        <section className="ocard">
          <h2>Winners in two categories</h2>
          <p className="dek">The few who won the Dakar on two and on four wheels.</p>
          {cross.map(x => <div key={x.n} style={{ borderTop: '1px solid var(--o-line)', padding: '8px 0', fontSize: 13 }}><b>{x.n}</b> <span style={{ float: 'right', color: 'var(--o-ink2)' }}>{x.wins} wins</span>{KINDS.map(k => { const w = run(s, k).filter(y => y[k]?.name === x.n); return w.length > 0 && <div key={k} style={{ fontSize: 11.5, color: 'var(--o-ink3)', marginTop: 3 }}>{LABEL[k]}: {w.map(y => y.year).join(', ')}</div>; })}</div>)}
          <Src>Source: Wikipedia, Dakar Rally</Src>
        </section>
      )}
      <section className="ocard" data-full>
        <h2>Every winner · {LABEL[cat]}</h2>
        <div style={{ columns: '330px', columnGap: 28 }}>
          {[...s.winners].reverse().map(x => <div key={x.year} style={{ breakInside: 'avoid', display: 'grid', gridTemplateColumns: '42px minmax(0, 1fr)', gap: 8, padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13, alignItems: 'center' }}>
            <b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{x.year}</b>
            {x.cancelled ? <span style={{ color: 'var(--o-ink3)' }}>Cancelled</span> : x[cat]?.name ? <span><Bar m={x[cat]?.make ?? ''} /><b style={{ fontWeight: 600 }}>{x[cat]!.name}</b> <small style={{ color: 'var(--o-ink3)' }}>{x[cat]!.nation}</small><br /><small style={{ color: 'var(--o-ink3)' }}>{x[cat]!.make} · {x.route}</small></span> : <span style={{ color: 'var(--o-ink3)' }}>Category not held</span>}
          </div>)}
        </div>
        <Src>Source: Wikipedia, Dakar Rally</Src>
      </section>
    </>
  );
}

// ---------------------------------------------------------------- How it works

export function HowScreen() {
  const { dakar } = useData();
  const P = ({ children }: { children: ReactNode }) => <p style={{ breakInside: 'avoid', margin: '0 0 10px', lineHeight: 1.55, fontSize: 14 }}>{children}</p>;
  const st = dakar?.stages ?? [];
  const champs = dakar?.rankings && dakar.rankings.edition !== dakar.edition ? dakar.rankings.general : null;
  const marathon = st.filter(s => /refuge|marathon/i.test(`${s.from} ${s.to}`));
  const rest = st.find(s => s.rest), transfer = st.find(s => s.transfer);
  const CLASSES: [string, string, string][] = [
    ['Bikes', 'Rally motorcycles of 450 cc. The factory riders race in RallyGP, the others in Rally2; the "Original by Motul" riders race with no assistance at all, carrying their own trunk.', 'Bikes'],
    ['Cars', 'The Ultimate class (T1): four-wheel-drive prototypes like the Toyota Hilux, Dacia Sandrider and Ford Raptor, and two-wheel-drive buggies.', 'Cars'],
    ['Stock', 'Production cars (T2) with limited changes.', 'Stock'],
    ['Challenger', 'Light prototypes (T3), the step between the side-by-sides and the Ultimate cars.', 'Challenger'],
    ['SSV', 'Side-by-side vehicles (T4) built from series models, such as the Can-Am Maverick and Polaris RZR.', 'SSV'],
    ['Trucks', 'Rally trucks (T5): they also carry spares for the cars of their team.', 'Trucks'],
    ['Classic', 'Cars and trucks of the past on a regularity format: crews keep set average speeds instead of going flat out.', 'Classic'],
    ['Future Mission', 'Prototypes with alternative energy (hydrogen, electric, hybrid), on a format of their own.', 'Future Mission'],
  ];
  return (
    <>
      <section className="ocard" data-full>
        <div style={{ columns: '360px 3', columnGap: 36 }}>
        <h2 style={{ breakAfter: 'avoid' }}>The race</h2>
        <P>Two weeks, a dozen stages and one rest day. Each day has a <b>special</b> (the timed part, off road through dunes, rocks and gravel) and <b>liaisons</b> on public roads between the bivouac and the special. The winner has the lowest total time over all the specials, penalties included.</P>
        <P>The <b>prologue</b> is a short timed run before stage 1: it sets the starting order of the first stage, which matters, because opening the track means navigating without anyone's tyre marks to follow.</P>
        <P>The <b>bivouac</b> is the rally's travelling camp: teams, mechanics, medical staff and organisers move to a new one most nights.</P>
        <h2 style={{ breakAfter: 'avoid' }}>Navigation and rules</h2>
        <P>Crews get the <b>road book</b> (the route notes: distances, headings, dangers) only shortly before each stage. Hidden <b>waypoints</b> along the special must be passed: missing one costs a time penalty.</P>
        <P><b>Marathon stages</b>: two days without the team's mechanics. Crews sleep in a shared refuge and fix their vehicles alone.</P>
        <P>Penalties come for speeding in controlled zones, missed waypoints, outside assistance or replacing parts beyond the rules. Crews who retire from a stage can often restart the next day, but drop out of the general classification.</P>
      {st.length > 0 && (
        <>
          <h2 style={{ breakAfter: 'avoid' }}>Dakar {dakar?.edition} at a glance</h2>
          <P><b>{st.filter(racing).length} racing days</b> from {dayShort(Date.parse(st[0].date))} to {dayShort(Date.parse(st[st.length - 1].date))}, starting in {st[0].from} and finishing in {st[st.length - 1].to}.</P>
          {transfer && <P><b>Transfer</b> on {dayShort(Date.parse(transfer.date))}: the whole rally crosses from {transfer.from} to {transfer.to} without racing.</P>}
          {rest && <P><b>Rest day</b> in {rest.from} on {dayShort(Date.parse(rest.date))}.</P>}
          {marathon.length > 0 && <P><b>Marathon</b>: {marathon.map(s => s.label).join(' and ')}, through the refuge ({marathon[0].from} → {marathon[0].to} → {marathon[marathon.length - 1].to}).</P>}
        </>
      )}
        </div>
      </section>
      <section className="ocard" data-full>
        <h2>The categories</h2>
        <table className="otable" style={{ fontSize: 12.5 }}>
          <thead><tr><th>Category</th><th>What races</th>{champs && <th>Holder ({dakar?.rankings?.edition})</th>}</tr></thead>
          <tbody>{CLASSES.map(([k, txt, key]) => { const c = champs?.[key]?.[0]; return <tr key={k}><td><b>{k}</b></td><td>{txt}</td>{champs && <td>{c ? <><Bar m={makeOfTeam(c.team)} /><Score>{c.crew.join(' / ')}</Score></> : '–'}</td>}</tr>; })}</tbody>
        </table>
      </section>
    </>
  );
}
