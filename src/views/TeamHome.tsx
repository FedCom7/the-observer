// The first screen of a followed team: the whole club on one page, today and its history.
// Every card is a summary and opens the screen with the detail.
import { Phased } from '../components/Phased';
import { Fragment, useMemo, type ReactNode } from 'react';
import { Score } from '../components/common';
import { StarCard } from '../components/StarCard';
import { useHub } from '../core/look';
import { newsTime } from '../core/time';
import type { NewsItem, Standing } from '../core/types';
import type { MilanFile } from '../sources/milan';
import type { NflSeasonFile } from '../sources/nflData';
import type { CfbRosterPlayer, NflRosterPlayer, RostersFile, SoccerRosterPlayer } from '../sources/rosters';
import type { Season, TeamData } from '../sources/teams';
import type { PostGame } from '../sources/cfb';
import { apAt, type CfbFile } from './CfbScreens';
import type { TeamTab } from './TeamScreens';
import { TexasPlayoff, bowlText } from './TexasBlocks';
import { DodgersMoves, DodgersNumbers, DodgersOctober, octoberText } from './DodgersBlocks';
import type { MlbFile } from './MlbScreens';

const ink3 = { color: 'var(--o-ink3)' };
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const row = { display: 'grid', gap: 10, alignItems: 'center', padding: '6px 0', borderTop: '1px solid var(--o-line)', fontSize: 13 } as const;

