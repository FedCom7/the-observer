// College football's own cards: the whole sport at a glance on the Home screen, the bowls,
// how the conferences measure up, and what the champions since 1998 add up to.
import { Phased } from '../components/Phased';
import { GameTile, bowlTile } from '../components/GameTile';
import { evenGrid } from '../components/evenGrid';
import { useHub } from '../core/look';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Score } from '../components/common';
import { DAY, countdown, dayLong, dayShort, hhmm, isNight, newsTime } from '../core/time';
import type { NewsItem } from '../core/types';
import { TEXAS, type CfbData, type PostGame } from '../sources/cfb';
import { CfbLogo, cfbInk, record, type CfbFile, type CfbTab, type CfbTeam } from './CfbScreens';
import { TexasPlayoff } from './TexasBlocks';

const ME = 'Texas', BURNT = '#bf5700';
const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;
const bars = (last: string) => ({ display: 'grid', gridTemplateColumns: `128px 1fr ${last}`, gap: 8, alignItems: 'center', padding: '3px 0', fontSize: 13 }) as const;
const sg = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: color }} />;
const Src = ({ children }: { children: ReactNode }) => <div className="osrc">{children}</div>;
const paint = (t?: CfbTeam) => (t?.school === ME ? BURNT : cfbInk(t));
const useT = (d: CfbFile): Record<string, CfbTeam | undefined> => useMemo(() => Object.fromEntries(d.teams.map(t => [t.school, t])), [d]);
const tally = (xs: string[]) => Object.entries(xs.reduce<Record<string, number>>((a, x) => { a[x] = (a[x] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

export interface CfbHomeProps { d: CfbFile | null; cfb: CfbData; news: NewsItem[]; now: number; go: (tab: CfbTab) => void; next: ReactNode; bracket?: ReactNode }

/** The first screen: the sport on one page, today and its history. Every card opens the screen with the detail. */
export function CfbHome({ d, cfb, news, now, go, next, bracket }: CfbHomeProps) {
  const Head = ({ children, to, label }: { children: ReactNode; to: CfbTab; label: string }) => <div className="tm-head"><h2>{children}</h2><button onClick={() => go(to)}>{label} →</button></div>;
  const final = cfb.post.find(g => g.cfp === 'National Championship');
  const confs = d ? new Set(d.teams.map(t => t.conference).filter(c => !/Independent/.test(c))).size : 0;
  const ch = d?.history.champions ?? [], first = ch[0]?.year, teams = tally(ch.map(c => c.champion)), leagues = tally(ch.map(c => c.conference ?? '–'));
  const facts: [string, string][] = [['First game', '1869'], ['Teams', d ? `${d.teams.length}, in ${confs} conferences` : '–'], ['Season', `${cfb.season}, ${cfb.bowlTime ? 'bowls and playoff' : `week ${cfb.week ?? '–'}`}`], ['National final', final ? dayLong(final.start) : 'January']];
  const poll = cfb.cfp ?? cfb.ap;
  return (
    <Phased id="cfb">
      <section className="ocard" data-full>
        <div className="tm-club">
          <img className="lg-light" src="https://a.espncdn.com/i/espn/misc_logos/500/ncaa_football.png" alt="" />
          <img className="lg-dark" src="https://a.espncdn.com/i/espn/misc_logos/500/ncaa_football.png" alt="" style={{ filter: 'invert(1)' }} />
          <div>
            <h2>College Football</h2>
            <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          {ch.length > 0 && <div className="tm-honours">{([[teams.length, `Different champions since ${first}`], [teams[0][1], `Won by ${teams[0][0]}`], [leagues[0][1], `Won by the ${leagues[0][0]}`]] as const).map(([n, k]) => <div key={k}><b>{n}</b><span>{k}</span></div>)}</div>}
        </div>
      </section>

      <Fragment key="next">{next}</Fragment>
      <Fragment key="bracket">{bracket}</Fragment>
      <TexasPlayoff d={d} post={cfb.post} head={<Head to="now" label="Games & bowls">Who wins the title</Head>} />

      <section className="ocard">
        <Head to="rankings" label="Rankings">{cfb.cfp ? 'The committee ranking' : 'The AP Top 25'}</Head>
        {poll.map((r, i) => <div key={r.id} data-more={i >= 10 || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px 1fr auto', fontWeight: r.id === TEXAS ? 700 : 400 }}><span style={ink3}>{r.rank}</span><span><CfbLogo t={d?.teams.find(t => t.id === r.id)} />{r.name}</span><Score as="b">{recordNow(d, r.id) ?? r.record}</Score></div>)}
        <Src>Source: {cfb.cfp ? 'College Football Playoff' : 'AP'}, via ESPN</Src>
      </section>

      {d && <Strongest d={d} head={<Head to="power" label="Power">The strongest teams</Head>} />}
      {d && <ConferenceStrength d={d} head={<Head to="conferences" label="Conferences">The strongest conferences</Head>} />}

      <Coming post={cfb.post} now={now} head={<Head to="now" label="Games & bowls">Next games</Head>} shown={5} />

      {d?.markets.heisman && <HeismanMarket d={d} shown={6} head={<Head to="heisman" label="Heisman">{d.markets.heisman.title.replace(/ Winner$/, '')}: the favourites</Head>} />}

      {news.length > 0 && <section className="ocard">
        <Head to="now" label="Games & bowls">Headlines</Head>
        <div className="onews">{news.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}

      {d && ch.length > 0 && <>
        <Champions d={d} shown={9} head={<Head to="history" label="History">Most titles since {first}</Head>} />
        <section className="ocard">
          <Head to="history" label="History">The last champions</Head>
          {[...ch].reverse().slice(0, 18).map((c, i) => <div key={c.year} data-more={i >= 6 || undefined} style={{ ...row, gridTemplateColumns: '40px minmax(0, 1fr)', fontWeight: c.champion === ME ? 700 : 400 }}><small style={ink3}>{c.year}</small><span><b style={{ fontWeight: 600 }}><CfbLogo t={d.teams.find(t => t.school === c.champion)} />{c.champion}</b> <small style={ink3}>{c.second ? `ahead of ${c.second}` : ''}</small></span></div>)}
          <Src>By season, from the final AP poll. Source: CollegeFootballData</Src>
        </section>
      </>}
    </Phased>
  );
}

/** Wins and losses up to today: the polls keep the record of the week they were voted. */
export function recordNow(d: CfbFile | null, id: string): string | null {
  const t = d?.teams.find(x => x.id === id);
  if (!d || !t) return null;
  const r = record(d, t.school);
  return `${r.w}-${r.l}`;
}

function Strongest({ d, head }: { d: CfbFile; head: ReactNode }) {
  const T = useT(d), list = Object.entries(d.power).filter(([s, p]) => T[s] && p.sp != null).sort((a, b) => b[1].sp! - a[1].sp!);
  return (
    <section className="ocard">
      {head}
      <p className="dek">SP+: points better than an average team, adjusted for the opponents.</p>
      {list.slice(0, 16).map(([s, p], i) => { const r = record(d, s); return <div key={s} data-more={i >= 7 || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: '20px 1fr auto 48px', fontWeight: s === ME ? 700 : 400 }}><span style={ink3}>{i + 1}</span><span><CfbLogo t={T[s]} />{s}</span><small style={ink3}><Score>{r.w}-{r.l}</Score></small><b style={num}>{sg(p.sp!)}</b></div>; })}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

/** Every team's SP+ on a line, conference by conference. */
export function ConferenceStrength({ d, head }: { d: CfbFile; head: ReactNode }) {
  const list = [...new Set(d.teams.map(t => t.conference))].map(c => { const xs = d.teams.filter(t => t.conference === c).map(t => d.power[t.school]?.sp).filter((x): x is number => x != null); return { c, xs, avg: xs.reduce((a, b) => a + b, 0) / (xs.length || 1) }; }).filter(x => x.xs.length).sort((a, b) => b.avg - a.avg);
  if (!list.length) return null;
  const lo = Math.min(...list.flatMap(c => c.xs)), hi = Math.max(...list.flatMap(c => c.xs)), at = (x: number) => `${((x - lo) / (hi - lo || 1)) * 100}%`;
  return (
    <section className="ocard">
      {head}
      <p className="dek">Every team's SP+ (dots) and the conference average (line).</p>
      {list.map(c => (
        <div key={c.c} style={{ display: 'grid', gridTemplateColumns: '116px 1fr 46px', gap: 8, alignItems: 'center', fontSize: 12.5, margin: '5px 0' }}>
          <span>{c.c}</span>
          <span style={{ position: 'relative', height: 14, borderTop: '1px solid var(--o-grid)', marginTop: 7, marginRight: 7 }}>
            {c.xs.map((x, i) => <span key={i} style={{ position: 'absolute', left: at(x), top: -5, width: 7, height: 7, borderRadius: '50%', background: 'var(--o-other)', opacity: 0.7 }} />)}
            <span style={{ position: 'absolute', left: at(c.avg), top: -9, width: 2, height: 16, background: 'var(--o-ink)' }} />
          </span>
          <b style={num}>{sg(c.avg)}</b>
        </div>
      ))}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

/** The next bowls and playoff games. */
export function Coming({ post, now, head, shown }: { post: PostGame[]; now: number; head: ReactNode; shown: number }) {
  const hub = useHub(), open = post.filter(g => g.state !== 'post' && g.start > now - DAY);
  // In the card style the one live game already has its widget right above
  const list = hub && open.filter(g => g.state === 'in').length === 1 ? open.filter(g => g.state !== 'in') : open;
  if (!list.length) return null;
  return (
    <section className="ocard">
      {head}
      {list.map((g, i) => hub && bowlTile(g) ? <div key={g.id} data-more={i >= shown || undefined} className="gt-row"><GameTile e={bowlTile(g)!} foot={[g.cfp, g.bowl, g.venue].filter((x, k, l) => x && l.indexOf(x) === k).join(' · ')} extra={`in ${countdown(g.start - now)}`} /></div> : <div key={g.id} data-more={i >= shown || undefined} style={{ ...row, gridTemplateColumns: '84px minmax(0, 1fr) auto' }}>
        <small style={ink3}>{dayShort(g.start)}<br />{g.timeValid ? `${hhmm(g.start)}${isNight(g.start) ? ' · night' : ''}` : 'Time to come'}</small>
        <span>{g.teams.every(t => !t.id) ? g.bowl : g.teams.map((t, k) => <span key={k} style={{ fontWeight: t.id === TEXAS ? 700 : 500 }}>{k ? ' v ' : ''}{t.id ? t.name : 'TBD'}</span>)}<br /><small style={ink3}>{[g.cfp, g.bowl === g.cfp || g.cfp === 'First Round' ? null : g.bowl, g.venue === g.bowl ? g.city : g.venue, g.tv].filter(Boolean).join(' · ')}</small></span>
        {g.state === 'in' ? <Score as="b">{g.teams.map(t => t.score).join('–')}</Score> : <small style={{ ...num, color: 'var(--o-ink2)' }}>{countdown(g.start - now)}</small>}
      </div>)}
      <Src>Rome time. Source: ESPN</Src>
    </section>
  );
}

/** All the bowls outside the playoff, in columns. */
export function Bowls({ post, now }: { post: PostGame[]; now: number }) {
  const bowls = post.filter(g => !g.cfp), hub = useHub();
  if (!bowls.length) return null;
  return (
    <section className="ocard" data-full>
      <h2>Bowl season: {bowls.length} games</h2>
      <p className="dek">The bowls outside the playoff. Rome time.</p>
      <div className={hub ? undefined : 'olist'} style={hub ? evenGrid(bowls.length, [5, 4, 3], 230) : { display: 'block', columns: '320px', columnGap: 28 }}>
        {bowls.map(g => (hub && bowlTile(g) ? <GameTile key={g.id} e={bowlTile(g)!} foot={[g.bowl, g.venue, g.city].filter(Boolean).join(' · ')} /> :
          <div key={g.id} className={`r${g.state === 'post' ? ' past' : ''}`} style={{ breakInside: 'avoid' }}>
            <time>{dayShort(g.start)}<small>{g.timeValid ? hhmm(g.start) : 'TBC'}{g.timeValid && isNight(g.start) ? ' · night' : ''}</small></time>
            <div><b>{g.bowl}</b><small>{g.teams.every(t => t.id) ? g.teams.map(t => t.name).join(' vs ') : 'Teams TBD'} · {[g.venue, g.city].filter(Boolean).join(', ')}{g.tv ? ' · ' + g.tv : ''}</small></div>
            <span className="x">{g.state !== 'pre' ? <Score>{g.teams.map(t => t.score).join('–')}</Score> : g.start - now < 30 * DAY ? `in ${countdown(g.start - now)}` : ''}</span>
          </div>
        ))}
      </div>
      <Src>Source: ESPN</Src>
    </section>
  );
}

export function HeismanMarket({ d, head, shown = 15 }: { d: CfbFile; head: ReactNode; shown?: number }) {
  const m = d.markets.heisman;
  if (!m?.rows.length) return null;
  return (
    <section className="ocard">
      {head}
      {m.rows.map((r, i) => <div key={r.name} data-more={i >= shown || undefined} style={bars('40px')}><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span><Bar v={r.p} max={m.rows[0].p} color="var(--o-s1)" /><b style={num}>{r.p < 1 ? '<1' : Math.round(r.p)}%</b></div>)}
      <Src>Chances from the betting market. Source: Kalshi</Src>
    </section>
  );
}

/** Quarterbacks by one half of their game. */
export function QbList({ d, by, head, dek }: { d: CfbFile; by: 'pass' | 'rush'; head: string; dek: string }) {
  const T = useT(d), list = d.qbs.filter(q => T[q.team] && q[by] != null).sort((a, b) => b[by] - a[by]).slice(0, 18), top = Math.max(0.01, list[0]?.[by] ?? 0.01);
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>{head}</h2>
      <p className="dek">{dek}</p>
      {list.map((q, i) => <div key={q.name + q.team} data-more={i >= 10 || undefined} style={{ ...bars('48px'), gridTemplateColumns: '164px 1fr 48px', fontWeight: q.team === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><CfbLogo t={T[q.team]} />{q.name}</span><Bar v={Math.max(0, q[by])} max={top} color={paint(T[q.team])} /><b style={num}>{q[by] > 0 ? '+' : ''}{q[by].toFixed(2)}</b></div>)}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

/** Games between teams of different conferences: the only direct measure of who is stronger. */
export function OutsideRecord({ d }: { d: CfbFile }) {
  const conf = Object.fromEntries(d.teams.map(t => [t.school, t.conference])), tot: Record<string, { w: number; l: number }> = {};
  for (const g of d.games) {
    const h = conf[g.h], a = conf[g.a];
    if (!g.done || g.hs == null || g.as == null || !h || !a || h === a) continue;
    const [win, lose] = g.hs > g.as ? [h, a] : [a, h];
    (tot[win] ??= { w: 0, l: 0 }).w++; (tot[lose] ??= { w: 0, l: 0 }).l++;
  }
  const list = Object.entries(tot).map(([c, r]) => ({ c, ...r, p: r.w / (r.w + r.l) })).sort((a, b) => b.p - a.p);
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>Against the other conferences</h2>
      <p className="dek">Share of games won against top-division teams from outside, bowls and playoff included.</p>
      {list.map(x => <div key={x.c} style={{ ...bars('40px'), gridTemplateColumns: '116px 1fr 46px 40px' }}><span>{x.c}</span><Bar v={x.p} max={1} color="var(--o-s1)" /><small style={ink3}><Score>{x.w}-{x.l}</Score></small><b style={num}>{Math.round(x.p * 100)}%</b></div>)}
      <Src>Computed from CollegeFootballData results</Src>
    </section>
  );
}

/** The conference finals of the first weekend of December. */
export function ConferenceFinals({ d }: { d: CfbFile }) {
  const T = useT(d), big = ['SEC', 'Big Ten', 'Big 12', 'ACC'];
  const list = d.games.filter(g => g.type === 'regular' && /Championship$/i.test(g.notes ?? '') && T[g.h]).map(g => ({ g, c: T[g.h]!.conference })).sort((a, b) => (big.indexOf(a.c) + 1 || 9) - (big.indexOf(b.c) + 1 || 9) || a.c.localeCompare(b.c));
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>The conference champions</h2>
      {list.map(({ g, c }) => { const h = (g.hs ?? 0) > (g.as ?? 0), w = h ? g.h : g.a, l = h ? g.a : g.h; return <div key={g.id} style={{ ...row, gridTemplateColumns: '104px minmax(0, 1fr) auto' }}><small style={ink3}>{c}</small>{g.done ? <span><b style={{ fontWeight: 600 }}><CfbLogo t={T[w]} />{w}</b> <small style={ink3}>over {l}</small></span> : <span>{g.a} v {g.h}</span>}<Score as="b">{g.done ? `${Math.max(g.hs!, g.as!)}–${Math.min(g.hs!, g.as!)}` : dayShort(Date.parse(g.start))}</Score></div>; })}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

export function Champions({ d, head, shown = 40 }: { d: CfbFile; head: ReactNode; shown?: number }) {
  const T = useT(d), list = tally(d.history.champions.map(c => c.champion));
  return (
    <section className="ocard">
      {head}
      <p className="dek">The final AP number one of every season, since the BCS brought the best two together.</p>
      {list.map(([s, n], i) => <div key={s} data-more={i >= shown || undefined} style={{ ...bars('24px'), fontWeight: s === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><CfbLogo t={T[s]} />{s}</span><Bar v={n} max={list[0][1]} color={paint(T[s])} /><b style={num}>{n}</b></div>)}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

/** How often a team finished in the first three. */
export function Podiums({ d }: { d: CfbFile }) {
  const T = useT(d), ch = d.history.champions, n = (k: 'champion' | 'second' | 'third', s: string) => ch.filter(c => c[k] === s).length;
  const list = tally(ch.flatMap(c => [c.champion, c.second, c.third]).filter((x): x is string => Boolean(x))).map(([s, t]) => ({ s, t, a: n('champion', s), b: n('second', s), c: n('third', s) })).sort((x, y) => y.t - x.t || y.a - x.a || y.b - x.b);
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>Seasons in the top three</h2>
      <p className="dek">Solid is first, then second and third in lighter shades.</p>
      {list.map((x, i) => <div key={x.s} data-more={i >= 12 || undefined} style={{ ...bars('24px'), fontWeight: x.s === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><CfbLogo t={T[x.s]} />{x.s}</span><span style={{ display: 'flex', height: 10 }}>{[x.a, x.b, x.c].map((v, k) => <i key={k} style={{ width: `${(v / list[0].t) * 100}%`, background: paint(T[x.s]), opacity: [1, 0.55, 0.28][k] }} />)}</span><b style={num}>{x.t}</b></div>)}
      <Src>Source: CollegeFootballData, final AP poll</Src>
    </section>
  );
}

export function TitlesByConference({ d }: { d: CfbFile }) {
  const list = tally(d.history.champions.map(c => c.conference ?? '–'));
  return (
    <section className="ocard">
      <h2>Titles by conference</h2>
      <p className="dek">The conference the champion played in that season.</p>
      {list.map(([c, n]) => <div key={c} style={bars('24px')}><span>{c}</span><Bar v={n} max={list[0][1]} color="var(--o-s1)" /><b style={num}>{n}</b></div>)}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

/** The champions in a few numbers. */
export function ChampionRecords({ d }: { d: CfbFile }) {
  const ch = d.history.champions;
  if (ch.length < 2) return null;
  let run = 1, best = { n: 1, c: ch[0].conference, from: ch[0].year, to: ch[0].year };
  ch.forEach((c, i) => { run = i && ch[i - 1].conference === c.conference ? run + 1 : 1; if (run > best.n) best = { n: run, c: c.conference, from: c.year - run + 1, to: c.year }; });
  const twice = ch.filter((c, i) => i && ch[i - 1].champion === c.champion), names = new Set(ch.map(c => c.champion));
  const near = tally(ch.flatMap(c => [c.second, c.third]).filter((x): x is string => Boolean(x) && !names.has(x!)))[0];
  const lines: [string, string, string][] = [
    ['Longest run of a conference', `${best.c}, ${best.from} to ${best.to}`, `${best.n} in a row`],
    ['Back-to-back champions', twice.map(c => `${c.champion} ${c.year}`).join(', '), String(twice.length)],
    ...(near ? [['Closest without a title', near[0], `${near[1]} top threes`] as [string, string, string]] : []),
  ];
  return <section className="ocard"><h2>In numbers</h2>{lines.map(([a, b, v]) => <div key={a} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span>{a}<br /><small style={ink3}>{b}</small></span><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}<Src>Since {ch[0].year}. Source: CollegeFootballData</Src></section>;
}

/** Every season with its first three, in columns. */
export function EverySeason({ d }: { d: CfbFile }) {
  const T = useT(d);
  return (
    <section className="ocard" data-full>
      <h2>Every season</h2>
      <div style={{ columns: '300px', columnGap: 28 }}>
        {[...d.history.champions].reverse().map(c => <div key={c.year} style={{ ...row, breakInside: 'avoid', gridTemplateColumns: '44px minmax(0, 1fr)', background: c.champion === ME ? 'var(--o-accent-soft)' : undefined }}>
          <b style={{ color: 'var(--o-gold)', fontSize: 12 }}>{c.year}</b>
          <span><b style={{ fontWeight: 600 }}><CfbLogo t={T[c.champion]} />{c.champion}</b> <small style={ink3}>{c.conference}</small><br /><small style={ink3}>then {[c.second, c.third].filter(Boolean).join(', ')}</small></span>
        </div>)}
      </div>
      <Src>First, second and third of the final AP poll. Source: CollegeFootballData</Src>
    </section>
  );
}

/** Weeks at number one, or in the poll at all. */
export function PollWeeks({ d, polls, first }: { d: CfbFile; polls: CfbFile['polls']; first: boolean }) {
  const T = useT(d), list = tally(polls.flatMap(p => (first ? p.ranks.filter(r => r[0] === 1) : p.ranks).map(r => r[1])));
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>{first ? 'Weeks at number one' : 'Weeks in the Top 25'}</h2>
      <p className="dek">Out of {polls.length} rankings this season.</p>
      {list.slice(0, 40).map(([s, n], i) => <div key={s} data-more={i >= 10 || undefined} style={{ ...bars('24px'), fontWeight: s === ME ? 700 : 400 }}><span style={{ whiteSpace: 'nowrap' }}><CfbLogo t={T[s]} />{s}</span><Bar v={n} max={polls.length} color={paint(T[s])} /><b style={num}>{n}</b></div>)}
      <Src>Source: CollegeFootballData</Src>
    </section>
  );
}

