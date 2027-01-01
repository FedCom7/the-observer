// Pieces shared by the reorganised sections: the header of a Home screen, card titles that open
// a screen, rankings by bar, the news list, the source line.
import type { CSSProperties, ReactNode } from 'react';
import { newsTime } from '../core/time';
import type { NewsItem } from '../core/types';
import { Score } from './common';

export const GOLD = '#c9a227';
/** Black or white lettering, whichever reads better on a "#rrggbb" colour. */
export const onColor = (hex: string) => { if (!/^#[\da-f]{6}$/i.test(hex)) return '#fff'; const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return r * 0.299 + g * 0.587 + b * 0.114 > 145 ? '#14181d' : '#fff'; };
export const ink3 = { color: 'var(--o-ink3)' } as const;
export const num: CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
/** One line of a list; give it its columns. */
export const line: CSSProperties = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 };
export const cut: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
/** Long texts flowing in columns inside a full-width card */
export const flow = (min = 340, max = 'auto'): CSSProperties => ({ columns: `${min}px ${max}`, columnGap: 28 });

export const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
export const Mark = ({ c }: { c: string }) => <span style={{ display: 'inline-block', width: 4, height: 12, background: c, marginRight: 6, verticalAlign: -1, borderRadius: 1 }} />;

export interface RankRow { k: string; label: ReactNode; v: number; color?: string; title?: string; text?: ReactNode }
/** Rows of name, bar and number; those past `shown` only appear if the card has room. */
export function Rank({ rows, shown = rows.length, first = '150px', last = '40px', color = 'var(--o-s1)' }: { rows: RankRow[]; shown?: number; first?: string; last?: string; color?: string }) {
  const max = Math.max(1e-9, ...rows.map(r => r.v));
  return <>{rows.map((r, i) => (
    <div key={r.k} title={r.title} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: `minmax(0, ${first}) minmax(0, 1fr) ${last}`, gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }}>
      <span style={cut}>{r.label}</span>
      <Score as="span"><span style={{ display: 'block', height: 10, borderRadius: 2, width: `${Math.max(0, r.v / max) * 100}%`, minWidth: r.v > 0 ? 3 : 0, background: r.color ?? color }} /></Score>
      <Score as="b"><span style={{ ...num, display: 'block', whiteSpace: 'nowrap' }}>{r.text ?? r.v}</span></Score>
    </div>
  ))}</>;
}

/** Counts of the values, the most frequent first. */
export const tally = (xs: (string | null | undefined)[]) => Object.entries(xs.reduce<Record<string, number>>((a, k) => { if (k) a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

/** The title of a Home card, with the way to the screen that says more. */
export const headTo = <K extends string>(go: (t: K) => void) => function Head({ children, to, label }: { children: ReactNode; to: K; label: string }) {
  return <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
};

/** The identity of a section across the top of its Home. */
export function HomeTop({ title, facts, honours = [], logo }: { title: string; facts: [string, ReactNode][]; honours?: [ReactNode, string][]; logo?: ReactNode }) {
  return (
    <section className="ocard" data-full>
      <div className="tm-club">
        {logo}
        <div>
          <h2>{title}</h2>
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
        {honours.length > 0 && <div className="tm-honours">{honours.map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
      </div>
    </section>
  );
}

export function NewsCard({ news, now, shown, head, full }: { news: NewsItem[]; now: number; shown: number; head: ReactNode; full?: boolean }) {
  if (!news.length) return null;
  return (
    <section className="ocard" data-full={full || undefined}>
      {head}
      <div className="onews">{news.map((n, i) => <a key={n.id} data-more={i >= shown || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
    </section>
  );
}