export type HomeId = 'milan' | 'pats' | 'texas' | 'dodgers';
const CLUB: Record<HomeId, { full: string; facts: [string, string][]; honours: RegExp[]; years: [RegExp, string][] }> = {
  milan: {
    full: 'Associazione Calcio Milan',
    facts: [['Founded', '16 December 1899'], ['Ground', 'San Siro, Milan'], ['Colours', 'Red and black'], ['Known as', 'Rossoneri']],
    honours: [/^Serie A/, /Champions League/, /^Coppa Italia/, /^Supercoppa/, /UEFA Super Cup/, /Intercontinental/],
    years: [[/^Serie A/, 'Serie A'], [/Champions League/, 'European Cups'], [/Winners' Cup/, "Cup Winners' Cups"], [/^Coppa Italia/, 'Coppa Italia'], [/Intercontinental/, 'Intercontinental Cups'], [/Club World/, 'Club World Cup']],
  },
  pats: {
    full: 'New England Patriots',
    facts: [['Founded', '1959, as the Boston Patriots'], ['Stadium', 'Gillette Stadium, Foxborough'], ['Division', 'AFC East'], ['Known as', 'Pats']],
    honours: [/Super Bowl/, /AFC/, /Division/, /Playoff/],
    years: [[/Super Bowl/, 'Super Bowls'], [/AFC/, 'AFC titles']],
  },
  texas: {
    full: 'Texas Longhorns football',
    facts: [['First season', '1893'], ['Stadium', 'DKR–Texas Memorial Stadium, Austin'], ['Conference', 'SEC'], ['Known as', 'Horns']],
    honours: [/^National/, /^Conference/, /^Bowl wins/, /^Bowl appearances/],
    years: [[/^National/, 'National championships'], [/^Conference/, 'Conference championships']],
  },
  dodgers: {
    full: 'Los Angeles Dodgers',
    facts: [['Founded', '1883, in Brooklyn'], ['Los Angeles', 'Since 1958'], ['Ballpark', 'Dodger Stadium'], ['Division', 'NL West']],
    honours: [/^World Series/, /pennants/, /^Division/, /^Playoff/],
    years: [[/^World Series/, 'World Series'], [/pennants/, 'NL pennants']],
  },
};
const short = (c: string) => c.replace(/^Super Bowl$/, 'Super Bowls').replace('European Cup / UEFA Champions League', 'European Cups').replace('European Super Cup / UEFA Super Cup', 'UEFA Super Cups').replace('Intercontinental Cup', 'Intercontinental Cups');
const clean = (y: string) => y.replace(/\s*\d+px.*$/, '');

export interface HomeProps {
  id: HomeId; t: TeamData; now: number; go: (tab: TeamTab) => void;
  next: ReactNode; form: ReactNode; history: ReactNode;
  news: NewsItem[]; table?: Standing; milan: MilanFile | null; rosters: RostersFile | null; nfl: NflSeasonFile | null; cfb: CfbFile | null; post: PostGame[]; mlb: MlbFile | null; idle: boolean;
}

export function TeamHome({ id, t, now, go, next, form, history, news, table, milan, rosters, nfl, cfb, post, mlb, idle }: HomeProps) {
  const club = CLUB[id], soccer = id === 'milan', texas = id === 'texas', dodgers = id === 'dodgers', c = t.card, fpi = nfl?.fpi.NE, odds = cfb?.fpi[t.id], ap = cfb ? apAt(cfb).Texas : undefined;
  const Head = ({ children, to, label }: { children: ReactNode; to?: TeamTab; label?: string }) => <div className="tm-head"><h2>{children}</h2>{to && <button onClick={() => go(to)}>{label} →</button>}</div>;
  const honours = club.honours.flatMap(re => t.trophies.filter(x => re.test(x.competition)).slice(0, 1));
  const la = mlb?.standings['119'], runs = la ? la.rs - la.ra : 0, latest = t.history[t.history.length - 1];
  const last = [...t.history].reverse().slice(0, 14);
  return (
    <Phased id={id}>
      <section className="ocard" data-full>
        <div className="tm-club">
          {c?.logo && <img src={c.logo} alt="" />}
          <div>
            <h2>{club.full}</h2>
            <dl>{club.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          <div className="tm-honours">{honours.map(h => <div key={h.competition}><b>{h.titles}</b><span>{short(h.competition)}</span></div>)}</div>
        </div>
      </section>

      <Fragment key="next">{next}</Fragment>

      <section key="This season" className="ocard">
        <Head to="now" label="This season">{idle ? `Last season, ${latest?.season}` : 'This season'}</Head>
        <div className="kpis">{(soccer
          ? [[c?.pos ? nth(c.pos) : '–', 'In Serie A'], [c?.pts ?? '–', 'Points'], [c ? `${c.w}-${c.d}-${c.l}` : '–', 'Won, drawn, lost']]
          : texas ? [[c?.record ?? '–', c?.standing ?? 'Record'], [ap ? `#${ap}` : 'NR', 'AP poll'], [odds ? `${odds.title > 0 && odds.title < 1 ? '<1' : Math.round(odds.title)}%` : '–', 'National title']]
          : dodgers ? [[la ? `${la.w}-${la.l}` : '–', la ? `${nth(la.divRank)} in the NL West` : 'Record'], [la ? `${runs > 0 ? '+' : ''}${runs}` : '–', 'Run differential'], [mlb?.power['119']?.pyth != null && la ? Math.round(mlb.power['119'].pyth * (la.w + la.l)) : '–', 'Expected wins']]
          : [[c?.record ?? '–', c?.standing ?? 'Record'], [fpi ? `${Math.round(fpi.playoff)}%` : '–', 'Playoff chance'], [fpi ? fpi.projW.toFixed(1) : '–', 'Projected wins']]
        ).map(([v, k]) => <div key={k} className="kpi"><Score as="b">{v}</Score><span>{k}</span></div>)}</div>
        {form}
        {dodgers && <DodgersNumbers d={mlb} shown={3} />}
        {t.competitions?.map(x => <div key={x.name} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span>{x.name.replace('Italian ', '')} <small style={ink3}>{x.phase && !/serie a/i.test(x.phase) ? x.phase : ''}</small></span><Score as="b">{x.w + x.d + x.l ? `${x.w}W ${x.d}D ${x.l}L` : 'Not started'}</Score></div>)}
      </section>

      {table && table.rows.length > 0 && <TableCard table={table} head={<Head to="power" label="Power">{soccer ? 'Serie A' : texas ? 'SEC' : dodgers ? 'NL West' : 'AFC East'}</Head>} />}
      {dodgers && <><DodgersOctober d={mlb} head={<Head to="now" label="This season">October</Head>} /><DodgersMoves d={mlb} head={<Head to="now" label="This season">Latest moves</Head>} /></>}
      {texas && <TexasPlayoff d={cfb} post={post} head={<Head to="now" label="This season">The playoff</Head>} />}
      {rosters && <Leaders id={id} rosters={rosters} head={<Head to="roster" label={soccer ? 'Squad' : 'Roster'}>Season leaders</Head>} />}

      {soccer && milan?.absences && <section key="players out" className="ocard">
        <Head to="roster" label="Squad">{milan.absences.out.length ? `${milan.absences.out.length} players out` : 'Everyone is fit'}</Head>
        {milan.absences.out.map(p => <div key={p.name} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span>{p.name}</span><small style={ink3}>{p.over ? 'Out for the season' : p.back ? p.back.text : p.doubt ? 'Being assessed' : 'No date yet'}</small></div>)}
      </section>}
      {id === 'pats' && rosters && <PatsOut key="injury" players={rosters.pats.players} head={n => <Head to="roster" label="Roster">{n} on the injury list</Head>} shown={7} />}

      {soccer && milan?.market && <Market m={milan.market} now={now} head={<Head to="market" label="Transfers">Transfers</Head>} />}

      {news.length > 0 && <section className="ocard">
        <Head to="now" label="This season">Headlines</Head>
        <div className="onews">{news.slice(0, 16).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}

      <section className="ocard">
        <Head to="club" label="History">{t.history.length} seasons</Head>
        <p className="dek">{soccer ? 'League finish since 1899; gold marks a title.' : texas ? 'Winning percentage since 1893: bowl seasons in colour, the national titles starred.' : dodgers ? 'Winning percentage since 1883: postseasons in colour, the World Series starred, a ring for the other pennants.' : 'Winning percentage since 1960: playoff seasons in colour, the Super Bowls starred.'}</p>
        {history}
      </section>

      <section className="ocard">
        <Head to="club" label="History">The great years</Head>
        {club.years.map(([re, label]) => { const h = t.trophies.find(x => re.test(x.competition)); return h && <div key={label} style={{ ...row, gridTemplateColumns: '1fr 28px', alignItems: 'start' }}><span><b style={{ fontWeight: 600 }}>{label}</b><br /><small style={ink3}>{h.seasons.map(clean).join(', ')}</small></span><b style={{ ...num, color: 'var(--o-gold)', fontSize: 17 }}>{h.titles}</b></div>; })}
      </section>

      <Records seasons={t.history} soccer={soccer} texas={texas} dodgers={dodgers} head={<Head to="club" label="History">{soccer ? 'Club records' : 'Team records'}</Head>} />

      <section className="ocard">
        <Head to="club" label="History">The last seasons</Head>
        {last.map((s, i) => <div key={s.season} data-more={i >= 7 || undefined} style={{ ...row, gridTemplateColumns: '58px 58px minmax(0, 1fr)' }}>
          <span style={{ color: 'var(--o-ink2)' }}>{s.season}</span>
          <b style={{ color: s.champion ? 'var(--o-gold)' : 'var(--o-ink)' }}>{soccer ? place(s) : `${s.w}-${s.l}${s.t ? `-${s.t}` : ''}`}</b>
          <small style={ink3}>{soccer ? [s.pts != null && `${s.pts} points`, s.scorer && `${s.scorer} ${s.goals}`].filter(Boolean).join(' · ') : [texas ? bowlText(s) : dodgers ? octoberText(s) : howFar(s), dodgers ? s.awards?.replace(/ \/ /g, ', ') : s.coach].filter(Boolean).join(' · ')}</small>
        </div>)}
      </section>

      <section className="ocard">
        <Head to="club" label="History">The rivals</Head>
        <p className="dek">Won, drawn and lost: all time where the record exists, otherwise since 2001.</p>
        {t.rivals.filter(r => r.kind === 'historic').map(r => {
          const a = r.allTime?.wins != null ? { w: r.allTime.wins, d: r.allTime.draws ?? 0, l: r.allTime.losses ?? 0 } : r.since2001;
          return <div key={r.id} style={{ ...row, gridTemplateColumns: '76px 1fr auto' }}><span>{r.name}</span>
            <span style={{ display: 'flex', gap: 2, height: 10 }}>{([[a.w, 'var(--o-s3)'], [a.d, 'var(--o-other)'], [a.l, 'var(--o-s2)']] as const).filter(([v]) => v).map(([v, col]) => <i key={col} style={{ flex: v, background: col, borderRadius: 2 }} />)}</span>
            <Score as="b">{a.w}-{a.d ? `${a.d}-` : ''}{a.l}</Score></div>;
        })}
      </section>
    </Phased>
  );
}

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const place = (s: Season) => (s.pos == null ? '–' : `${nth(s.pos)}${/Serie B/.test(s.division) ? ' (B)' : ''}`);
/** The last step of a postseason: "Won … / Lost Super Bowl LX (vs. Seahawks) 13–29" */
export function howFar(s: Season): string {
  const p = s.postseason ?? '';
  return s.champion ? 'Won the Super Bowl' : /Lost Super Bowl/.test(p) ? 'Lost the Super Bowl' : /Lost (?:AFC|AFL) Championship/.test(p) ? 'Conference final' : p || s.playoffs ? 'Playoffs' : 'No playoffs';
}

/** The table around the team: the top, and the rows next to it. */
function TableCard({ table, head }: { table: Standing; head: ReactNode }) {
  const me = table.rows.findIndex(r => r.mine), base = table.rows.length <= 6 ? table.rows.length : Math.max(6, me + 2);
  return (
    <section className="ocard">
      {head}
      <div style={{ ...row, gridTemplateColumns: `22px 1fr ${table.cols.slice(2).map(() => '56px').join(' ')}`, borderTop: 0, padding: 0, fontSize: 11, color: 'var(--o-ink3)' }}>{table.cols.map((c, i) => <span key={i} style={i > 1 ? num : undefined}>{c}</span>)}</div>
      {table.rows.map((r, i) => <div key={r.name} data-more={i >= base || undefined} style={{ ...row, padding: '5px 0', gridTemplateColumns: `22px 1fr ${r.values.map(() => '56px').join(' ')}`, fontWeight: r.mine ? 700 : 400, color: r.mine ? 'var(--o-ink)' : 'var(--o-ink2)' }}><span style={ink3}>{r.rank}</span><span>{r.name}</span>{r.values.map((v, k) => <span key={k} style={num}>{v}</span>)}</div>)}
    </section>
  );
}

function Leaders({ id, rosters, head }: { id: HomeId; rosters: RostersFile; head: ReactNode }) {
  const hub = useHub();
  const groups = useMemo(() => {
    const top = <P extends { name: string }>(ps: P[], f: (p: P) => number | null | undefined) => ps.map(p => ({ name: p.name, v: f(p) ?? 0, photo: (p as { photo?: string | null }).photo })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 3);
    if (id === 'milan') {
      const P: SoccerRosterPlayer[] = rosters.milan?.players ?? [];
      return [['Goals', 'totalGoals'], ['Assists', 'goalAssists'], ['Appearances', 'appearances']].map(([label, k]) => ({ label, rows: top(P, p => p.stats?.[k]) }));
    }
    if (id === 'texas') {
      const P: CfbRosterPlayer[] = rosters.texas?.players ?? [];
      return [['Passing yards', 'passing.YDS'], ['Rushing yards', 'rushing.YDS'], ['Receiving yards', 'receiving.YDS'], ['Sacks', 'defensive.SACKS']].map(([label, k]) => ({ label, rows: top(P, p => p.season?.[k]) }));
    }
    if (id === 'dodgers') {
      const P = rosters.dodgers?.players ?? [];
      return [{ label: 'Home runs', rows: top(P, p => p.hitting?.hr) }, { label: 'Runs batted in', rows: top(P, p => p.hitting?.rbi) }, { label: 'Strikeouts', rows: top(P, p => p.pitching?.so) }, { label: 'Saves', rows: top(P, p => p.pitching?.sv) }];
    }
    const P: NflRosterPlayer[] = rosters.pats?.players ?? [];
    return [['Passing yards', 'passing_yards'], ['Rushing yards', 'rushing_yards'], ['Receiving yards', 'receiving_yards'], ['Sacks', 'def_sacks']].map(([label, k]) => ({ label, rows: top(P, p => p.season?.[k]) }));
  }, [id, rosters]).filter(g => g.rows.length);
  if (!groups.length) return null;
  return (
    <section className="ocard">
      {head}
      {groups.map((g, k) => <div key={g.label}>{hub ? <StarCard label={g.label} value={g.rows[0].v.toLocaleString('en-GB')} name={g.rows[0].name} photo={g.rows[0].photo} i={k} /> : <div className="lab" style={{ margin: '6px 0 2px' }}>{g.label}</div>}{g.rows.map((r, i) => hub && !i ? null : <div key={r.name} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: 13, fontWeight: i ? 400 : 600 }}><span>{r.name}</span><Score as="b">{r.v.toLocaleString('en-GB')}</Score></div>)}</div>)}
      <div className="osrc">{id === 'milan' ? 'ESPN, Serie A' : id === 'texas' ? 'CollegeFootballData' : id === 'dodgers' ? 'MLB Stats API' : 'nflverse'}</div>
    </section>
  );
}

const STATUS = ['Questionable', 'Doubtful', 'Out'];
/** The Patriots' injury list: this week's doubts first, then the long absences. */
export function PatsOut({ players, head, shown = 10, className = '' }: { players: NflRosterPlayer[]; head: (n: number) => ReactNode; shown?: number; className?: string }) {
  const out = players.filter(p => p.injury || p.group === 'injuredReserveOrOut').map(p => ({ p, s: p.injury?.status ?? 'Injured Reserve' }));
  if (!out.length) return null;
  const order = (s: string) => (s === 'Out' ? 0 : STATUS.includes(s) ? 1 : 2);
  out.sort((a, b) => order(a.s) - order(b.s));
  return (
    <section className={`ocard ${className}`}>
      {head(out.length)}
      {out.map(({ p, s }, i) => <div key={p.espn} data-more={i >= shown || undefined} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span>{p.name} <small style={ink3}>{p.pos}</small></span><small style={{ color: s === 'Out' ? 'var(--o-s2)' : 'var(--o-ink3)' }}>{s}</small></div>)}
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}

function Market({ m, now, head }: { m: NonNullable<MilanFile['market']>; now: number; head: ReactNode }) {
  const all = [...m.winter, ...m.summer], sum = (ts: string[]) => all.filter(x => ts.includes(x.type)).reduce((a, x) => a + (x.m ?? 0), 0);
  const top = (ts: string[]) => all.filter(x => ts.includes(x.type) && x.m).sort((a, b) => b.m! - a.m!)[0];
  const d = new Date(now), end = d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear();
  const buy = top(['in']), sale = top(['out']);
  const lines: [string, string][] = [
    ['Spent and received', `€${Math.round(sum(['in', 'loan-in', 'return']))}m · €${Math.round(sum(['out', 'loan-out', 'loan-end']))}m`],
    ...(buy ? [['Biggest signing', `${buy.player}, €${buy.m}m`] as [string, string]] : []),
    ...(sale ? [['Biggest sale', `${sale.player}, €${sale.m}m`] as [string, string]] : []),
    [`Contracts to June ${end}`, String(m.contracts.filter(x => x.until <= end).length)],
  ];
  return <section className="ocard">{head}{lines.map(([k, v]) => <div key={k} style={{ ...row, gridTemplateColumns: 'auto 1fr' }}><small style={ink3}>{k}</small><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}</section>;
}

function Records({ seasons, soccer, texas, dodgers, head }: { seasons: Season[]; soccer: boolean; texas: boolean; dodgers: boolean; head: ReactNode }) {
  const best = (f: (s: Season) => number | null, ok: (s: Season) => boolean = () => true) => seasons.filter(s => ok(s) && f(s) != null).reduce<Season | null>((a, s) => (!a || f(s)! > f(a)! ? s : a), null);
  const lines: [string, string, string][] = [];
  const add = (label: string, s: Season | null, v: (s: Season) => string) => { if (s) lines.push([label, v(s), s.season]); };
  if (soccer) {
    const A = (s: Season) => s.division === 'Serie A' && (s.pld ?? 0) >= 30;
    add('Most points', best(s => s.pts, A), s => `${s.pts}`);
    add('Most wins', best(s => s.w, A), s => `${s.w} of ${s.pld}`);
    add('Most goals', best(s => s.gf, A), s => `${s.gf}`);
    add('Fewest conceded', best(s => (s.ga == null ? null : -s.ga), A), s => `${s.ga}`);
    add('Fewest defeats', best(s => (s.l == null ? null : -s.l), A), s => `${s.l} of ${s.pld}`);
    add('Top scorer in a season', best(s => s.goals), s => `${s.scorer}, ${s.goals}`);
  } else {
    const pct = (s: Season) => ((s.w ?? 0) + (s.t ?? 0) / 2) / Math.max(1, (s.w ?? 0) + (s.l ?? 0) + (s.t ?? 0));
    const rec = (s: Season) => `${s.w}-${s.l}${s.t ? `-${s.t}` : ''}`;
    // Among perfect seasons, the one with the most wins
    add('Best record', best(s => pct(s) + (dodgers ? 0 : (s.w ?? 0) / 1000)), rec);
    if (dodgers) add('Most wins', best(s => s.w), rec);
    add('Worst record', best(s => -pct(s)), rec);
    const run = (f: (s: Season) => boolean) => { let b = 0, from = '', to = '', n = 0, st = ''; for (const s of seasons) { if (f(s)) { if (!n) st = s.season; n++; if (n > b) { b = n; from = st; to = s.season; } } else n = 0; } return [b, `${from}–${to}`] as const; };
    const won = run(s => (s.w ?? 0) > (s.l ?? 0)), po = run(s => (texas ? Boolean(s.bowl) : s.playoffs));
    lines.push(['Winning seasons in a row', String(won[0]), won[1]], [texas ? 'Bowls in a row' : 'Playoffs in a row', String(po[0]), po[1]]);
    if (dodgers) { const d = run(s => s.divisionChampion), hot = run(s => (s.w ?? 0) >= 90); lines.push(['Division titles in a row', String(d[0]), d[1]], ['Seasons in a row with 90 wins', String(hot[0]), hot[1]]); }
    const coach = Object.entries(seasons.reduce<Record<string, number>>((a, s) => { if (s.coach && !s.coach.includes('/')) a[s.coach] = (a[s.coach] ?? 0) + (s.w ?? 0); return a; }, {})).sort((a, b) => b[1] - a[1])[0];
    if (coach) lines.push(['Most wins as coach', String(coach[1]), coach[0]]);
  }
  return <section className="ocard">{head}{lines.map(([k, v, w]) => <div key={k} style={{ ...row, gridTemplateColumns: '1fr auto' }}><span>{k}<br /><small style={ink3}>{w}</small></span><b style={{ ...num, fontWeight: 600 }}>{v}</b></div>)}<div className="osrc">{soccer ? 'League seasons. ' : texas ? 'Bowls included. ' : 'Regular seasons. '}Source: Wikipedia season lists</div></section>;
}
