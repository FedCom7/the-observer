// The cards that Peek opens: an astronaut, a team, a play-off series, a driver, an event, a passion, a story, an election.
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Score, Tbc, inOrder, useSpoiler } from './common';
import { matchAttrs } from './matchAttrs';
import { closePeek, peek } from './Peek';
import { eventName, whenLine } from './focusLine';
import { PASSION, passionColor } from '../core/passions';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, hhmm, newsTime } from '../core/time';
import { crewMoves, flagOf, initialsOf, isFresh, type Astronaut, type Move } from '../core/orbit';
import type { Focus } from '../core/phases';
import type { NewsItem, ObsEvent, PassionId, RowPeek, Side } from '../core/types';
import { fullSeason, teamSchedule } from '../sources/espn';

/* ── Pieces ── */
function Foot({ id, children }: { id: PassionId; children?: ReactNode }) {
  const nav = useNavigate();
  return <div className="pk-foot">{children}<button onClick={() => { closePeek(); nav(`/p/${id}`); }}>Open {PASSION[id].name} ›</button></div>;
}
const Kicker = ({ id, children }: { id: PassionId; children?: ReactNode }) => <div className="pk-k"><i style={{ background: passionColor(id) }} />{children ?? PASSION[id].name}</div>;
const Facts = ({ rows }: { rows: ([string, ReactNode] | false | null | undefined)[] }) => <dl className="pk-facts">{rows.map(r => r && r[1] != null && r[1] !== '' && <div key={r[0]}><dt>{r[0]}</dt><dd>{r[1]}</dd></div>)}</dl>;
const Nums = ({ rows }: { rows: ([ReactNode, string] | false | null)[] }) => <div className="pk-nums">{rows.map(r => r && <div key={r[1]}><b>{r[0]}</b><small>{r[1]}</small></div>)}</div>;
const year = (t: number, now: number) => (Math.abs(t - now) > 300 * DAY ? ` ${new Date(t).getFullYear()}` : '');

/* ── Space ── */
/** "in 5 days", or the hours and minutes when the time is known and close. */
export const moveIn = (m: Move, now: number) => {
  if (m.rough) return m.rough;
  const d = Math.round((Date.parse(new Date(m.at).toDateString()) - Date.parse(new Date(now).toDateString())) / DAY);
  if (!m.allDay && m.at > now && m.at - now < 2 * DAY) return `in ${countdown(m.at - now)}`;
  return d <= 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;
};
const moveWhen = (m: Move) => m.rough ?? `${dayShort(m.at)}${m.allDay ? '' : ` ${hhmm(m.at)}`}`;

export function AstronautCard({ a }: { a: Astronaut }) {
  const { space, now } = useData();
  const home = space && a.mission ? crewMoves(space, now).find(m => m.kind === 'down' && m.name === a.mission!.name) : undefined;
  const up = a.mission ? Date.parse(a.mission.launched) : null;
  const pct = home && up ? Math.max(2, Math.min(100, ((now - up) / (home.at - up)) * 100)) : null;
  return (
    <>
      <div className="pk-head">
        {a.image ? <img className="pk-face" src={a.image} alt="" /> : <span className="pk-face">{a.initials}</span>}
        <div><strong>{a.name}</strong><span>{a.flag} {[a.nationality, a.agency].filter(Boolean).join(' · ')}</span>{a.role && <span>{a.role}</span>}</div>
      </div>
      <Nums rows={[a.days != null && [a.days, 'days this flight'], a.career != null && [a.career, 'days in space, career'], a.evaHours != null ? [`${a.evaHours} h`, 'on spacewalks'] : a.age != null && [a.age, 'years old']]} />
      {pct != null && <div className="pk-bar"><i style={{ width: `${pct}%` }} /></div>}
      <Facts rows={[
        ['Aboard', a.iss ? 'International Space Station' : a.mission?.destination ?? "China's station"],
        a.mission && ['Flew up on', a.mission.spacecraft === a.mission.name ? a.mission.name : `${a.mission.name}, ${a.mission.spacecraft}`],
        up != null && ['Launched', `${dayShort(up)}${year(up, now)}`],
        home && ['Comes home', `${moveWhen(home)}, ${moveIn(home, now)}`],
        a.evaHours != null && a.age != null && ['Age', a.age],
        a.rookie && ['Experience', 'First flight'],
      ]} />
      <Foot id="space" />
    </>
  );
}
export const peekAstronaut = (a: Astronaut) => peek(a.name, () => <AstronautCard a={a} />);

