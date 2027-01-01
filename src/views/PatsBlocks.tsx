// The Patriots' own cards: where the season stands, and what 66 seasons add up to.
import { Score } from '../components/common';
import { ocol } from '../components/sheet';
import type { Standing } from '../core/types';
import { winPct, type NflSeasonFile } from '../sources/nflData';
import type { Season } from '../sources/teams';
import { howFar } from './TeamHome';
import { bowlStep } from './TexasBlocks';

const INK = ocol('pats'), GOLD = '#c9a227';
const line = { display: 'grid', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 13 } as const;
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: color }} />;

/** The season in three tiles, as Milan's competitions: the division, the playoffs, the strength. */
export function PatsRace({ d, table }: { d: NflSeasonFile | null; table?: Standing }) {
  const f = d?.fpi.NE;
  const me = table?.rows.find(r => r.mine), left = d?.games.filter(g => g.type === 2 && g.st !== 'post' && (g.h === 'NE' || g.a === 'NE')).length ?? 0;
  if (!f && !me) return null;
  const pc = (v: number) => (v > 0 && v < 1 ? '<1%' : `${Math.round(v)}%`);
  const tiles: [string, string, string, string][] = [];
  if (me) tiles.push(['Division', `${me.rank}${['th', 'st', 'nd', 'rd'][Number(me.rank)] ?? 'th'} in the AFC East`, `${me.values[0]} · ${me.values[1]} in the division`, left ? `${left} ${left === 1 ? 'game' : 'games'} left` : 'Regular season over']);
  if (f) tiles.push(['Playoffs', `${pc(f.playoff)} to make it`, `Division title ${pc(f.div)}`, `Super Bowl win ${pc(f.title)}`]);
  if (f) tiles.push(['Strength', `${f.rank}${f.rank % 100 >= 11 && f.rank % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][f.rank % 10] ?? 'th'} of 32`, `Power index ${f.fpi > 0 ? '+' : ''}${f.fpi.toFixed(1)}`, `Projected ${f.projW.toFixed(1)} wins`]);
  return (
    <section className="ocard tm-3">
      <h2>The race</h2>
      <div className="cy-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        {tiles.map(([a, b, c, e]) => <div key={a} className="cy-tile" style={{ borderTopColor: INK }}><small>{a}</small><b>{b}</b><span><Score>{c}</Score></span><small style={{ textTransform: 'none', letterSpacing: 0 }}>{e}</small></div>)}
      </div>
      <div className="osrc">Source: ESPN, FPI</div>
    </section>
  );
}

