// Past editions of a competition, from Wikipedia: pick the year, then the section; a race
// or a stage named in a table opens its own page here, with a way back.
import { useEffect, useState } from 'react';
import { loadWikiPage, type WikiPage } from '../sources/wikiPage';
import { Score } from './common';
import { Chips } from './tabs';

export interface Edition { k: string; label: string; page: string }

/** One edition a year, newest first, named by `page(year)`. */
export const yearly = (from: number, to: number, page: (y: number) => string, skip: number[] = []): Edition[] =>
  Array.from({ length: to - from + 1 }, (_, i) => to - i).filter(y => !skip.includes(y)).map(y => ({ k: String(y), label: String(y), page: page(y) }));

const PREFERRED = /result|classification|report|calendar|summary|stage|standings|draw|medal/i;

/** `event` names this edition's page of a race a table only knows by its general article. */
export function WikiArchive({ title, intro, editions, event }: { title: string; intro: string; editions: Edition[]; event?: (edition: string, links: string[]) => string | null }) {
  const [pick, setPick] = useState(editions[0]?.k ?? '');
  const [trail, setTrail] = useState<string[]>([]);
  const [section, setSection] = useState<string | null>(null);
  const [data, setData] = useState<{ asked: string; page: WikiPage | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const edition = editions.find(e => e.k === pick) ?? editions[0];
  const asked = trail.at(-1) ?? edition?.page;
  useEffect(() => {
    if (!asked) return;
    let on = true;
    setFailed(false);
    loadWikiPage(asked).then(page => on && setData({ asked, page })).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [asked]);
  if (!edition) return null;
  const page = data?.asked === asked ? data.page : undefined;
  const sections = page?.sections ?? [];
  const shown = sections.find(s => s.title === section) ?? sections.find(s => PREFERRED.test(s.title)) ?? sections[0];
  // This year's results stay behind the spoiler shield
  const recent = edition.k >= String(new Date().getFullYear());
  const tables = (list: NonNullable<typeof shown>['tables']) => list.map((t, i) => (
    <div key={i} className="wk-table">
      {t.caption && <div className="lab">{t.caption}</div>}
      <table className="otable"><tbody>{t.rows.map((r, k) => (
        <tr key={k}>{r.map((c, n) => {
          const Tag = c.head ? 'th' : 'td', to = c.link ?? (!c.head && !trail.length ? event?.(edition.k, c.links) ?? null : null);
          return <Tag key={n} colSpan={c.cs} rowSpan={c.rs}>{to && to !== asked ? <button className="wk-link" onClick={e => { e.stopPropagation(); open(to); }}>{c.text || to}</button> : c.text}</Tag>;
        })}</tr>
      ))}</tbody></table>
    </div>
  ));
  const open = (t: string) => { setTrail(x => [...x, t]); setSection(null); };
  return (
    <section className="ocard arc" data-full>
      <h2>{title}</h2>
      <p className="dek">{intro}</p>
      <Chips label="Edition" items={editions.map(e => ({ k: e.k, label: e.label }))} value={edition.k} set={k => { setPick(k); setTrail([]); setSection(null); }} />
      {trail.length > 0 && <div className="wk-trail"><button className="btn" onClick={() => { setTrail(x => x.slice(0, -1)); setSection(null); }}>← Back</button><b>{page?.title ?? asked}</b></div>}
      {failed ? <p className="dek">Wikipedia did not answer: try again in a moment.</p> : page === undefined ? <p className="dek">Loading…</p> : !shown ? <p className="dek">No results published for this edition.</p> : (
        <>
          <Chips label="Section" items={sections.map(s => ({ k: s.title, label: s.title }))} value={shown.title} set={setSection} />
          {recent ? <Score as="div" key={`${asked}/${shown.title}`}>{tables(shown.tables)}</Score> : tables(shown.tables)}
        </>
      )}
      {page && <div className="osrc">Source: <a href={`https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`} target="_blank" rel="noreferrer">Wikipedia, {page.title}</a> (CC BY-SA)</div>}
    </section>
  );
}