/** An astronaut in three signs: flag, initials, and an arrow for who has just come or is about to go. */
export function CrewChip({ a, leaving }: { a: Astronaut; leaving?: boolean }) {
  return (
    <span className={`cr${leaving ? ' out' : isFresh(a) ? ' in' : ''}`} role="button" aria-label={a.name} {...peekAstronaut(a)}>
      <i>{a.flag || a.agency}</i>{a.initials}{leaving ? <em title="Coming home">↓</em> : isFresh(a) ? <em title="Just arrived">↑</em> : null}
    </span>
  );
}

function MoveCard({ m }: { m: Move }) {
  const { now } = useData();
  return (
    <>
      <Kicker id="space">{m.kind === 'up' ? 'Next crew up' : 'Coming home'}</Kicker>
      <strong className="pk-t">{m.name}</strong>
      <div className="pk-big">{moveIn(m, now)}</div>
      <Facts rows={[[m.what, m.rough ? `${m.rough}, day to be set` : `${dayLong(m.at)}${m.allDay ? '' : `, ${hhmm(m.at)} Rome`}`], m.crew.length > 0 && ['Crew', m.crew.join(', ')], [m.what === 'Docking' ? 'Port' : 'Where', m.place]]} />
      <Foot id="space" />
    </>
  );
}
export const peekMove = (m: Move) => peek(m.name, () => <MoveCard m={m} />);

/** The flight that changes the crew next, large when it is close. */
export function MoveBanner({ m, now }: { m: Move; now: number }) {
  return (
    <div className={`mv-ban ${m.kind}`} role="button" {...peekMove(m)}>
      <small>{m.kind === 'up' ? '↑ ' : '↓ '}{m.what}</small><b>{moveIn(m, now)}</b><span>{m.name}</span>
      {m.kind === 'up' && m.crew.length > 0 && <div className="mv-crew">{m.crew.map(c => <span key={c}>{c.split(' ').pop()}</span>)}</div>}
    </div>
  );
}
export const MoveLine = ({ m, now }: { m: Move; now: number }) => <div className="mv-line" role="button" {...peekMove(m)}><i>{m.kind === 'up' ? '↑' : '↓'}</i><span>{m.name}</span><em>{m.rough ?? (m.at - now < 14 * DAY ? moveIn(m, now) : dayShort(m.at).replace(/^\w+,? /, ''))}</em></div>;
/** Chips for a crew given by name; who is not in the list of people gets the flag of the agency. */
export const chipFor = (name: string, agency: string, people: Astronaut[], leaving: boolean) => {
  const a = people.find(p => p.name === name);
  return a ? <CrewChip key={name} a={a} leaving={leaving} /> : <span key={name} className="cr" title={name}><i>{flagOf(null, agency) || agency}</i>{initialsOf(name)}</span>;
};

/* ── Teams, series, drivers ── */
/** The crest made for the background of the style in use. */
const Crest = ({ s }: { s: Pick<Side, 'abbr' | 'name' | 'logo' | 'logoDark'> }) => (!s.logo ? <span className="wg-logo wg-abbr">{s.abbr}</span> : !s.logoDark || s.logoDark === s.logo ? <img className="wg-logo" src={s.logo} alt="" />
  : <><img className="wg-logo lg-light" src={s.logo} alt="" /><img className="wg-logo lg-dark" src={s.logoDark} alt="" onError={e => { if (e.currentTarget.src !== s.logo) e.currentTarget.src = s.logo!; }} /></>);