/** The division today, with each team's playoff chance. */
export function PatsDivision({ d }: { d: NflSeasonFile | null }) {
  if (!d) return null;
  const teams = d.teams.filter(t => t.conf === 'AFC' && t.div === d.teams.find(x => x.abbr === 'NE')?.div).map(t => {
    const r = { w: 0, l: 0, t: 0, pf: 0, pa: 0 };
    for (const g of d.games) if (g.type === 2 && g.st === 'post' && g.hs != null && g.as != null && (g.h === t.abbr || g.a === t.abbr)) { const [a, b] = g.h === t.abbr ? [g.hs, g.as] : [g.as, g.hs]; r.pf += a; r.pa += b; if (a > b) r.w++; else if (a < b) r.l++; else r.t++; }
    return { ...r, name: t.short, me: t.abbr === 'NE', po: d.fpi[t.abbr]?.playoff };
  }).sort((a, b) => winPct(b) - winPct(a) || b.pf - b.pa - (a.pf - a.pa));
  return (
    <section className="ocard">
      <h2>The AFC East</h2>
      <table className="otable">
        <thead><tr><th>Team</th><th className="n">W-L</th><th className="n">Diff.</th><th className="n">Playoffs</th></tr></thead>
        <tbody>{teams.map(t => <tr key={t.name} className={t.me ? 'me' : ''}><td>{t.name}</td><td className="n">{t.w}-{t.l}{t.t ? `-${t.t}` : ''}</td><td className="n">{t.pf - t.pa > 0 ? '+' : ''}{t.pf - t.pa}</td><td className="n">{t.po == null ? '–' : `${Math.round(t.po)}%`}</td></tr>)}</tbody>
      </table>
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}

/** What all the seasons add up to: by decade, by how far they went, by coach. */
export function FootballLegacy({ seasons, id }: { seasons: Season[]; id: 'pats' | 'texas' }) {
  const pats = id === 'pats', far = pats ? howFar : bowlStep, tint = pats ? INK : '#bf5700';
  const sum = (l: Season[]) => ({ w: l.reduce((a, s) => a + (s.w ?? 0), 0), l: l.reduce((a, s) => a + (s.l ?? 0), 0), t: l.reduce((a, s) => a + (s.t ?? 0), 0), titles: l.filter(s => s.champion).length, n: l.length });
  const pct = (r: { w: number; l: number; t: number }) => (r.w + r.t / 2) / Math.max(1, r.w + r.l + r.t);
  const decades = [...new Set(seasons.map(s => Math.floor(s.start / 10) * 10))].map(d => ({ d, ...sum(seasons.filter(s => Math.floor(s.start / 10) * 10 === d)) }));
  const steps = (pats ? ['Won the Super Bowl', 'Lost the Super Bowl', 'Conference final', 'Playoffs', 'No playoffs'] : ['National champions', 'Lost the title game', 'Reached the playoff', 'Won the bowl', 'Lost or tied the bowl', 'No bowl']).map(k => ({ k, n: seasons.filter(s => far(s) === k).length }));
  const most = Math.max(...steps.map(s => s.n), 1);
  const names = [...new Set(seasons.map(s => s.coach).filter((c): c is string => Boolean(c) && !c!.includes('/')))];
  const coaches = names.map(c => ({ c, ...sum(seasons.filter(s => s.coach === c)) })).sort((a, b) => b.w - a.w);
  return (
    <>
      <section className="ocard">
        <h2>Decade by decade</h2>
        <p className="dek">Share of games won. In gold, the {pats ? 'Super Bowls' : 'national titles'}.</p>
        {decades.map(x => <div key={x.d} style={{ ...line, gridTemplateColumns: '48px 1fr 40px 30px' }}><span style={{ color: 'var(--o-ink2)' }}>{x.d}s</span><Bar v={pct(x)} max={1} color={x.titles ? tint : 'var(--o-other)'} /><b style={num}>{Math.round(pct(x) * 100)}%</b><b style={{ ...num, color: 'var(--o-gold)' }}>{x.titles ? `★${x.titles}` : ''}</b></div>)}
      </section>
      <section className="ocard">
        <h2>How far they went</h2>
        <p className="dek">{seasons.length} seasons by their last step.</p>
        {steps.map((s, i) => <div key={s.k} style={{ ...line, gridTemplateColumns: '140px 1fr 28px' }}><span style={{ color: 'var(--o-ink2)' }}>{s.k}</span><Bar v={s.n} max={most} color={i === 0 ? GOLD : 'var(--o-other)'} /><b style={num}>{s.n}</b></div>)}
      </section>
      <section className="ocard">
        <h2>The coaches</h2>
        <p className="dek">{pats ? 'Regular-season games' : 'Games'} won in full seasons in charge.</p>
        {coaches.map((c, i) => <div key={c.c} data-more={i >= 6 || undefined} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto 64px 30px' }}><span>{c.c}</span><small style={{ color: 'var(--o-ink3)' }}>{c.n} {c.n === 1 ? 'season' : 'seasons'}</small><b style={num}>{c.w}-{c.l}</b><b style={{ ...num, color: 'var(--o-gold)' }}>{c.titles ? `★${c.titles}` : ''}</b></div>)}
        <div className="osrc">Source: Wikipedia season lists</div>
      </section>
      {!pats && <FinalRank seasons={seasons} />}
    </>
  );
}

/** Where the last AP poll of each season left them. */
function FinalRank({ seasons }: { seasons: Season[] }) {
  // The poll began in 1936
  const l = seasons.filter(s => s.start >= 1936);
  const rows = ([['1st', 1, 1], ['2nd to 5th', 2, 5], ['6th to 10th', 6, 10], ['11th to 25th', 11, 25]] as const).map(([k, a, b]) => ({ k, n: l.filter(s => s.apRank != null && s.apRank >= a && s.apRank <= b).length }));
  const most = Math.max(1, ...rows.map(r => r.n));
  return (
    <section className="ocard">
      <h2>In the final AP poll</h2>
      <p className="dek">Ranked at the end of {rows.reduce((a, r) => a + r.n, 0)} seasons since the poll began in 1936.</p>
      {rows.map((r, i) => <div key={r.k} style={{ ...line, gridTemplateColumns: '92px 1fr 28px' }}><span style={{ color: 'var(--o-ink2)' }}>{r.k}</span><Bar v={r.n} max={most} color={i ? 'var(--o-other)' : GOLD} /><b style={num}>{r.n}</b></div>)}
      <div className="osrc">Source: Wikipedia season lists</div>
    </section>
  );
}
