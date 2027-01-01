// The history of the Oscars since 1929: every Best Picture, the people and the films that won
// the most, how the precursors did year by year. Data: public/data/oscar-hall.json.
import { useEffect, useState, type ReactNode } from 'react';
import { GOLD, Rank, Src, cut, flow, ink3, line, num, tally } from '../components/cards';
import { YearBars } from '../components/charts';
import { filmAttrs } from '../components/filmAttrs';
import { Chips } from '../components/tabs';
import { getJSON } from '../core/fetcher';

type Won = [name: string, film: string];
type Film = [title: string, year: number, wins: number, noms: number, picture: 0 | 1];
export interface HallYear { n: number; y: number; picture: string[]; nominees: string[]; director?: Won[]; actor?: Won[]; actress?: Won[]; supActor?: Won[]; supActress?: Won[] }
export interface Hall { updated: string; years: HallYear[]; films: Film[] }
const ACTING = ['actor', 'actress', 'supActor', 'supActress'] as const;
const PEOPLE: [typeof ACTING[number] | 'director', string][] = [['director', 'Director'], ['actor', 'Actor'], ['actress', 'Actress'], ['supActor', 'Supporting actor'], ['supActress', 'Supporting actress']];
export const CUL = 'var(--oc-cul)';

export function useHall() {
  const [d, setD] = useState<Hall | null>(null);
  useEffect(() => { let on = true; getJSON<Hall>(`${import.meta.env.BASE_URL}data/oscar-hall.json`, 6 * 3600e3).then(x => on && setD(x)).catch(() => {}); return () => { on = false; }; }, []);
  return d;
}

/** The latest Best Pictures, with their director. */
export function LastPictures({ h, shown, head }: { h: Hall; shown: number; head: ReactNode }) {
  const list = [...h.years].reverse().slice(0, 24);
  return <section className="ocard">{head}{list.map((y, i) => (
    <div key={y.n} data-more={i >= shown || undefined} {...filmAttrs(y.picture[0])} style={{ ...line, gridTemplateColumns: '40px minmax(0, 1fr)' }}>
      <b style={{ color: 'var(--o-gold)' }}>{y.y}</b><span style={cut}><b>{y.picture.join(', ')}</b><small style={ink3}>{y.nominees.length ? ` · over ${y.nominees.length} others` : ''}</small></span>
    </div>
  ))}</section>;
}

export function MostOscars({ h, shown, head }: { h: Hall; shown: number; head: ReactNode }) {
  const top = [...h.films].sort((a, b) => b[2] - a[2] || a[3] - b[3]).slice(0, 26);
  return <section className="ocard">{head}<Rank first="200px" last="62px" shown={shown} rows={top.map(f => ({ k: f[0] + f[1], label: <>{f[0]} <small style={ink3}>{f[1]}</small></>, v: f[2], color: f[4] ? GOLD : 'var(--o-other)', title: `${f[0]} (${f[1]}): ${f[2]} Oscars from ${f[3]} nominations${f[4] ? ', Best Picture' : ''}`, text: <>{f[2]}<small style={{ ...ink3, fontWeight: 400 }}> of {f[3]}</small></> }))} /><Src>Oscars won, of the nominations · gold: also Best Picture</Src></section>;
}

const people = (h: Hall, cats: readonly (typeof PEOPLE)[number][0][]) => {
  const who = new Map<string, string[]>();
  h.years.forEach(y => cats.forEach(c => (y[c] ?? []).forEach(([p, f]) => who.set(p, [...(who.get(p) ?? []), `${f} (${y.y})`]))));
  return [...who.entries()].filter(([, f]) => f.length > 1).sort((a, b) => b[1].length - a[1].length || +b[1].at(-1)!.slice(-5, -1) - +a[1].at(-1)!.slice(-5, -1));
};
function MostPeople({ h, cats, title, shown, note }: { h: Hall; cats: readonly (typeof PEOPLE)[number][0][]; title: string; shown: number; note: string }) {
  return <section className="ocard"><h2>{title}</h2>{people(h, cats).slice(0, 24).map(([p, f], i) => (
    <div key={p} data-more={i >= shown || undefined} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span style={{ minWidth: 0 }}><b>{p}</b><br /><small style={{ ...ink3, ...cut, display: 'block' }} title={f.join(', ')}>{f.join(' · ')}</small></span><b style={{ color: 'var(--o-gold)', fontSize: 16 }}>{f.length}</b></div>
  ))}<Src>{note}</Src></section>;
}

