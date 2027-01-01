// The NFL's own cards: the league at a glance on the Home screen, the games that decide the
// playoffs, and what sixty Super Bowls add up to.
import { Phased } from '../components/Phased';
import { Fragment, useMemo, type ReactNode } from 'react';
import { NflLogo, Score } from '../components/common';
import { newsTime, dayLong, dayShort, fmt, hhmm } from '../core/time';
import type { NewsItem } from '../core/types';
import type { NflSeasonFile, NflTeamInfo } from '../sources/nflData';
import type { NflLeader, NflStandingRow, NflWeek } from '../sources/nflLeague';
import { franchiseOf, pastSeason, teamInk, type NflTab } from './NflScreens';

const ME = 'NE';
const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;
const pc = (v: number) => (v > 0 && v < 1 ? '<1%' : v > 99 && v < 100 ? '>99%' : `${Math.round(v)}%`);
const rec = (r: { w: number; l: number; t: number }) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ''}`;
const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: color }} />;
const useTeams = (d: NflSeasonFile): Record<string, NflTeamInfo> => useMemo(() => Object.fromEntries(d.teams.map(t => [t.abbr, t])), [d]);

export interface NflHomeProps { d: NflSeasonFile | null; week: NflWeek | null; table: NflStandingRow[] | null; leaders: NflLeader[] | null; news: NewsItem[]; now: number; go: (tab: NflTab) => void; next: ReactNode }

/** The first screen: the whole league on one page, today and its history. Every card opens the screen with the detail. */
export function NflHome({ d, week, table, leaders, news, now, go, next }: NflHomeProps) {
  const Head = ({ children, to, label }: { children: ReactNode; to: NflTab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
  const sb = d?.history.superBowls ?? [], merged = sb.filter(s => s.n > 4);
  const nfc = merged.filter(s => s.wConf === 'N').length, afc = merged.length - nfc;
  const final = d?.games.find(g => g.type === 3 && g.wk === 5);
  const facts: [string, string][] = [['Founded', '1920'], ['Teams', '32, in two conferences'], ['Season', d ? `${d.season}${week ? `, ${week.label.toLowerCase()}` : ''}` : '–'], ['Super Bowl', final ? dayLong(Date.parse(final.start)) : 'February']];
  const steps = d ? calendar(d) : [];
  return (
    <Phased id="nfl">
      <section className="ocard" data-full>
        <div className="tm-club">
          <img src="https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png" alt="" />
          <div>
            <h2>National Football League</h2>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          {sb.length > 0 && <div className="tm-honours">{([[sb.length, 'Super Bowls played'], [nfc, 'Won by the NFC since 1970'], [afc, 'Won by the AFC']] as const).map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
        </div>
      </section>

      <Fragment key="next">{next}</Fragment>
      {d && <TitleRace d={d} head={<Head to="race" label="Playoff race">Who wins the Super Bowl</Head>} />}

      {table && (['AFC', 'NFC'] as const).map(c => <Seeds key={c} conf={c} table={table} head={<Head to="now" label="Games & standings">{c} playoff places</Head>} />)}

      {d && <Strongest d={d} head={<Head to="power" label="Power">The strongest teams</Head>} />}

      {leaders && leaders.length > 0 && <section className="ocard">
        <Head to="leaders" label="Leaders">Season leaders</Head>
        {leaders.map(c => <div key={c.cat}><div className="lab" style={{ margin: '6px 0 2px' }}>{c.label}</div>{c.rows.slice(0, 3).map((r, i) => <div key={r.name} data-more={i > 0 || undefined} style={{ display: 'grid', gridTemplateColumns: '1fr auto', padding: '2px 0', fontSize: 13, fontWeight: i ? 400 : 600 }}><span>{r.name} <small style={ink3}><NflLogo abbr={r.team} />{r.team}</small></span><Score as="b">{r.value}</Score></div>)}</div>)}
        <div className="osrc">Source: ESPN</div>
      </section>}

      {steps.length > 0 && <section className="ocard">
        <Head to="how" label="How it works">The road ahead</Head>
        {steps.filter(s => s.at == null || s.at > now - 864e5).map(s => <div key={s.name} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span><b style={{ fontWeight: 600 }}>{s.name}</b><br /><small style={ink3}>{s.what}</small></span><small style={{ color: 'var(--o-ink2)', ...num }}>{s.at ? dayShort(s.at) : 'To come'}</small></div>)}
        <div className="osrc">Dates: ESPN schedule</div>
      </section>}

      {news.length > 0 && <section className="ocard">
        <Head to="now" label="Games & standings">Headlines</Head>
        <div className="onews">{news.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}

      {d && sb.length > 0 && <>
        <Titles d={d} shown={8} head={<Head to="history" label="History">Most Super Bowls</Head>} />
        <section className="ocard">
          <Head to="history" label="History">The last champions</Head>
          {[...sb].reverse().slice(0, 16).map((s, i) => <div key={s.n} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '44px minmax(0, 1fr) auto' }}><small style={ink3}>{s.season}</small><span><b style={{ fontWeight: 600 }}><NflLogo abbr={franchiseOf(d, s.winner)} />{nick(s.winner)}</b> <small style={ink3}>over the {nick(s.loser)}</small></span><Score as="b">{s.ws}–{s.ls}</Score></div>)}
          <div className="osrc">By season; the game is played the February after. Source: Wikipedia</div>
        </section>
        <Best d={d} shown={8} head={<Head to="history" label="History">The best since 2002</Head>} />
      </>}
    </Phased>
  );
}

const nick = (name: string) => (/Football Team$/.test(name) ? 'Washington' : name.split(' ').slice(-1)[0]);

/** The rounds still to come, with their first day. */
export function calendar(d: NflSeasonFile): { name: string; at: number | null; what: string }[] {
  const reg = d.games.filter(g => g.type === 2), at = (wk: number) => { const g = d.games.find(x => x.type === 3 && x.wk === wk); return g ? Date.parse(g.start) : null; };
  const end = reg.length ? Date.parse(reg[reg.length - 1].start) : null;
  return [
    { name: 'Regular season ends', at: end, what: '18 weeks, 17 games each' },
    { name: 'Wild Card round', at: at(1), what: 'Seeds 2 to 7; the top seeds rest' },
    { name: 'Divisional round', at: at(2), what: 'Eight teams left' },
    { name: 'Conference championships', at: at(3), what: 'The AFC and NFC titles' },
    { name: 'Super Bowl', at: at(5), what: 'One game, neutral site' },
  ];
}

/** Title odds, best first. */
export function TitleRace({ d, head }: { d: NflSeasonFile; head: ReactNode }) {
  const T = useTeams(d);
  const list = Object.entries(d.fpi).filter(([, f]) => f.title > 0).sort((a, b) => b[1].title - a[1].title), top = Math.max(1, list[0]?.[1].title ?? 1);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Chance of winning it all, from ESPN's simulations of the rest of the season.</p>
      {list.slice(0, 14).map(([a, f], i) => <div key={a} data-more={i >= 6 || undefined} style={{ display: 'grid', gridTemplateColumns: '112px 1fr 40px', gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13, fontWeight: a === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><NflLogo abbr={a} />{T[a]?.short ?? a}</span><Bar v={f.title} max={top} color={teamInk(T[a])} /><b style={num}>{pc(f.title)}</b></div>)}
      <div className="osrc">Source: ESPN Football Power Index</div>
    </section>
  );
}

/** One conference's playoff places if the season ended today. */
export function Seeds({ conf, table, head, detail = false }: { conf: 'AFC' | 'NFC'; table: NflStandingRow[]; head?: ReactNode; detail?: boolean }) {
  const mine = table.filter(r => r.conf === conf), inside = mine.filter(r => r.seed && r.seed <= 7).sort((a, b) => a.seed! - b.seed!);
  const hunt = mine.filter(r => !r.seed || r.seed > 7).sort((a, b) => b.pct - a.pct || b.diff - a.diff).slice(0, detail ? 5 : 3);
  if (!inside.length) return null;
  const line = (r: NflStandingRow, i: number, out: boolean) => (
    <div key={r.id} data-more={(out && (!detail || i >= 3)) || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px minmax(0, 1fr) auto', color: out ? 'var(--o-ink3)' : r.abbr === ME ? 'var(--o-ink)' : 'var(--o-ink2)', fontWeight: r.abbr === ME ? 700 : 400 }}>
      <b>{out ? '' : r.seed}</b>
      <span><NflLogo abbr={r.abbr} />{detail ? r.name : r.name.split(' ').slice(-1)[0]} <small style={ink3}>{out ? 'in the hunt' : r.seed! <= 4 ? `${r.div.replace(`${conf} `, '')} leader${r.seed === 1 ? ', bye' : ''}` : 'wild card'}</small></span>
      <Score as="b">{rec(r)}</Score>
    </div>
  );
  return (
    <section className="ocard">
      {head ?? <><h2>{conf}: if the season ended today</h2><p className="dek">Four division leaders, then three wild cards. The top seed has a bye.</p></>}
      {inside.map((r, i) => line(r, i, false))}
      {hunt.map((r, i) => line(r, i, true))}
      <div className="osrc">Source: ESPN standings</div>
    </section>
  );
}

function Strongest({ d, head }: { d: NflSeasonFile; head: ReactNode }) {
  const T = useTeams(d), list = Object.entries(d.fpi).sort((a, b) => b[1].fpi - a[1].fpi);
  return (
    <section className="ocard">
      {head}
      <p className="dek">Power index: the margin expected against an average team on a neutral field.</p>
      {list.slice(0, 14).map(([a, f], i) => <div key={a} data-more={i >= 6 || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px 1fr auto 44px', fontWeight: a === ME ? 700 : 400 }}><span style={ink3}>{i + 1}</span><span><NflLogo abbr={a} />{T[a]?.short ?? a}</span><small style={ink3}>{f.projW.toFixed(1)} wins</small><b style={num}>{f.fpi > 0 ? '+' : ''}{f.fpi.toFixed(1)}</b></div>)}
      <div className="osrc">Source: ESPN, with the wins projected for the season</div>
    </section>
  );
}

/** The next games where a place in the playoffs is still open. */
export function Decisive({ d, now }: { d: NflSeasonFile; now: number }) {
  const T = useTeams(d);
  const open = (a: string) => { const p = d.fpi[a]?.playoff ?? 0; return p >= 1 && p <= 99 ? 1 - Math.abs(p - 50) / 50 : 0; };
  const list = d.games.filter(g => g.type === 2 && g.st === 'pre' && Date.parse(g.start) > now - 4 * 3600e3 && open(g.h) + open(g.a) > 0).sort((a, b) => a.wk - b.wk || open(b.h) + open(b.a) - open(a.h) - open(a.a));
  if (!list.length) return null;
  const who = (a: string) => { const p = d.fpi[a]?.playoff; return <span style={{ fontWeight: a === ME ? 700 : 400 }}><NflLogo abbr={a} />{T[a]?.short ?? a} <small style={ink3}>{p == null ? '' : pc(p)}</small></span>; };
  return (
    <section className="ocard">
      <h2>The games that decide it</h2>
      <p className="dek">Games left with a playoff place still open, the most uncertain first; next to each team, its chance of making it.</p>
      {list.map((g, i) => <div key={g.id} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '84px minmax(0, 1fr)' }}><small style={ink3}>Week {g.wk}<br />{/TBD/.test(g.detail) ? 'Time to come' : `${fmt(Date.parse(g.start), { weekday: 'short' })} ${hhmm(Date.parse(g.start))}`}</small><span>{who(g.a)} @ {who(g.h)}</span></div>)}
      <div className="osrc">Source: ESPN Football Power Index</div>
    </section>
  );
}

/** What is left to play: a hard finish can still cost a place. */
export function Schedules({ d }: { d: NflSeasonFile }) {
  const T = useTeams(d);
  const list = Object.entries(d.fpi).filter(([, f]) => f.sosRemRank != null && f.playoff >= 1).sort((a, b) => a[1].sosRemRank! - b[1].sosRemRank!);
  if (!list.length || !d.games.some(g => g.type === 2 && g.st === 'pre')) return null;
  return (
    <section className="ocard">
      <h2>Who has the hardest finish</h2>
      <p className="dek">The teams still in the race by the strength of the opponents left: the longer the bar, the harder.</p>
      {list.map(([a, f], i) => <div key={a} data-more={i >= 8 || undefined} style={{ display: 'grid', gridTemplateColumns: '112px 1fr 40px', gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13, fontWeight: a === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><NflLogo abbr={a} />{T[a]?.short ?? a}</span><Bar v={33 - f.sosRemRank!} max={32} color={a === ME ? teamInk(T[a]) : 'var(--o-other)'} /><b style={num}>{f.sosRemRank}</b></div>)}
      <div className="osrc">Rank among the 32 schedules, 1 is the hardest. Source: ESPN</div>
    </section>
  );
}

export function Titles({ d, head, shown = 40 }: { d: NflSeasonFile; head: ReactNode; shown?: number }) {
  const sb = d.history.superBowls;
  const tally = d.teams.map(t => ({ t, w: sb.filter(s => franchiseOf(d, s.winner) === t.abbr).length, l: sb.filter(s => franchiseOf(d, s.loser) === t.abbr).length })).sort((a, b) => b.w - a.w || b.l - a.l);
  const max = Math.max(1, ...tally.map(x => x.w + x.l));
  return (
    <section className="ocard">
      {head}
      <p className="dek">Solid bars are titles, light bars lost Super Bowls. Teams that moved count with today's franchise.</p>
      {tally.map(({ t, w, l }, i) => (
        <div key={t.abbr} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: '112px 1fr 40px', gap: 8, alignItems: 'center', fontSize: 12.5, padding: '2.5px 0', fontWeight: t.abbr === ME ? 700 : 400 }}>
          <span style={{ whiteSpace: 'nowrap' }}><NflLogo abbr={t.abbr} />{t.short}</span>
          <span style={{ display: 'flex', height: 10 }}><i style={{ width: `${(w / max) * 100}%`, background: teamInk(t), borderRadius: '2px 0 0 2px' }} /><i style={{ width: `${(l / max) * 100}%`, background: teamInk(t), opacity: 0.3 }} /></span>
          <span style={{ ...num, color: 'var(--o-ink2)' }}>{w}–{l}</span>
        </div>
      ))}
      <div className="osrc">Source: Wikipedia, List of Super Bowl champions</div>
    </section>
  );
}

/** Winning percentage over all the seasons with 32 teams. */
export function Best({ d, head, shown = 12 }: { d: NflSeasonFile; head: ReactNode; shown?: number }) {
  const list = d.teams.map(t => { const s = Object.keys(d.history.seasons).flatMap(y => pastSeason(d, y, t.abbr) ?? []); const w = s.reduce((a, x) => a + (x.w ?? 0), 0), l = s.reduce((a, x) => a + (x.l ?? 0), 0), ties = s.reduce((a, x) => a + (x.t ?? 0), 0); return { t, w, l, n: s.length, pct: (w + ties / 2) / Math.max(1, w + l + ties) }; }).filter(x => x.n > 1).sort((a, b) => b.pct - a.pct);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Share of regular-season games won since the league went to 32 teams.</p>
      {list.map(({ t, w, l, pct }, i) => <div key={t.abbr} data-more={i >= shown || undefined} style={{ display: 'grid', gridTemplateColumns: '112px 1fr 60px 36px', gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13, fontWeight: t.abbr === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><NflLogo abbr={t.abbr} />{t.short}</span><Bar v={pct} max={1} color={teamInk(t)} /><small style={{ ...num, ...ink3 }}>{w}-{l}</small><b style={num}>{Math.round(pct * 100)}%</b></div>)}
      <div className="osrc">Source: ESPN standings</div>
    </section>
  );
}

/** Sixty finals in a few numbers. */
export function SuperBowlRecords({ d }: { d: NflSeasonFile }) {
  const sb = d.history.superBowls;
  if (!sb.length) return null;
  const top = (f: (s: typeof sb[number]) => number) => sb.reduce((a, s) => (f(s) > f(a) ? s : a));
  const line = (label: string, s: typeof sb[number], v: string) => ({ label, v, what: `${s.roman}, ${nick(s.winner)} ${s.ws}–${s.ls} ${nick(s.loser)}` });
  const wide = top(s => s.ws - s.ls), close = top(s => s.ls - s.ws), many = top(s => s.ws + s.ls), few = top(s => -s.ws - s.ls), most = top(s => s.ws), least = top(s => -s.ls);
  const wins = (c: string) => sb.filter(s => s.n > 4 && s.wConf === c);
  let run = 0, best = { n: 0, c: '', from: '', to: '' }, start = '';
  sb.forEach((s, i) => { if (i && sb[i - 1].wConf === s.wConf) run++; else { run = 1; start = s.roman; } if (run > best.n) best = { n: run, c: s.wConf, from: start, to: s.roman }; });
  const venues = Object.entries(sb.reduce<Record<string, number>>((a, s) => { if (s.venue) a[s.venue] = (a[s.venue] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])[0];
  const lines = [line('Widest win', wide, `${wide.ws - wide.ls} points`), line('Closest', close, `${close.ws - close.ls} ${close.ws - close.ls === 1 ? 'point' : 'points'}`), line('Most points', many, String(many.ws + many.ls)), line('Fewest points', few, String(few.ws + few.ls)), line('Most by a winner', most, String(most.ws)), line('Fewest by a loser', least, String(least.ls)),
    { label: 'Longest run of a conference', v: `${best.n} in a row`, what: `${best.c === 'N' ? 'NFC' : 'AFC'}, ${best.from} to ${best.to}` }, { label: 'Since the 1970 merger', v: `${wins('N').length}–${wins('A').length}`, what: 'NFC against AFC' }, ...(venues ? [{ label: 'Most used stadium', v: `${venues[1]} times`, what: venues[0] }] : [])];
  return <section className="ocard"><h2>Super Bowl records</h2>{lines.map(x => <div key={x.label} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span>{x.label}<br /><small style={ink3}>{x.what}</small></span><b style={{ ...num, fontWeight: 600 }}>{x.v}</b></div>)}<div className="osrc">Source: Wikipedia, List of Super Bowl champions</div></section>;
}

/** Every Super Bowl, latest first, in columns. */
export function EverySuperBowl({ d }: { d: NflSeasonFile }) {
  const T = useTeams(d);
  return (
    <section className="ocard" data-full>
      <h2>Every Super Bowl</h2>
      <div style={{ columns: '330px', columnGap: 28 }}>
        {[...d.history.superBowls].reverse().map(s => {
          const w = franchiseOf(d, s.winner), l = franchiseOf(d, s.loser), me = w === ME || l === ME;
          return (
            <div key={s.n} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '52px minmax(0, 1fr) auto', background: me ? 'var(--o-accent-soft)' : undefined }}>
              <b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{s.roman}</b>
              <span>{T[w] && <NflLogo abbr={w} />}<b style={{ fontWeight: 600 }}>{s.winner}</b><br /><small style={ink3}>over the {s.loser}<br />{fmt(Date.parse(s.date), { day: 'numeric', month: 'short', year: 'numeric' })}{s.venue ? ` · ${s.venue}` : ''}</small></span>
              <b style={num}>{s.ws}–{s.ls}</b>
            </div>
          );
        })}
      </div>
      <div className="osrc">Source: Wikipedia, List of Super Bowl champions</div>
    </section>
  );
}