const Logo = ({ src, dark, name }: { src?: string; dark?: string; name: string }) => <Crest s={{ abbr: name.slice(0, 3).toUpperCase(), name, logo: src, logoDark: dark }} />;
const US = { nfl: 'pats', 'college-football': 'cfb', mlb: 'mlb', nba: 'nba' } as Record<string, PassionId>;
const outcome = (e: ObsEvent) => {
  const me = e.home?.mine ? e.home : e.away, it = me === e.home ? e.away : e.home;
  if (!me || !it) return null;
  const a = Number(me.score), b = Number(it.score);
  return me.winner || a > b ? 'W' : it.winner || b > a ? 'L' : 'D';
};
type TeamPeek = Extract<RowPeek, { kind: 'team' }>;
function TeamCard({ t, passion }: { t: TeamPeek; passion: PassionId }) {
  const { now } = useData(), { on: shield } = useSpoiler();
  const [games, setGames] = useState<ObsEvent[] | null | undefined>();
  useEffect(() => {
    let on = true;
    // Only for a card that stays open, not for every row the pointer crosses
    const wait = setTimeout(() => {
      const id = US[t.league] ?? passion;
      (t.sport === 'soccer' ? teamSchedule(id, 'soccer', 'all', t.id) : fullSeason(id, t.sport, t.league, t.id))
        .then(l => { if (on) setGames([...l].sort((a, b) => a.start - b.start)); }).catch(() => { if (on) setGames(null); });
    }, 250);
    return () => { on = false; clearTimeout(wait); };
  }, [t, passion]);
  const played = games?.filter(e => e.state === 'post' && e.home && e.away) ?? [], live = games?.find(e => e.state === 'in'), next = live ?? games?.find(e => e.state === 'pre' && e.start > now - DAY / 4), last = played[played.length - 1];
  const game = (e: ObsEvent) => { const s = inOrder(e); return s ? `${s[0].abbr || s[0].name} – ${s[1].abbr || s[1].name}` : e.title; };
  return (
    <>
      <div className="pk-head"><Logo src={t.logo} dark={t.logoDark} name={t.name} /><div><strong>{t.name}</strong><span>{t.place}</span></div></div>
      <Nums rows={t.facts.map(([k, v]) => [<Score key={k}>{v}</Score>, k])} />
      {games === undefined ? <p className="pk-note">Loading the games…</p> : games === null ? <p className="pk-note">The games are not available right now.</p> : (
        <>
          {played.length > 0 && <div className="pk-form"><small>Last {Math.min(5, played.length)}</small><Score>{played.slice(-5).map(e => { const o = outcome(e); return <i key={e.id} className={shield ? '' : `f-${o}`} title={`${game(e)}, ${dayShort(e.start)}`}>{o}</i>; })}</Score></div>}
          <Facts rows={[
            last && ['Last', <span key="l" className="pk-link" role="button" {...matchAttrs(last.espn)}>{game(last)} <Score>{inOrder(last)!.map(x => x.score).join('–')}</Score>, {dayShort(last.start)} ›</span>],
            next ? [live ? 'Live now' : 'Next', <span key="n" {...(live ? { ...matchAttrs(live.espn, true), className: 'pk-link', role: 'button' } : {})}>{game(next)}{live ? ' ›' : `, ${whenLine(next, now)}`}</span>] : ['Next', 'Nothing scheduled'],
          ]} />
        </>
      )}
      <Foot id={passion} />
    </>
  );
}

type SeriesPeek = Extract<RowPeek, { kind: 'series' }>;
function SeriesCard({ s, passion }: { s: SeriesPeek; passion: PassionId }) {
  const { events, now } = useData(), { on: shield } = useSpoiler();
  const ids = s.teams.map(t => t.id);
  const games = events.filter(e => e.espn?.league === s.league && ids.includes(e.home?.id ?? '') && ids.includes(e.away?.id ?? '')).sort((a, b) => a.start - b.start);
  return (
    <>
      <Kicker id={passion}>{s.round}</Kicker>
      <div className="pk-vs">{s.teams.map((t, i) => (
        <div key={t.id} className={!shield && s.done && s.winner !== t.id ? 'lose' : ''} style={{ order: i * 2 }}><Logo src={`https://a.espncdn.com/i/teamlogos/${s.league}/500/${t.abbr.toLowerCase()}.png`} dark={`https://a.espncdn.com/i/teamlogos/${s.league}/500-dark/${t.abbr.toLowerCase()}.png`} name={t.abbr} /><b>{t.abbr}</b>{t.seed != null && <small>seed {t.seed}</small>}</div>
      ))}<Score as="b" className="pk-big">{s.teams.map(t => t.wins).join('–')}</Score></div>
      <Facts rows={[['Format', `Best of ${s.bestOf}`], ['State', <Score key="s">{s.done ? `${s.teams.find(t => t.id === s.winner)?.abbr ?? ''} won the series` : 'Under way'}</Score>], !s.done && s.next != null && ['Next game', whenLine({ start: s.next, state: 'pre' } as ObsEvent, now)]]} />
      {games.length > 0 && <div className="pk-list">{games.slice(-7).map((e, i) => <div key={e.id} role="button" {...(e.state === 'pre' ? {} : matchAttrs(e.espn, e.state === 'in'))}><small>G{i + 1 + Math.max(0, games.length - 7)}</small><span>{dayShort(e.start)}</span>{e.state === 'pre' ? <em>{hhmm(e.start)}</em> : <Score>{inOrder(e)!.map(x => `${x.abbr} ${x.score}`).join(' – ')}</Score>}</div>)}</div>}
      <Foot id={passion} />
    </>
  );
}

