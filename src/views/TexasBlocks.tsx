// Texas's own cards: where the season stands, the playoff, the conference, and how deserved each result was.
import type { ReactNode } from 'react';
import { Score } from '../components/common';
import { dayShort, hhmm } from '../core/time';
import type { Standing } from '../core/types';
import { TEXAS, type PostGame } from '../sources/cfb';
import type { Season } from '../sources/teams';
import { CfbLogo, apAt, record, type CfbFile } from './CfbScreens';

const ME = 'Texas', BURNT = '#bf5700';
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const pc = (v: number) => (v > 0 && v < 1 ? '<1%' : `${Math.round(v)}%`);

/** The SEC as the conference counts it: league games first, then the whole season. */
function secRows(d: CfbFile) {
  const pct = (r: { w: number; l: number }) => r.w / Math.max(1, r.w + r.l), ap = apAt(d);
  return d.teams.filter(t => t.conference === 'SEC').map(t => ({ t, c: record(d, t.school, true), o: record(d, t.school), ap: ap[t.school] as number | undefined }))
    .sort((a, b) => pct(b.c) - pct(a.c) || pct(b.o) - pct(a.o) || (a.ap ?? 99) - (b.ap ?? 99));
}
export const secTable = (d: CfbFile): Standing => ({
  passion: 'texas', title: 'SEC', cols: ['#', 'Team', 'SEC', 'All', 'AP'],
  rows: secRows(d).map(({ t, c, o, ap }, i) => ({ rank: i + 1, name: t.school, values: [`${c.w}-${c.l}`, `${o.w}-${o.l}`, ap ?? '–'], mine: t.school === ME })),
});

/** The season in three tiles, as Milan's competitions: the conference, the playoff, the strength. */
export function TexasRace({ d, post }: { d: CfbFile | null; post: PostGame[] }) {
  if (!d) return null;
  const f = d.fpi[TEXAS], rows = secRows(d), at = rows.findIndex(r => r.t.school === ME), me = rows[at], sp = d.power[ME];
  const final = d.games.find(g => /SEC Championship/i.test(g.notes ?? '') && g.done && (g.h === ME || g.a === ME));
  const mine = post.filter(g => g.cfp && g.teams.some(t => t.id === TEXAS)).sort((a, b) => a.start - b.start), last = mine[mine.length - 1];
  const tiles: [string, string, ReactNode, string][] = [];
  if (me) tiles.push(['Conference', `${nth(at + 1)} in the SEC`, <Score>{me.c.w}-{me.c.l} in the conference</Score>, final ? ((final.h === ME) === (final.hs! > final.as!) ? 'Won the SEC final' : 'Lost the SEC final') : f?.conf ? `SEC title ${pc(f.conf)}` : '']);
  if (last && last.state !== 'post') tiles.push(['Playoff', last.cfp!, `vs ${last.teams.find(t => t.id !== TEXAS)?.name ?? 'TBD'}`, f ? `National title ${pc(f.title)}` : '']);
  else if (last) { const won = last.teams.find(t => t.id === TEXAS)?.winner; tiles.push(['Playoff', won ? (last.cfp === 'National Championship' ? 'Champions' : 'Through') : 'Out', last.cfp!, won && f ? `National title ${pc(f.title)}` : '']); }
  else if (f) tiles.push(['Playoff', `${pc(f.playoff)} to make it`, `National title ${pc(f.title)}`, 'Twelve teams']);
  if (f || sp?.spRank) tiles.push(['Strength', `${nth(sp?.spRank ?? f.rank)} by SP+`, f ? `${nth(f.rank)} by FPI` : '', f?.sos ? `Schedule: ${nth(f.sos)} hardest` : '']);
  return (
    <section className="ocard tm-3">
      <h2>The race</h2>
      <div className="cy-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        {tiles.map(([a, b, c, e]) => <div key={a} className="cy-tile" style={{ borderTopColor: BURNT }}><small>{a}</small><b>{b}</b><span>{c}</span><small style={{ textTransform: 'none', letterSpacing: 0 }}>{e}</small></div>)}
      </div>
      <div className="osrc">Sources: CollegeFootballData, ESPN FPI</div>
    </section>
  );
}