/** Every Best Picture as a wall, by decade. */
export function PictureWall({ h, head }: { h: Hall; head: ReactNode }) {
  const decades = [...new Set(h.years.map(y => Math.floor(y.y / 10) * 10))].reverse();
  return <section className="ocard" data-full>{head}<div style={flow(230)}>{decades.map(d => (
    <div key={d} style={{ marginBottom: 12 }}>
      <div className="lab" style={{ color: 'var(--o-gold)', breakAfter: 'avoid' }}>{d}s</div>
      {h.years.filter(y => Math.floor(y.y / 10) * 10 === d).reverse().map(y => <div key={y.n} {...filmAttrs(y.picture[0])} title={y.nominees.length ? `Over ${y.nominees.join(', ')}` : undefined} style={{ display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', gap: 8, fontSize: 12.5, padding: '2px 0', breakInside: 'avoid' }}><span style={{ ...ink3, ...num, textAlign: 'left' }}>{y.y}</span><b>{y.picture.join(', ')}</b></div>)}
    </div>
  ))}</div><Src>Source: Wikipedia, the page of each ceremony and the list of Academy Award–winning films</Src></section>;
}

/** How big the winners were: the Oscars of each year's Best Picture. */
export function PictureOscars({ h, head }: { h: Hall; head: ReactNode }) {
  // A film year is the year before the ceremony; the list gives the film's own year
  const best = h.films.filter(f => f[4]).sort((a, b) => a[1] - b[1]);
  const by = new Map(best.map(f => [f[1], f]));
  const from = best[0]?.[1] ?? 1927, to = best.at(-1)?.[1] ?? 2025;
  return <section className="ocard" data-full>{head}<YearBars height={190} label="Oscars won by each Best Picture" years={Array.from({ length: to - from + 1 }, (_, i) => from + i)} parts={[{ k: 'w', color: GOLD, label: 'Oscars won by the Best Picture', v: y => by.get(y)?.[2] ?? 0 }]} /><Src>By the year of the film. The 1930s had fewer categories; since 2010, with up to ten nominees and the preferential ballot, the winners sweep less often.</Src></section>;
}

export function HallScreen({ h }: { h: Hall | null }) {
  const [cat, setCat] = useState<(typeof PEOPLE)[number][0]>('director');
  if (!h) return <section className="ocard" data-full><p className="dek">Loading the history…</p></section>;
  const split = h.years.filter(y => y.director && !y.director.some(d => y.picture.includes(d[1])));
  const last = h.years.at(-1)!;
  const nominees = tally(h.years.flatMap(y => [`${y.picture.length + y.nominees.length}`]));
  const snub = h.films.filter(f => !f[4]).sort((a, b) => b[2] - a[2] || b[3] - a[3]).slice(0, 20);
  return (
    <>
      <PictureOscars h={h} head={<><h2>The Oscars of every Best Picture</h2><p className="dek">{h.years.length} ceremonies, from {h.years[0].picture[0]} ({h.years[0].y}) to {last.picture[0]} ({last.y}). {h.films.length.toLocaleString('en-GB')} films have won at least one Oscar.</p></>} />
      <MostOscars h={h} shown={14} head={<h2>The most Oscars</h2>} />
      <MostPeople h={h} cats={ACTING} title="The most acting Oscars" shown={8} note="Leading and supporting roles together" />
      <MostPeople h={h} cats={['director']} title="The most Oscars for directing" shown={8} note="Winners of two or more" />
      <section className="ocard"><h2>Best Picture without Best Director</h2><p className="dek">{split.length} times in {h.years.length} the two prizes went to different films.</p>{[...split].reverse().slice(0, 20).map((y, i) => <div key={y.n} data-more={i >= 6 || undefined} style={{ ...line, gridTemplateColumns: '40px minmax(0, 1fr)' }}><b style={{ color: 'var(--o-gold)' }}>{y.y}</b><span style={{ minWidth: 0 }}><b>{y.picture[0]}</b><br /><small style={ink3}>Director: {y.director![0][0]}, {y.director![0][1]}</small></span></div>)}</section>
      <section className="ocard"><h2>Many Oscars, not the big one</h2><p className="dek">The films with the most Oscars that did not win Best Picture.</p><Rank first="200px" last="62px" shown={9} color={CUL} rows={snub.map(f => ({ k: f[0] + f[1], label: <>{f[0]} <small style={ink3}>{f[1]}</small></>, v: f[2], text: <>{f[2]}<small style={{ ...ink3, fontWeight: 400 }}> of {f[3]}</small></> }))} /></section>
      <section className="ocard"><h2>How many run for Best Picture</h2><p className="dek">Ceremonies by number of nominees: five from 1945 to 2009, up to ten since 2010, always ten since 2022.</p><Rank first="110px" rows={nominees.sort((a, b) => +b[0] - +a[0]).map(([n, v]) => ({ k: n, label: `${n} films`, v }))} /></section>
      <section className="ocard" data-full>
        <h2>The winners, year by year</h2>
        <Chips label="Category" items={PEOPLE.map(([k, label]) => ({ k, label }))} value={cat} set={setCat} />
        <div style={flow(300)}>{[...h.years].reverse().filter(y => y[cat]).map(y => <div key={y.n} style={{ display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', gap: 8, fontSize: 12.5, padding: '2px 0', breakInside: 'avoid' }}><span style={ink3}>{y.y}</span><span>{y[cat]!.map(([p, f]) => <span key={p} style={{ display: 'block' }}><b>{p}</b> <small style={ink3}>{f}</small></span>)}</span></div>)}</div>
      </section>
      <PictureWall h={h} head={<><h2>Every Best Picture</h2><p className="dek">By year of the ceremony. Hover a film for the ones it beat.</p></>} />
    </>
  );
}
