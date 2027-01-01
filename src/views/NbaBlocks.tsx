// The NBA's own cards: the league at a glance on the Home screen, the form of the teams,
// the forecasts, the leaders, and what eighty Finals add up to.
import { Phased } from '../components/Phased';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Score } from '../components/common';
import { Spaghetti } from '../components/power';
import { newsTime } from '../core/time';
import type { NewsItem } from '../core/types';
import type { ConfRow, NbaData } from '../sources/nba';
import { seasonLabel, type NbaPlayer, type NbaSeasonFile, type NbaTeamInfo } from '../sources/nbaSeason';
import { NbaLogo, franchise, marketTeam, nbaInk, type NbaTab } from './NbaScreens';

const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;
const bars = (last: string, first = '118px') => ({ display: 'grid', gridTemplateColumns: `${first} 1fr ${last}`, gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }) as const;
const cut = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
const sg = (v: number, d = 1) => `${v > 0 ? '+' : ''}${v.toFixed(d)}`;
const pct3 = (v: number) => v.toFixed(3).replace(/^0/, '');
const chance = (v: number) => (v > 0 && v < 1 ? '<1%' : v > 99 && v < 100 ? '>99%' : `${Math.round(v)}%`);
const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${Math.max(0, v / max) * 100}%`, minWidth: v > 0 ? 3 : 0, background: color }} />;
/** A bar left or right of zero */
const Swing = ({ v, max }: { v: number; max: number }) => <span style={{ position: 'relative', height: 10 }}><i style={{ position: 'absolute', left: '50%', top: -3, width: 1, height: 16, background: 'var(--o-line)' }} /><i style={{ position: 'absolute', height: 10, borderRadius: 2, left: `${50 + Math.min(0, v / max) * 50}%`, width: `${Math.abs(v / max) * 50}%`, background: v >= 0 ? 'var(--o-s1)' : 'var(--o-s2)' }} /></span>;
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const useT = (d: NbaSeasonFile): Record<string, NbaTeamInfo | undefined> => useMemo(() => Object.fromEntries(d.teams.map(t => [t.abbr, t])), [d]);

export type Conf = { name: 'East' | 'West'; rows: ConfRow[] };
export interface NbaHomeProps { d: NbaSeasonFile | null; nba: NbaData; confs: Conf[]; final: boolean; news: NewsItem[]; now: number; go: (tab: NbaTab) => void; next: ReactNode; spotlight: ReactNode }

/** The first screen: the whole league on one page, today and its history. Every card opens the screen with the detail. */
export function NbaHome({ d, nba, confs, final, news, now, go, next, spotlight }: NbaHomeProps) {
  const Head = ({ children, to, label }: { children: ReactNode; to: NbaTab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
  const fin = d?.history.finals ?? [], won = (c: string) => fin.filter(f => f.conf === c).length;
  const facts: [string, string][] = [['Founded', '1946'], ['Teams', '30, in two conferences'], ['Season', `${seasonLabel(nba.season)}, ${{ off: 'finished', pre: 'about to start', regular: `week ${nba.week ?? '–'}`, post: 'the playoffs' }[nba.phase]}`]];
  return (
    <Phased id="nba">
      <section className="ocard" data-full>
        <div className="tm-club">
          <img className="lg-light" src="https://a.espncdn.com/i/teamlogos/leagues/500/nba.png" alt="" /><img className="lg-dark" src="https://a.espncdn.com/i/teamlogos/leagues/500-dark/nba.png" alt="" />
          <div>
            <h2>National Basketball Association</h2>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          {fin.length > 0 && <div className="tm-honours">{([[fin.length, 'Finals played'], [won('East'), 'Won by the East'], [won('West'), 'Won by the West']] as const).map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
        </div>
      </section>

      <Fragment key="next">{next}</Fragment>
      <Fragment key="spotlight">{spotlight}</Fragment>
      {confs.map(c => <Seeds key={c.name} c={c} head={<Head to="now" label="Games & standings">{c.name}: {final ? 'the final table' : 'if the season ended today'}</Head>} />)}
      {d && <>
        <NetRating d={d} shown={7} head={<Head to="power" label="Power">The strongest teams</Head>} />
        {d.markets.KXNBA && <TitleOdds d={d} shown={6} head={<Head to="awards" label="Awards race">Who wins the title</Head>} />}
        {d.markets.KXNBAMVP && <Award d={d} k="KXNBAMVP" shown={5} head={<Head to="awards" label="Awards race">The MVP race</Head>} />}
        <StatBars d={d} shown={7} v={p => p.pts / p.g} head={<Head to="players" label="Players">Points per game</Head>} />
      </>}
      {news.length > 0 && <section className="ocard">
        <Head to="now" label="Games & standings">Headlines</Head>
        <div className="onews">{news.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}
      {d && fin.length > 0 && <>
        <Titles d={d} shown={8} head={<Head to="history" label="History">Most titles</Head>} />
        <section className="ocard">
          <Head to="history" label="History">The last champions</Head>
          {[...fin].reverse().slice(0, 18).map((f, i) => { const w = franchise(d, f.winner), l = franchise(d, f.loser); return <div key={f.year} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '40px minmax(0, 1fr) auto' }}><small style={ink3}>{f.year}</small><span><b style={{ fontWeight: 600 }}>{w && <NbaLogo abbr={w.abbr} />}{w?.short ?? f.winner}</b> <small style={ink3}>over the {l?.short ?? f.loser}</small></span><Score as="b">{f.games ?? ''}</Score></div>; })}
          <Src>Source: Wikipedia</Src>
        </section>
        <Best d={d} shown={8} head={<Head to="history" label="History">The best since 2004–05</Head>} />
      </>}
    </Phased>
  );
}

/** One conference: six straight to the playoffs, four in the play-in. */
function Seeds({ c, head }: { c: Conf; head: ReactNode }) {
  return (
    <section className="ocard">
      {head}
      {c.rows.slice(0, 15).map((r, i) => { const seed = r.seed ?? i + 1; return <div key={r.id} data-more={i >= 10 || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px minmax(0, 1fr) auto', ...(seed > 6 ? { color: seed > 10 ? 'var(--o-ink3)' : 'var(--o-ink2)' } : {}) }}><b>{seed}</b><span><NbaLogo abbr={r.abbr} />{r.name}{seed > 6 && seed <= 10 && <small style={ink3}> play-in</small>}</span><Score as="b">{r.w}-{r.l}</Score></div>; })}
      <Src>Source: ESPN standings</Src>
    </section>
  );
}

export function NetRating({ d, head, shown }: { d: NbaSeasonFile; head: ReactNode; shown: number }) {
  const T = useT(d), list = Object.entries(d.power).filter(([, p]) => p.net > 0).sort((a, b) => b[1].net - a[1].net);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Net rating: points better than the opponents per 100 possessions.</p>
      {list.map(([a, p], i) => <div key={a} data-more={i >= shown || undefined} style={{ ...bars('48px'), gridTemplateColumns: '118px 1fr 44px 42px' }}><span style={cut}><NbaLogo abbr={a} />{T[a]?.short}</span><Bar v={p.net} max={list[0][1].net} color={nbaInk(T[a])} /><small style={{ ...num, ...ink3 }}><Score>{p.w}-{p.l}</Score></small><b style={num}>{sg(p.net)}</b></div>)}
      <Src>Computed from ESPN box scores</Src>
    </section>
  );
}

export function TitleOdds({ d, head, shown }: { d: NbaSeasonFile; head: ReactNode; shown: number }) {
  const rows = d.markets.KXNBA?.rows ?? [], teams = rows.map(r => ({ r, t: marketTeam(d, r.name) })), max = Math.max(1, ...teams.map(({ r, t }) => Math.max(r.p, t ? d.bpi[t.abbr]?.title ?? 0 : 0)));
  if (!rows.length) return null;
  const key = (c: string, l: string) => <span style={{ marginRight: 12 }}><i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: c, marginRight: 6 }} />{l}</span>;
  return (
    <section className="ocard">
      {head}
      <p className="dek">{key('var(--o-s4)', 'Kalshi market')}{key('var(--o-s1)', 'ESPN forecast')}</p>
      {teams.map(({ r, t }, i) => { const e = t ? d.bpi[t.abbr]?.title ?? null : null; return <div key={r.name} data-more={i >= shown || undefined} style={{ ...bars('48px'), gridTemplateColumns: '118px 1fr 40px 40px' }}><span style={cut}>{t && <NbaLogo abbr={t.abbr} />}{t?.short ?? r.name}</span><span style={{ display: 'grid', gap: 2 }}><i style={{ height: 6, borderRadius: 2, width: `${(r.p / max) * 100}%`, background: 'var(--o-s4)' }} /><i style={{ height: 6, borderRadius: 2, width: `${((e ?? 0) / max) * 100}%`, background: 'var(--o-s1)' }} /></span><b style={num}>{chance(r.p)}</b><span style={{ ...num, color: 'var(--o-ink2)' }}>{e == null ? '–' : chance(e)}</span></div>; })}
      <Src>Sources: Kalshi (midpoint of bid and ask), ESPN BPI</Src>
    </section>
  );
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** One award: the market's chance for each candidate, with points, rebounds and assists per game. */
export function Award({ d, k, head, shown }: { d: NbaSeasonFile; k: string; head?: ReactNode; shown: number }) {
  const m = d.markets[k], rows = (m?.rows ?? []).filter(r => !/^Tie/.test(r.name)), max = Math.max(1, ...rows.map(r => r.p));
  if (!rows.length) return null;
  return (
    <section className="ocard">
      {head ?? <h2>{m.label}</h2>}
      {rows.map((r, i) => { const s = d.players.find(p => plain(p.name) === plain(r.name)); return <div key={r.name} data-more={i >= shown || undefined} style={{ ...bars('40px', '168px'), borderTop: '1px solid var(--o-line)', padding: '5px 0' }}><span style={{ ...cut, lineHeight: 1.35 }}>{s && <NbaLogo abbr={s.team} />}{r.name}{s && <><br /><small style={ink3}>{[s.pts, s.reb, s.ast].map(v => (v / s.g).toFixed(1)).join(' / ')}</small></>}</span><Bar v={r.p} max={max} color="var(--o-s1)" /><b style={num}>{chance(r.p)}</b></div>; })}
      <Src>Source: Kalshi · points / rebounds / assists per game</Src>
    </section>
  );
}

/** A forecast market, week after week. */
export function MarketLines({ d, k, title, dek }: { d: NbaSeasonFile; k: string; title: string; dek: string }) {
  const hist = d.marketHistory, T = useT(d);
  const rows = (d.markets[k]?.rows ?? []).slice(0, 8);
  if (!rows.length) return null;
  return (
    <section className="ocard" data-wide>
      <h2>{title}</h2>
      <p className="dek">{hist.length >= 2 ? dek : 'The Observer records the market once a week; the chart fills in from next week.'}</p>
      {hist.length >= 2 && <Spaghetti zero={false} fmt={v => `${Math.round(v)}%`} steps={hist.map(h => `Wk ${h.wk}`)} series={rows.map((r, i) => { const t = k === 'KXNBA' ? marketTeam(d, r.name) : undefined; return { id: r.name, label: t?.short ?? r.name.replace(/ (Jr\.|Sr\.|I{2,3}|IV)$/, '').split(' ').slice(-1)[0], values: hist.map(h => h.t[k]?.[r.name] ?? null), color: i < 5 ? (t ? nbaInk(T[t.abbr]) : ['var(--o-s1)', 'var(--o-s2)', 'var(--o-s3)', 'var(--o-s4)', 'var(--o-ink2)'][i]) : undefined }; })} />}
      <Src>Source: Kalshi, recorded weekly</Src>
    </section>
  );
}

/** Regulars only: enough games, minutes and shots for the rates to mean something. */
export function regulars(d: NbaSeasonFile) {
  const maxG = Math.max(1, ...d.players.map(p => p.g)), minG = Math.max(2, Math.round(maxG * 0.6));
  return { minG, list: d.players.filter(p => p.g >= Math.min(minG, maxG) && p.min / p.g >= 20 && p.fga / p.g >= 5) };
}

export function StatBars({ d, head, dek, v, text = x => x.toFixed(1), shown = 8 }: { d: NbaSeasonFile; head: ReactNode; dek?: string; v: (p: NbaPlayer) => number; text?: (v: number) => string; shown?: number }) {
  const T = useT(d), rows = regulars(d).list.map(p => ({ p, x: v(p) })).filter(r => r.x > 0).sort((a, b) => b.x - a.x).slice(0, 18);
  if (!rows.length) return null;
  return (
    <section className="ocard">
      {head}
      {dek && <p className="dek">{dek}</p>}
      {rows.map(({ p, x }, i) => <div key={p.id} data-more={i >= shown || undefined} style={bars('44px', '170px')}><span style={cut}><NbaLogo abbr={p.team} />{p.name}</span><Bar v={x} max={rows[0].x} color={nbaInk(T[p.team])} /><b style={num}>{text(x)}</b></div>)}
      <Src>Computed from ESPN box scores</Src>
    </section>
  );
}

/** Net rating over the last ten games: who is hot and who is not. */
export function Form({ d }: { d: NbaSeasonFile }) {
  const T = useT(d), N = 10;
  const list = Object.entries(d.power).filter(([, p]) => p.log.length >= N).map(([a, p]) => { const l = p.log.slice(-N), w = l.filter(g => g.pts > g.opp_pts).length; return { a, w, v: l.reduce((s, g) => s + g.ortg - g.drtg, 0) / N }; }).sort((x, y) => y.v - x.v);
  if (list.length < 20) return null;
  const max = Math.max(...list.map(x => Math.abs(x.v))), half = Math.ceil(list.length / 2);
  // Best and worst five always, the ones in between only if there is room: from the ends inwards
  return (
    <section className="ocard">
      <h2>Hot and cold</h2>
      <p className="dek">Net rating over the last ten games: the best and the worst form in the league.</p>
      {list.map((x, i) => <div key={x.a} data-more={(i >= 5 && i < list.length - 5) || undefined} style={{ ...bars('48px'), gridTemplateColumns: '118px 1fr 36px 46px', marginTop: i === half ? 4 : 0 }}><span style={cut}><NbaLogo abbr={x.a} />{T[x.a]?.short}</span><Swing v={x.v} max={max} /><small style={{ ...num, ...ink3 }}><Score>{x.w}-{N - x.w}</Score></small><b style={num}>{sg(x.v)}</b></div>)}
      <Src>Computed from ESPN box scores</Src>
    </section>
  );
}

/** The teams whose place in the playoffs is still open. */
export function Bubble({ d }: { d: NbaSeasonFile }) {
  const T = useT(d), all = Object.entries(d.bpi).filter(([, b]) => b.playoffs != null).sort((a, b) => b[1].playoffs - a[1].playoffs);
  const open = all.filter(([, b]) => b.playoffs >= 2 && b.playoffs <= 98), sure = all.filter(([, b]) => b.playoffs > 98).length;
  if (open.length < 4) return null;
  return (
    <section className="ocard">
      <h2>Who gets into the playoffs</h2>
      <p className="dek">ESPN's chance for the teams still in doubt. {sure} are all but in, {all.length - sure - open.length} all but out.</p>
      {open.map(([a, b], i) => <div key={a} data-more={i >= 9 || undefined} style={bars('42px')}><span style={cut}><NbaLogo abbr={a} />{T[a]?.short}</span><Bar v={b.playoffs} max={100} color={nbaInk(T[a])} /><b style={num}>{chance(b.playoffs)}</b></div>)}
      <Src>Source: ESPN BPI</Src>
    </section>
  );
}

/** How far a team can go. */
export function Outlook({ d, t }: { d: NbaSeasonFile; t: NbaTeamInfo }) {
  const b = d.bpi[t.abbr];
  if (!b) return null;
  return (
    <section className="ocard">
      <h2>How far they can go</h2>
      <p className="dek">ESPN's simulations of the rest of the season: {b.projW.toFixed(0)} wins expected.</p>
      {([['Playoffs', b.playoffs], ['Conference semifinals', b.semis], ['Conference finals', b.confFinal], ['NBA Finals', b.finals], ['Champions', b.title]] as const).map(([k, v]) => <div key={k} style={bars('46px', '146px')}><span>{k}</span><Bar v={v} max={100} color={nbaInk(t)} /><b style={num}>{chance(v)}</b></div>)}
      <Src>Source: ESPN BPI</Src>
    </section>
  );
}

/** Where and when a team is at its best. */
export function Splits({ d, t }: { d: NbaSeasonFile; t: NbaTeamInfo }) {
  const p = d.power[t.abbr];
  if (!p) return null;
  const groups: [string, [string, number | null][]][] = [
    ['Net rating', [['At home', p.home.net], ['On the road', p.away.net], ['Rested', p.rested.net], ['Back-to-back', p.b2b.net]]],
    ['Average margin', [...p.quarters.slice(0, 4).map((q, i) => [`${['1st', '2nd', '3rd', '4th'][i]} quarter`, q] as [string, number | null]), ['Clutch time', p.clutch.net]]],
  ];
  return (
    <section className="ocard">
      <h2>When they are at their best</h2>
      {groups.map(([g, list]) => { const max = Math.max(1, ...list.map(([, v]) => Math.abs(v ?? 0))); return <div key={g}><div className="lab" style={{ margin: '8px 0 2px' }}>{g}</div>{list.filter(([, v]) => v != null).map(([k, v]) => <div key={k} style={bars('46px')}><span>{k}</span><Swing v={v!} max={max} /><b style={num}>{sg(v!)}</b></div>)}</div>; })}
      <Src>Close games (five points or fewer): {p.close.w} won, {p.close.l} lost. Computed from ESPN box scores</Src>
    </section>
  );
}

export function Titles({ d, head, shown = 40 }: { d: NbaSeasonFile; head: ReactNode; shown?: number }) {
  const fin = d.history.finals;
  const tally = d.teams.map(t => ({ t, w: fin.filter(f => franchise(d, f.winner)?.abbr === t.abbr).length, l: fin.filter(f => franchise(d, f.loser)?.abbr === t.abbr).length })).sort((a, b) => b.w - a.w || b.l - a.l), max = Math.max(1, ...tally.map(x => x.w + x.l));
  return (
    <section className="ocard">
      {head}
      <p className="dek">Solid bars are titles, light bars lost Finals. Teams that moved count with today's name.</p>
      {tally.map(({ t, w, l }, i) => <div key={t.abbr} data-more={i >= shown || undefined} style={{ ...bars('48px'), fontSize: 12.5, padding: '2.5px 0' }}><span style={cut}><NbaLogo abbr={t.abbr} />{t.short}</span><span style={{ display: 'flex', height: 10 }}><i style={{ width: `${(w / max) * 100}%`, background: nbaInk(t), borderRadius: '2px 0 0 2px' }} /><i style={{ width: `${(l / max) * 100}%`, background: nbaInk(t), opacity: 0.3 }} /></span><span style={{ ...num, color: 'var(--o-ink2)' }}>{w}–{l}</span></div>)}
      <Src>Source: Wikipedia, List of NBA champions</Src>
    </section>
  );
}

/** Winning percentage over the seasons since the league reached 30 teams. */
export function Best({ d, head, shown = 40 }: { d: NbaSeasonFile; head: ReactNode; shown?: number }) {
  const years = Object.values(d.history.seasons);
  const list = d.teams.map(t => { const s = years.map(y => y[t.abbr]).filter(Boolean), w = s.reduce((a, x) => a + x.w, 0), l = s.reduce((a, x) => a + x.l, 0); return { t, w, l, p: w / Math.max(1, w + l) }; }).filter(x => x.w + x.l > 0).sort((a, b) => b.p - a.p);
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Share of regular-season games won, last completed season included.</p>
      {list.map(({ t, p }, i) => <div key={t.abbr} data-more={i >= shown || undefined} style={{ ...bars('40px'), fontSize: 12.5, padding: '2.5px 0' }}><span style={cut}><NbaLogo abbr={t.abbr} />{t.short}</span><Bar v={p} max={0.7} color={nbaInk(t)} /><b style={num}>{pct3(p)}</b></div>)}
      <Src>Source: ESPN standings</Src>
    </section>
  );
}

/** The Finals in a few numbers. */
export function FinalsRecords({ d }: { d: NbaSeasonFile }) {
  const fin = d.history.finals;
  if (fin.length < 2) return null;
  const name = (n: string) => franchise(d, n)?.short ?? n;
  let run = 0, best = { n: 0, who: '', from: 0, to: 0 };
  fin.forEach((x, i) => { run = i && name(fin[i - 1].winner) === name(x.winner) ? run + 1 : 1; if (run > best.n) best = { n: run, who: name(x.winner), from: fin[i - run + 1].year, to: x.year }; });
  const pairs = Object.entries(fin.reduce<Record<string, number>>((a, x) => { const k = [name(x.winner), name(x.loser)].sort().join(' and '); a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1])[0];
  const last = d.teams.map(t => ({ t, y: Math.max(0, ...fin.filter(x => franchise(d, x.winner)?.abbr === t.abbr).map(x => x.year)) })), never = last.filter(x => !x.y), oldest = last.filter(x => x.y).sort((a, b) => a.y - b.y)[0];
  const sweeps = fin.filter(x => x.games === '4–0'), seven = fin.filter(x => x.games === '4–3'), end = fin[fin.length - 1].year, ten = new Set(fin.slice(-10).map(x => name(x.winner))).size;
  const lines: [string, string, string | number][] = [
    ['Titles in a row', `${best.who}, ${best.from} to ${best.to}`, best.n],
    ['Most played Finals', pairs[0], `${pairs[1]} times`],
    ...(seven.length ? [['Went to a seventh game', `Last in ${seven[seven.length - 1].year}`, seven.length] as [string, string, number]] : []),
    ...(sweeps.length ? [['Won 4–0', `Last in ${sweeps[sweeps.length - 1].year}, ${name(sweeps[sweeps.length - 1].winner)}`, sweeps.length] as [string, string, number]] : []),
    ['Different champions', 'In the last ten Finals', ten],
    ...(oldest ? [['Longest wait since a title', `${oldest.t.short}, champions in ${oldest.y}`, `${end - oldest.y} years`] as [string, string, string]] : []),
    ['Never won one', never.map(x => x.t.short).join(', '), never.length],
  ];
  return <section className="ocard"><h2>Finals records</h2>{lines.map(([a, b, v]) => <div key={a} style={{ ...row, gridTemplateColumns: 'minmax(0, 1fr) auto' }}><span>{a}<br /><small style={ink3}>{b}</small></span><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}<Src>Source: Wikipedia, List of NBA champions</Src></section>;
}

/** Which conference won, decade by decade. */
export function ByDecade({ d }: { d: NbaSeasonFile }) {
  const fin = d.history.finals, tens = [...new Set(fin.map(x => Math.floor(x.year / 10) * 10))].sort((a, b) => b - a);
  if (!tens.length) return null;
  const E = 'var(--o-s1)', W = 'var(--o-s2)', dot = (c: string) => <i style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: c, marginRight: 6 }} />;
  return (
    <section className="ocard">
      <h2>Titles by decade</h2>
      <p className="dek">{dot(E)}East <span style={{ marginLeft: 12 }}>{dot(W)}West</span></p>
      {tens.map(t => { const of = (c: string) => fin.filter(x => x.year >= t && x.year < t + 10 && x.conf === c).length, e = of('East'), w = of('West'); return <div key={t} style={bars('36px', '48px')}><span>{t}s</span><span style={{ display: 'flex', gap: 2, height: 10 }}><i style={{ width: `${e * 10}%`, background: E, borderRadius: 2 }} /><i style={{ width: `${w * 10}%`, background: W, borderRadius: 2 }} /></span><b style={num}>{e}–{w}</b></div>; })}
      <Src>Two divisions until 1970, conferences since 1971. Source: Wikipedia</Src>
    </section>
  );
}

/** Every Finals, latest first, in columns. */
export function EveryFinals({ d }: { d: NbaSeasonFile }) {
  return (
    <section className="ocard" data-full>
      <h2>Every Finals</h2>
      <div style={{ columns: '300px', columnGap: 28 }}>
        {[...d.history.finals].reverse().map(x => { const w = franchise(d, x.winner); return <div key={x.year} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '40px minmax(0, 1fr) auto' }}><b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{x.year}</b><span><b style={{ fontWeight: 600 }}>{w && <NbaLogo abbr={w.abbr} />}{x.winner}</b> <small style={ink3}>{x.conf}<br />over the {x.loser}</small></span><b style={num}>{x.games}</b></div>; })}
      </div>
      <Src>Source: Wikipedia, List of NBA champions</Src>
    </section>
  );
}