/** The playoff: who is still in with which chance, and the games that decide it. */
export function TexasPlayoff({ d, post, head, className = '' }: { d: CfbFile | null; post: PostGame[]; head?: ReactNode; className?: string }) {
  const games = post.filter(g => g.cfp && g.teams.some(t => t.id)).sort((a, b) => a.start - b.start);
  if (!d || !games.length) return null;
  const id = Object.fromEntries(d.teams.map(t => [t.id, t]));
  const out = new Set(games.filter(g => g.state === 'post').flatMap(g => g.teams.filter(t => !t.winner).map(t => t.id)));
  const left = [...new Set(games.flatMap(g => g.teams.map(t => t.id)))].filter((x): x is string => Boolean(x) && !out.has(x)).map(x => ({ t: id[x], p: d.fpi[x]?.title ?? 0 })).filter(x => x.t).sort((a, b) => b.p - a.p);
  const top = Math.max(1, ...left.map(x => x.p));
  const next = games.filter(g => g.state !== 'post'), played = games.filter(g => g.state === 'post').reverse();
  const line = (g: PostGame, more: boolean) => (
    <div key={g.id} data-more={more || undefined} style={{ display: 'grid', gridTemplateColumns: '92px minmax(0, 1fr) auto', gap: 10, padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 }}>
      <small style={{ color: 'var(--o-ink3)' }}>{dayShort(g.start)}{g.state === 'pre' && g.timeValid ? ` ${hhmm(g.start)}` : ''}</small>
      <span>{g.teams.map((t, i) => <span key={i} style={{ fontWeight: t.id === TEXAS ? 700 : 400 }}>{i ? ' v ' : ''}{t.id ? t.name : 'TBD'}</span>)}<br /><small style={{ color: 'var(--o-ink3)' }}>{g.cfp}{g.cfp === 'First Round' || g.bowl === g.cfp ? '' : `, ${g.bowl}`}{g.venue && g.venue !== g.bowl ? ` · ${g.venue}` : ''}</small></span>
      <Score as="b">{g.state === 'pre' ? '' : g.teams.map(t => t.score).join('–')}</Score>
    </div>
  );
  return (
    <section className={`ocard ${className}`}>
      {head ?? <h2>{left.length > 1 ? `${left.length} teams left in the playoff` : 'The playoff'}</h2>}
      <p className="dek">Chance of winning the national title, then the games.</p>
      {left.map(({ t, p }) => <div key={t.id} style={{ display: 'grid', gridTemplateColumns: '116px 1fr 40px', gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13, fontWeight: t.school === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><CfbLogo t={t} />{t.school}</span><span style={{ height: 10, borderRadius: 2, width: `${(p / top) * 100}%`, minWidth: 3, background: t.school === ME ? BURNT : 'var(--o-other)' }} /><b style={num}>{pc(p)}</b></div>)}
      <div style={{ height: 8, flex: 'none' }} />
      {/* The rounds still without teams only when there is room */}
      {next.map(g => line(g, g.teams.every(t => !t.id)))}
      {played.map((g, i) => line(g, i >= 1))}
      <div className="osrc">Source: ESPN, FPI</div>
    </section>
  );
}

/** The conference today. */
export function TexasSec({ d }: { d: CfbFile | null }) {
  if (!d) return null;
  const rows = secRows(d);
  return (
    <section className="ocard">
      <h2>The SEC</h2>
      <table className="otable">
        <thead><tr><th>Team</th><th className="n">SEC</th><th className="n">All</th><th className="n">AP</th></tr></thead>
        <tbody>{rows.map(({ t, c, o, ap }, i) => <tr key={t.id} data-more={i >= 8 && t.school !== ME || undefined} className={t.school === ME ? 'me' : ''}><td><CfbLogo t={t} />{t.school}</td><td className="n">{c.w}-{c.l}</td><td className="n">{o.w}-{o.l}</td><td className="n">{ap ?? '–'}</td></tr>)}</tbody>
      </table>
      <div className="osrc">Computed from the results; tiebreakers not applied</div>
    </section>
  );
}

/** Every game with the opponent's rank that week and how often a game played like that is won. */
export function TexasDeserved({ d }: { d: CfbFile }) {
  const games = d.games.filter(g => (g.h === ME || g.a === ME) && g.done && g.hs != null && g.hwp != null).sort((a, b) => a.start.localeCompare(b.start));
  if (!games.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <h2>How deserved was it</h2>
      <p className="dek">How often a team that plays like that wins, from the numbers of each game. Green are the wins; the small number is the opponent's AP rank that week.</p>
      {games.map(g => {
        const home = g.h === ME, us = home ? g.hs! : g.as!, them = home ? g.as! : g.hs!, p = home ? g.hwp! : 1 - g.hwp!, opp = home ? g.a : g.h, rk = apAt(d, g.type === 'regular' ? g.week : undefined)[opp];
        return (
          <div key={g.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 118px) 44px 1fr 38px', gap: 8, alignItems: 'center', fontSize: 12.5, padding: '3px 0', flex: '1 0 auto' }} title={`${us > them ? 'Won' : 'Lost'} ${us}–${them}`}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{home || g.neutral ? '' : '@'}{rk ? <small style={{ color: 'var(--o-ink3)' }}>{rk} </small> : null}{opp}</span>
            <Score>{us}–{them}</Score>
            <span style={{ height: 10, borderRadius: 2, background: 'var(--o-grid)' }}><i style={{ display: 'block', height: 10, borderRadius: 2, width: `${Math.max(1, p * 100)}%`, background: us > them ? 'var(--o-s3)' : 'var(--o-s2)' }} /></span>
            <b style={num}>{Math.round(p * 100)}%</b>
          </div>
        );
      })}
      <div className="osrc">Source: CollegeFootballData, post-game win expectancy</div>
    </div>
  );
}

/** How a Texas season ended, in words: "CFP Semifinal", "Citrus Bowl, won" */
export function bowlText(s: Season): string {
  if (s.champion) return 'National champions';
  if (!s.bowl) return 'No bowl';
  const cfp = [...s.bowl.matchAll(/CFP (First Round|Quarterfinal|Semifinal|National Championship)/g)].pop();
  if (cfp) return `Playoff: ${cfp[1].toLowerCase()}`;
  if (/NCG/.test(s.bowl)) return 'Lost the title game';
  return `${s.bowl.replace(/[†‡*]/g, '')} Bowl, ${s.bowlResult === 'W' ? 'won' : s.bowlResult === 'T' ? 'tied' : 'lost'}`;
}
/** The same, in the few steps that can be counted */
export function bowlStep(s: Season): string {
  const t = bowlText(s);
  return /^Playoff/.test(t) ? 'Reached the playoff' : / won$/.test(t) ? 'Won the bowl' : / (lost|tied)$/.test(t) ? 'Lost or tied the bowl' : t;
}