function DriverCard({ name }: { name: string }) {
  const { f1, now } = useData();
  const d = f1?.drivers.find(x => x.name === name);
  if (!f1 || !d) return null;
  const top = Math.max(1, ...f1.drivers.flatMap(x => x.perRace.map(v => v ?? 0))), run = d.perRace.map((v, i) => ({ v, code: f1.codes[i] })).filter(x => x.v != null);
  const best = run.reduce((a, b) => ((b.v ?? 0) > (a.v ?? -1) ? b : a), run[0]), next = f1.races.concat(f1.next?.races ?? []).find(r => !r.cancelled && r.sessions.some(s => s.start > now));
  const gap = d.rank === 1 ? d.points - (f1.drivers[1]?.points ?? 0) : f1.drivers[0].points - d.points;
  return (
    <>
      <Kicker id="f1">Formula 1 · {f1.season}</Kicker>
      <strong className="pk-t">{d.name}</strong>
      <Nums rows={[[<Score key="r">P{d.rank}</Score>, 'in the standings'], [<Score key="p">{d.points}</Score>, 'points'], [<Score key="g">{gap}</Score>, d.rank === 1 ? 'points clear' : 'points behind']]} />
      {run.length > 0 && <><Score as="div" className="pk-bars">{run.map(x => <i key={x.code} title={`${x.code}: ${x.v}`} style={{ height: `${Math.max(4, ((x.v ?? 0) / top) * 100)}%` }} />)}</Score><p className="pk-note">Points in each of {run.length} weekends. Best: <Score>{best.code}, {best.v}</Score>.</p></>}
      {next && <Facts rows={[['Next race', `${next.short}, ${dayShort(next.sessions[next.sessions.length - 1].start)}${year(next.sessions[next.sessions.length - 1].start, now)}`]]} />}
      <Foot id="f1" />
    </>
  );
}
export const peekRow = (r: { name: string; peek?: RowPeek }, passion: PassionId) => {
  const p = r.peek;
  if (!p) return {};
  return peek(r.name, () => (p.kind === 'team' ? <TeamCard key={p.id} t={p} passion={passion} /> : p.kind === 'series' ? <SeriesCard s={p} passion={passion} /> : <DriverCard name={p.name} />));
};

/* ── Events, passions, stories ── */
function EventCard({ e: was }: { e: ObsEvent }) {
  const { events, now } = useData(), e = events.find(x => x.id === was.id) ?? was, sides = inOrder(e), nav = useNavigate(), { on: shield } = useSpoiler();
  const after = events.filter(x => x.passion === e.passion && x.id !== e.id && x.state === 'pre' && x.start > Math.max(now, e.start)).slice(0, 2);
  return (
    <>
      <Kicker id={e.passion} />
      {sides ? <div className="pk-vs">{sides.map((s, i) => <div key={s.abbr + s.name} className={!shield && e.state === 'post' && s.winner === false ? 'lose' : ''} style={{ order: i * 2 }}><Crest s={s} /><b>{s.name}</b>{s.record && <small>{s.record}</small>}</div>)}
        {e.state === 'pre' ? <b className="pk-big">{e.approx ? '≈' : ''}{hhmm(e.start)}</b> : <Score as="b" className="pk-big">{sides.map(s => s.score ?? '–').join('–')}</Score>}</div>
        : <strong className="pk-t">{e.title}<Tbc e={e} /></strong>}
      {e.state === 'pre' && !e.tbc && <div className="pk-cd">in {countdown(e.start - now)}</div>}
      <Facts rows={[
        ['When', `${dayLong(e.start)}${year(e.start, now)}${e.tbc ? ', to be confirmed' : `, ${e.approx ? 'about ' : ''}${hhmm(e.start)} Rome`}`],
        ['Where', e.place], ['On TV', e.tv], [sides ? 'Event' : 'Details', e.sub && e.state !== 'pre' && !sides ? <Score>{e.sub}</Score> : e.sub],
        after.length > 0 && ['Then', <>{after.map(x => <span key={x.id} className="pk-then">{dayShort(x.start)} · {eventName(x)}</span>)}</>],
      ]} />
      <Foot id={e.passion}>{e.espn && e.state !== 'pre' && <button onClick={() => { closePeek(); nav(e.state === 'in' ? `/game/${e.espn!.sport}/${e.espn!.league}/${e.espn!.id}` : `?match=${e.espn!.sport}/${e.espn!.league}/${e.espn!.id}`); }}>{e.state === 'in' ? 'Live page' : 'Match report'} ›</button>}</Foot>
    </>
  );
}
export const peekEvent = (e: ObsEvent) => peek(eventName(e), () => <EventCard e={e} />);

function PassionCard({ f }: { f: Focus }) {
  const { events, news, now } = useData();
  const next = events.filter(e => e.passion === f.id && (e.state === 'in' || (e.state === 'pre' && e.start > now))).slice(0, 3), told = news.filter(n => n.passion === f.id).slice(0, 2);
  return (
    <>
      <Kicker id={f.id}>{f.phase.name}</Kicker>
      <strong className="pk-t">{PASSION[f.id].name}</strong>
      <p className="pk-say">{f.phase.say}</p>
      {next.length > 0 && <div className="pk-list">{next.map(e => <div key={e.id}><span>{eventName(e)}</span><em>{whenLine(e, now)}</em></div>)}</div>}
      {told.length > 0 && <div className="pk-news">{told.map(n => <a key={n.id} href={n.url} target="_blank" rel="noreferrer">{n.title}<small>{n.source} · {newsTime(n.time, now).replace('Today ', '')}</small></a>)}</div>}
      {f.phase.then[0] && <p className="pk-note">Then {f.phase.then[0].name}, from {f.phase.then[0].when}.</p>}
      <Foot id={f.id} />
    </>
  );
}
/** For the buttons that lead to a passion: the card on hover, the page with a click. */
export const peekPassion = (f: Focus) => peek(PASSION[f.id].name, () => <PassionCard f={f} />, true);

function StoryCard({ n }: { n: NewsItem }) {
  const { news, now } = useData(), more = news.filter(x => x.passion === n.passion && x.id !== n.id).slice(0, 3);
  return (
    <>
      <Kicker id={n.passion} />
      <strong className="pk-t">{n.title}</strong>
      <p className="pk-note">{n.source} · {newsTime(n.time, now)}</p>
      {more.length > 0 && <div className="pk-news">{more.map(x => <a key={x.id} href={x.url} target="_blank" rel="noreferrer">{x.title}<small>{x.source} · {newsTime(x.time, now).replace('Today ', '')}</small></a>)}</div>}
      <Foot id={n.passion}>{n.url && <a href={n.url} target="_blank" rel="noreferrer" onClick={closePeek}>Read the story ↗</a>}</Foot>
    </>
  );
}
export const peekStory = (n: NewsItem) => peek(n.title, () => <StoryCard n={n} />);

/* ── Elections ── */
type Party3 = { D: number; R: number; I: number; open: number };
export const peekSeats = (name: string, t: Party3, held: { D: number; R: number }, majority: number) => peek(name, () => (
  <>
    <Kicker id="elez">2026 result</Kicker><strong className="pk-t">{name}</strong>
    <table className="pk-tab"><thead><tr><th /><th>Dem</th><th>Rep</th></tr></thead><tbody>
      <tr><td>Won in 2026</td><td>{t.D + t.I}</td><td>{t.R}</td></tr>
      {held.D + held.R > 0 && <tr><td>Not on the ballot</td><td>{held.D}</td><td>{held.R}</td></tr>}
      <tr className="sum"><td>Total</td><td>{t.D + t.I + held.D}</td><td>{t.R + held.R}</td></tr>
    </tbody></table>
    <Facts rows={[majority > 0 && ['For control', `${majority} seats`], t.I > 0 && ['Independents', `${t.I}, counted with the Democrats`], t.open > 0 && ['Still open', t.open]]} />
    <Foot id="elez" />
  </>
));
export const peekDates = (list: { date: string; title: string }[]) => peek('Next elections', () => (
  <>
    <Kicker id="elez">Next dates</Kicker>
    <div className="pk-list tall">{list.slice(0, 6).map(x => <div key={x.date + x.title}><span>{x.title}</span><em>{dayShort(Date.parse(`${x.date}T12:00:00Z`))} {x.date.slice(0, 4)}</em></div>)}</div>
    <Foot id="elez" />
  </>
));
export const peekPrimaries = (D: { name: string; pct: number }[], R: { name: string; pct: number }[]) => peek('Primary polls for 2028', () => (
  <>
    <Kicker id="elez">2028 primaries · poll average</Kicker>
    {([['Democrats', D, 'dem'], ['Republicans', R, 'rep']] as const).map(([k, l, c]) => <div key={k} className="pk-poll"><small>{k}</small>{l.slice(0, 5).map(x => <div key={x.name}><span>{x.name}</span><i><u style={{ width: `${(x.pct / Math.max(1, l[0].pct)) * 100}%`, background: `var(--${c})` }} /></i><b>{Math.round(x.pct)}%</b></div>)}</div>)}
    <Foot id="elez" />
  </>
));
