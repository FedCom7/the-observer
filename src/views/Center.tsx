import { GameTile } from '../components/GameTile';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Score, Tbc, useSpoiler } from '../components/common';
import { matchAttrs } from '../components/matchAttrs';
import { Crest, NextGame } from '../components/NextGame';
import { ScreenTabs, useTab } from '../components/tabs';
import { LAYOUTS, STYLES, setLook, togglePin, useHub, useLook } from '../core/look';
import { CATS, PASSION, PASSIONS, passionColor } from '../core/passions';
import { dayWindow, eventText, hasAll, norm, parse, searchEvents, searchNews, section, type Query } from '../core/search';
import { useData } from '../core/store';
import { countdown, dayLong, dayShort, fmt, hhmm, newsTime } from '../core/time';
import type { CatId, NewsItem, ObsEvent, PassionId, Standing } from '../core/types';
import { fullSeason, teamSchedule } from '../sources/espn';
import { allTeams, matchTeams, ownPage, type FoundTeam } from '../sources/teamFinder';
import { AC_TABS } from './AcScreens';
import { TABS as APPLE_TABS } from './ApplePage';
import { TABS as AWARDS_TABS } from './AwardsScreens';
import { CFB_TABS } from './CfbScreens';
import { CY_TABS } from '../sources/cycling';
import { DAKAR_TABS } from './DakarScreens';
import { elezTabs } from './ElectionsScreens';
import { F1_TABS } from './F1Screens';
import { FASHION_TABS } from './FashionScreens';
import { WC_TABS } from './FootballScreens';
import { MLB_TABS } from './MlbScreens';
import { MORE_TABS } from './MoreScreens';
import { NBA_TABS } from './NbaScreens';
import { NFL_TABS } from './NflScreens';
import { OLY_TABS } from './OlympicsScreens';
import { ROYAL_TABS } from './RoyalScreens';
import { SKI_TABS } from './SkiScreens';
import { SPACE_TABS } from './SpaceScreens';
import { teamTabs } from './TeamScreens';
import { TENNIS_TABS } from './TennisScreens';
import { WEC_TABS } from './WecScreens';

type Tabs = readonly (readonly [string, string])[];
const SCREENS: Partial<Record<PassionId, Tabs>> = {
  milan: teamTabs('milan'), pats: teamTabs('pats'), texas: teamTabs('texas'), dodgers: teamTabs('dodgers'),
  nfl: NFL_TABS, cfb: CFB_TABS, mlb: MLB_TABS, nba: NBA_TABS, f1: F1_TABS, wec: WEC_TABS, dakar: DAKAR_TABS, more: MORE_TABS,
  elez: elezTabs(Date.now()), space: SPACE_TABS, cicl: CY_TABS, sci: SKI_TABS, tennis: TENNIS_TABS, ac: AC_TABS, royal: ROYAL_TABS,
  awards: AWARDS_TABS, fashion: FASHION_TABS, wc: WC_TABS, oly: OLY_TABS, apple: APPLE_TABS,
};
const TEAMS = ['milan', 'pats', 'texas', 'dodgers'] as const;
type TeamId = (typeof TEAMS)[number];
const isTeam = (id: PassionId): id is TeamId => (TEAMS as readonly string[]).includes(id);
const TABLE: Partial<Record<PassionId, string>> = { milan: 'seriea', pats: 'afceast', texas: 'ap', cfb: 'ap', mlb: 'mlb', dodgers: 'mlb', nba: 'nba', f1: 'f1d' };

const CENTER_TABS = [['hub', 'Search & favourites'], ['look', 'Look & layout']] as const;
const EXAMPLES = ['Quando gioca il Milan', 'Partite giocate Milan', 'Milan Inter', 'Patriots next game', 'Lakers', 'Dakar', 'Oscars', 'MotoGP', 'Domani'];

/** Everything on the calendar. The Slams are on the tennis page only, so they join here. */
function useEvents() {
  const { events, tennis, now } = useData();
  const bucket = Math.floor(now / 60e3);
  return useMemo(() => {
    const slams = (tennis?.slams ?? []).map((s): ObsEvent => {
      const start = Date.parse(s.start), end = Date.parse(s.end), t = bucket * 60e3;
      return { id: `slam:${s.key}:${s.year}`, passion: 'tennis', title: `${s.name} ${s.year}`, sub: `Until ${dayShort(end)} · ${s.surface}`, place: s.place, start, approx: true, weight: 3, state: t < start ? 'pre' : t < end ? 'in' : 'post' };
    });
    return [...events, ...slams].sort((a, b) => a.start - b.start);
  }, [events, tennis, bucket]);
}
/** What to say of a passion with an empty calendar: some keep their games on their page. */
const IDLE: Partial<Record<PassionId, string>> = { nba: 'Games on its page, or search a team', mlb: 'Games on its page, or search a team' };

/** One place for everything followed: search it, pin it, and choose how the app looks. */
export function Center() {
  const [tab, setTab] = useTab(CENTER_TABS);
  return (
    <div className="term">
      <div className="obs term-body ctr">
        <header className="s-hero"><h1>The Center</h1><p>Everything you follow in one place: ask when, against whom and how it went.</p></header>
        <ScreenTabs tabs={CENTER_TABS} tab={tab} set={setTab} label="Center screens" />
        {tab === 'look' ? <LookScreen /> : <Hub />}
      </div>
    </div>
  );
}

// ---------- search and favourites ----------

function Hub() {
  const [params, setParams] = useSearchParams();
  const text = params.get('q') ?? '';
  const picked = params.get('p') as PassionId | null;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true }); }, []);
  const set = (q: string) => setParams(p => { if (q) p.set('q', q); else p.delete('q'); p.delete('p'); return p; }, { replace: true });
  const show = (id: PassionId) => { setParams({ p: id }); window.scrollTo({ top: 0 }); };
  const q = useDeferredValue(text);
  const query = useMemo(() => parse(q), [q]);
  return (
    <>
      <form className="ctr-search" role="search" onSubmit={e => { e.preventDefault(); input.current?.blur(); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
        <input ref={input} type="search" value={text} placeholder="Search a team, a race, a film… or ask: quando gioca il Milan?" aria-label="Search everything" autoComplete="off" autoCorrect="off" spellCheck={false}
          onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Escape' && text) { e.preventDefault(); e.nativeEvent.stopPropagation(); set(''); } }} />
        {(text || picked) && <button type="button" className="btn" onClick={() => { set(''); input.current?.focus(); }}>{picked ? '‹ All' : 'Clear'}</button>}
      </form>
      {!text && !picked && <div className="ctr-ex" aria-label="Examples">{EXAMPLES.map(x => <button key={x} className="pchip" onClick={() => set(x)}>{x}</button>)}</div>}
      {picked && picked in PASSION ? <PassionPanel key={picked} id={picked} q={parse('')} /> : query.text ? <Results q={query} show={show} /> : <Favourites show={show} />}
    </>
  );
}

function Star({ id }: { id: PassionId }) {
  const { pins } = useLook();
  const on = pins.includes(id);
  return <button className={`ctr-star${on ? ' on' : ''}`} aria-pressed={on} title={on ? 'Remove from favourites' : 'Add to favourites'} aria-label={`${PASSION[id].name}: favourite`} onClick={e => { e.stopPropagation(); togglePin(id); }}>{on ? '★' : '☆'}</button>;
}

const sidesOf = (e: ObsEvent) => { const mine = e.home?.mine ? e.home : e.away?.mine ? e.away : null; return mine ? { mine, opp: (mine === e.home ? e.away : e.home) ?? null, home: mine === e.home } : null; };
const resultOf = (e: ObsEvent): 'W' | 'D' | 'L' | null => {
  const s = sidesOf(e);
  if (!s?.opp || e.state !== 'post' || s.mine.score == null) return null;
  if (s.mine.winner) return 'W';
  if (s.opp.winner) return 'L';
  const [a, b] = [Number(s.mine.score), Number(s.opp.score)];
  return a > b ? 'W' : a < b ? 'L' : 'D';
};
const split = (events: ObsEvent[], now: number) => ({
  live: events.filter(e => e.state === 'in'),
  next: events.filter(e => e.state === 'pre' && e.start > now).sort((a, b) => a.start - b.start),
  past: events.filter(e => e.state === 'post').sort((a, b) => b.start - a.start),
});
const vs = (e: ObsEvent) => { const s = sidesOf(e); return s?.opp ? `${s.home || e.neutral ? 'vs' : 'at'} ${s.opp.name}` : e.title; };
const year = (t: number, now: number) => (fmt(t, { year: 'numeric' }) === fmt(now, { year: 'numeric' }) ? '' : ` ${fmt(t, { year: 'numeric' })}`);
const whenText = (e: ObsEvent, now: number) => `${dayShort(e.start)}${year(e.start, now)} · ${e.approx ? '≈ ' : ''}${hhmm(e.start)}`;

function Outcome({ e }: { e: ObsEvent }) {
  const r = resultOf(e), s = sidesOf(e);
  if (s?.opp && s.mine.score != null) return <Score><span className={`ctr-res r-${r}`}>{r}</span> <b>{s.mine.score}–{s.opp.score}</b></Score>;
  if (e.home?.score != null && e.away) return <Score><b>{e.espn?.sport === 'soccer' ? `${e.home.score}–${e.away.score}` : `${e.away.score}–${e.home.score}`}</b></Score>;
  return <span>Done</span>;
}

/** The place in the table, for the teams that have one. */
function useStanding(id: PassionId) {
  const { teams, standings } = useData();
  if (!isTeam(id)) return null;
  const c = teams?.[id]?.card;
  const ap = id === 'texas' ? standings.ap?.rows.find(r => r.mine)?.rank : null;
  return [c?.standing, c?.pts != null ? `${c.pts} pts` : c?.record, ap ? `AP #${ap}` : null].filter(Boolean).join(' · ') || null;
}

function Favourites({ show }: { show: (id: PassionId) => void }) {
  const { now } = useData();
  const events = useEvents();
  const { pins } = useLook();
  const by = useMemo(() => {
    const m = new Map<PassionId, ObsEvent[]>();
    events.forEach(e => m.set(e.passion, [...(m.get(e.passion) ?? []), e]));
    return m;
  }, [events]);
  return (
    <>
      <h2 className="ctr-h">Your favourites</h2>
      {pins.length ? <div className="ctr-pins">{pins.map(id => <PinCard key={id} id={id} events={by.get(id) ?? []} now={now} show={show} />)}</div>
        : <p className="ctr-note">No favourites yet. Press ☆ on anything below to keep it here.</p>}
      <h2 className="ctr-h">Everything you follow</h2>
      <div className="ctr-cats">
        {(Object.keys(CATS) as CatId[]).map(c => {
          const list = PASSIONS.filter(p => p.cat === c);
          return (
            <section key={c} className="ocard">
              <div className="lab"><i className="ctr-dot" style={{ background: `var(--c-${c})` }} />{CATS[c]}</div>
              {list.map(p => {
                const s = split(by.get(p.id) ?? [], now), n = s.live[0] ?? s.next[0];
                return (
                  <div key={p.id} className="ctr-row" role="button" tabIndex={0} onClick={() => show(p.id)} onKeyDown={k => k.key === 'Enter' && show(p.id)}>
                    <div><b>{p.name}</b><small>{n ? `${vs(n)}${n.state === 'in' ? '' : ` · ${dayShort(n.start)}${year(n.start, now)}`}` : IDLE[p.id] ?? 'Nothing scheduled'}</small></div>
                    <span className="x">{s.live.length ? <span className="ctr-live">● Live</span> : n ? countdown(n.start - now) : ''}</span>
                    <Star id={p.id} />
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </>
  );
}

function PinCard({ id, events, now, show }: { id: PassionId; events: ObsEvent[]; now: number; show: (id: PassionId) => void }) {
  const s = split(events, now), n = s.live[0] ?? s.next[0], last = s.past[0], opp = n && sidesOf(n)?.opp;
  const place = useStanding(id);
  return (
    <section className="ocard ctr-pin" role="button" tabIndex={0} style={{ borderTopColor: passionColor(id) }} onClick={() => show(id)} onKeyDown={k => k.key === 'Enter' && k.target === k.currentTarget && show(id)}>
      <div className="ctr-pin-h"><b>{PASSION[id].name}</b><Star id={id} /></div>
      {place && <Score as="div" className="ctr-place">{place}</Score>}
      {n ? (
        <div className="ctr-next">
          {opp && <Crest side={opp} size={38} />}
          <div><b>{vs(n)}<Tbc e={n} /></b><small>{n.state === 'in' ? <span className="ctr-live">● Live · {n.clock ?? 'now'}</span> : <>{whenText(n, now)}{n.sub ? ` · ${n.sub}` : ''}</>}</small></div>
          <span className="ctr-cd">{n.state === 'in' ? (opp ? <Score>{sidesOf(n)!.mine.score ?? 0}–{opp.score ?? 0}</Score> : '') : countdown(n.start - now)}</span>
        </div>
      ) : <p className="ctr-note">Nothing scheduled yet.</p>}
      {last && <div className="ctr-last"><span>Last</span><span>{vs(last)} · {dayShort(last.start)}</span><Outcome e={last} /></div>}
    </section>
  );
}

// ---------- the answer ----------

function useTeams(on: boolean) {
  const [teams, setTeams] = useState<FoundTeam[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (on && !teams) allTeams().then(t => { setTeams(t); setFailed(false); }).catch(() => setFailed(true)); }, [on, teams]);
  return { teams, failed };
}

function Results({ q, show }: { q: Query; show: (id: PassionId) => void }) {
  const { news, now } = useData();
  const events = useEvents();
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => setPick(null), [q.text]);
  // A team outside my own: also when its name contains one of my subjects ("Texas Tech", "Texas Rangers")
  const lookFor = q.passion && !q.rest.length ? [] : q.words;
  const { teams, failed } = useTeams(lookFor.join('').length >= 3);
  const found = useMemo(() => (teams ? matchTeams(teams, lookFor) : []), [teams, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const others = found.filter(t => !ownPage(t));
  const team = others.find(t => t.key === pick) ?? (found[0] && !ownPage(found[0]) ? found[0] : null);
  const own = found[0] ? ownPage(found[0]) : undefined;
  // "Milan Inter" is a question about Milan, "Texas Rangers" is a team: my subject wins when its events answer, unless the name is exactly another team's
  const answered = q.passion != null && q.rest.length > 0 && events.some(e => e.passion === q.passion && hasAll(eventText(e), q.rest));
  const exact = team != null && norm(team.name) === q.words.join(' ');
  const subject = team && (pick || !q.passion || (q.rest.length > 0 && (exact || !answered))) ? null : q.passion ?? own ?? null;

  // Beside a subject the rest is noise (Coppa Italia for "Italia"); beside another team, only its games against mine
  const evs = split(subject ? [] : searchEvents(events, q, now).filter(e => !team || (isTeam(e.passion) && e.espn?.sport === team.sport && (team.sport === 'soccer' || e.espn.league === team.league) && sidesOf(e)?.opp?.id === team.id)), now);
  const stories = subject && !q.rest.length ? [] : searchNews(news, q.words).slice(0, 8);
  const pages = subject ? [] : PASSIONS.flatMap(p => (SCREENS[p.id] ?? []).map(([k, l], i) => ({ id: p.id, k: i ? k : null, label: l, text: norm(`${p.name} ${l}`) }))).filter(x => q.words.length > 0 && hasAll(x.text, q.words)).slice(0, 8);
  const loading = lookFor.join('').length >= 3 && !teams && !failed;
  const lists = [...evs.live, ...(q.when === 'past' ? [] : evs.next.slice(0, 12))], done = q.when === 'next' ? [] : evs.past.slice(0, 12);
  const none = !subject && !team && !lists.length && !done.length && !stories.length && !pages.length;
  return (
    <>
      {subject && <PassionPanel key={`${subject}:${q.text}`} id={subject} q={q} />}
      {!subject && team && (
        <>
          {others.length > 1 && <div className="ctr-ex"><span className="ctr-note">Which one?</span>{others.slice(0, 8).map(t => <button key={t.key} className="pchip" aria-pressed={t.key === team.key} onClick={() => setPick(t.key)}>{t.name} · {t.leagueName}</button>)}</div>}
          <TeamPanel key={team.key} t={team} q={q} />
        </>
      )}
      <div className="ctr-cols">
        {lists.length > 0 && <Games title={team ? 'Against my teams' : 'Coming up'} list={lists} now={now} full />}
        {done.length > 0 && <Games title={team ? 'Already played against my teams' : 'Already run'} list={done} now={now} full />}
        {stories.length > 0 && <News list={stories} now={now} />}
        {pages.length > 0 && <Pages list={pages} />}
      </div>
      {loading && none && <p className="ctr-note">Searching the leagues…</p>}
      {none && !loading && (
        <section className="ocard"><h2>Nothing found for “{q.text}”</h2>
          <p className="dek">{q.day ? 'No event of yours falls on that day.' : failed ? 'The team lists did not answer, so only what you follow was searched. Try again in a moment.' : 'Try the name alone: a team of Serie A, NFL, NBA, MLB, college football or the big European leagues, a race, a rider, a film.'}</p>
          <div className="ctr-ex">{PINS_HINT.map(id => <button key={id} className="pchip" onClick={() => show(id)}>{PASSION[id].name}</button>)}</div>
        </section>
      )}
    </>
  );
}
const PINS_HINT: PassionId[] = ['milan', 'pats', 'f1', 'space'];

/** The events that answer the question: the subject as it was named, then the words left ("Inter"), then the day. */
function narrow(all: ObsEvent[], q: Query, now: number) {
  const named = q.named.length ? all.filter(e => hasAll(eventText(e), q.named)) : [];
  const base = named.length ? named : all;
  const w = dayWindow(q.day, now);
  const list = base.filter(e => (!q.rest.length || hasAll(eventText(e), q.rest)) && (!w || (e.start >= w[0] && e.start < w[1])));
  const asked = q.rest.length > 0 || Boolean(w);
  return { list: asked && !list.length ? base : list, missed: asked && !list.length, filtered: asked && list.length > 0 };
}
const missedText = (q: Query, name: string) => (q.rest.length ? `No event of ${name} matches “${q.rest.join(' ')}” this season. Here is everything.` : `Nothing for ${name} on that day. Here is everything.`);

function PassionPanel({ id, q }: { id: PassionId; q: Query }) {
  const { news, now, teams, standings } = useData();
  const events = useEvents();
  const nav = useNavigate();
  const all = useMemo(() => events.filter(e => e.passion === id), [events, id]);
  const { list, missed, filtered } = narrow(all, q, now);
  const place = useStanding(id);
  // "elezioni senato", "f1 storia": the words left name a section of the page
  const screens = (SCREENS[id] ?? []).slice(1).map(([k, label]) => ({ id, k, label }));
  const asked = q.rest.length ? screens.filter(x => hasAll(norm(x.label), q.rest.map(section))) : [];
  const t = isTeam(id) ? teams?.[id] : undefined;
  const s = split(list, now), next = s.live[0] ?? s.next[0];
  const opp = next && sidesOf(next)?.opp;
  // Asked about one opponent: the record against them, even with no game left this season
  const rival = t?.rivals.find(r => (filtered || missed) && q.rest.length ? hasAll(norm(`${r.name} ${r.card?.name ?? ''}`), q.rest) : r.id === opp?.id);
  const table = TABLE[id] ? standings[TABLE[id]!] : undefined;
  const mine = news.filter(n => n.passion === id), about = searchNews(mine, q.rest.length ? q.rest : q.named);
  const stories = (about.length ? about : mine).slice(0, 6);
  return (
    <>
      <div className="ctr-title">
        <i className="ctr-dot" style={{ background: passionColor(id) }} /><h2>{PASSION[id].name}</h2>{place && <Score className="ctr-place">{place}</Score>}<Star id={id} />
        <button className="btn" onClick={() => nav(`/p/${id}`)}>Open the full page ›</button>
      </div>
      {asked.length > 0 && <div className="ctr-ex"><span className="ctr-note">Go to</span>{asked.map(x => <button key={x.k} className="pchip" aria-pressed onClick={() => nav(`/p/${id}?tab=${x.k}`)}>{PASSION[id].name} · {x.label} ›</button>)}</div>}
      {missed && !asked.length && <p className="ctr-note">{missedText(q, PASSION[id].name)}</p>}
      <Answer s={s} q={q} now={now} rival={rival} table={table} stories={stories} pages={screens} />
      {rival && q.rest.length > 0 && rival.recent.length > 0 && (
        <section className="ocard"><div className="lab">Against {rival.name}{rival.since2001.w + rival.since2001.d + rival.since2001.l ? <> · since 2001 <Score>{rival.since2001.w}W {rival.since2001.d ? `${rival.since2001.d}D ` : ''}{rival.since2001.l}L</Score></> : null}</div>
          <div className="ctr-meet">{rival.recent.slice(0, 10).map(g => <div key={g.date}><small>{dayShort(Date.parse(g.date))} {g.date.slice(0, 4)}</small><span>{g.home ? 'Home' : 'Away'}</span><Score><span className={`ctr-res r-${g.result}`}>{g.result}</span> <b>{g.us}–{g.them}</b></Score></div>)}</div>
        </section>
      )}
    </>
  );
}

function TeamPanel({ t, q }: { t: FoundTeam; q: Query }) {
  const { now } = useData();
  const [list, setList] = useState<ObsEvent[] | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    const load = t.sport === 'soccer' ? teamSchedule(t.color, 'soccer', 'all', t.id) : fullSeason(t.color, t.sport, t.league, t.id);
    load.then(l => { if (on) setList(l); }).catch(() => { if (on) setList(null); });
    return () => { on = false; };
  }, [t]);
  const w = dayWindow(q.day, now);
  const s = list ? split(w ? list.filter(e => e.start >= w[0] && e.start < w[1]) : list, now) : null;
  const done = list ? split(list, now).past : [];
  const n = (r: string) => done.filter(e => resultOf(e) === r).length;
  return (
    <>
      <div className="ctr-title"><i className="ctr-dot" style={{ background: passionColor(t.color) }} /><h2>{t.name}</h2><span className="ctr-place">{t.leagueName}{done.length ? <Score> · {n('W')}W {t.sport === 'soccer' ? `${n('D')}D ` : ''}{n('L')}L{t.sport === 'soccer' ? ' in all competitions' : ''}</Score> : null}</span></div>
      {list === undefined ? <p className="ctr-note">Loading the schedule…</p> : !s ? <p className="ctr-note">The schedule is not available right now.</p>
        : s.live.length + s.next.length + s.past.length ? <Answer s={s} q={q} now={now} /> : <p className="ctr-note">{w ? 'No game that day.' : 'No game in the schedule yet: the season has not started or is over.'}</p>}
    </>
  );
}

interface PageLink { id: PassionId; k: string | null; label: string }
function Answer({ s, q, now, rival, table, stories = [], pages = [] }: { s: ReturnType<typeof split>; q: Query; now: number; rival?: Parameters<typeof NextGame>[0]['rival']; table?: Standing; stories?: NewsItem[]; pages?: PageLink[] }) {
  const next = s.live[0] ?? s.next[0], last = s.past[0];
  const upcoming = (next || !last) && <Games key="next" title="Coming up" list={[...s.live, ...s.next]} now={now} empty="Nothing scheduled." />;
  const played = last && <Games key="past" title={sidesOf(last) ? 'Played' : 'Already run'} list={s.past} now={now} />;
  return (
    <div className="ctr-cols">
      {q.when === 'past' && last
        ? <section className="ocard ctr-answer" {...matchAttrs(last.espn)}><div className="lab">Last · {dayLong(last.start)}{year(last.start, now)}</div><h3>{last.title}</h3><div className="ctr-big"><Outcome e={last} /></div><small>{[last.sub, last.place].filter(Boolean).join(' · ')}</small>{last.espn && <small className="ctr-more">Match report ›</small>}</section>
        : next && <NextGame e={next} now={now} rival={rival} />}
      {q.when === 'past' ? <>{played}{upcoming}</> : <>{upcoming}{played}</>}
      {table && <TableCard s={table} />}
      {stories.length > 0 && <News list={stories} now={now} />}
      {pages.length > 0 && <Pages list={pages} />}
    </div>
  );
}

const FIRST = 8;
function Games({ title, list, now, empty, full }: { title: string; list: ObsEvent[]; now: number; empty?: string; full?: boolean }) {
  const [all, setAll] = useState(false);
  const rows = all ? list : list.slice(0, FIRST), hub = useHub();
  return (
    <section className="ocard">
      <div className="lab">{title}{list.length > 0 && ` · ${list.length}`}</div>
      {!list.length && empty && <p className="ctr-note">{empty}</p>}
      {rows.map(e => {
        if (hub && e.home && e.away) return <div key={e.id} className="gt-row"><GameTile e={e} foot={[full ? PASSION[e.passion].name : null, e.sub, e.place].filter(Boolean).join(' · ')} extra={e.state === 'pre' ? `in ${countdown(e.start - now)}` : undefined} /></div>;
        const opp = full ? null : sidesOf(e)?.opp;
        return (
          <div key={e.id} className="ctr-game" {...matchAttrs(e.state === 'pre' ? null : e.espn, e.state === 'in')}>
            <time>{dayShort(e.start)}<small>{year(e.start, now)}{year(e.start, now) && ' · '}{e.approx ? '≈ ' : ''}{hhmm(e.start)}</small></time>
            {opp ? <Crest side={opp} size={22} /> : <i className="ctr-dot" style={{ background: passionColor(e.passion) }} />}
            <div><b>{full ? e.title : vs(e)}</b><Tbc e={e} /><small>{[full ? PASSION[e.passion].name : null, e.sub, e.home ? e.place : null, e.tv].filter(Boolean).join(' · ')}</small></div>
            <span className="x">{e.state === 'in' ? <span className="ctr-live">● Live</span> : e.state === 'post' ? <Outcome e={e} /> : countdown(e.start - now)}</span>
          </div>
        );
      })}
      {list.length > FIRST && <button className="ctr-all" onClick={() => setAll(a => !a)}>{all ? 'Show less' : `Show all ${list.length}`}</button>}
    </section>
  );
}

function TableCard({ s }: { s: Standing }) {
  const at = s.rows.findIndex(r => r.mine);
  const rows = at >= 6 ? [...s.rows.slice(0, 5), s.rows[at]] : s.rows.slice(0, 6);
  return (
    <section className="ocard"><div className="lab">{s.title}{s.meta ? ` · ${s.meta}` : ''}</div>
      {rows.map(r => <div key={`${r.rank}${r.name}`} className={`ctr-tab${r.mine ? ' me' : ''}`}><span>{r.rank}</span><b>{r.name}</b><Score>{r.values[r.values.length - 1]}</Score></div>)}
    </section>
  );
}

function News({ list, now }: { list: NewsItem[]; now: number }) {
  return (
    <section className="ocard"><div className="lab">News</div>
      <div className="onews">{list.map(n => <a key={n.id} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
    </section>
  );
}

function Pages({ list }: { list: PageLink[] }) {
  const nav = useNavigate();
  const several = new Set(list.map(x => x.id)).size > 1;
  return (
    <section className="ocard"><div className="lab">Go deeper</div>
      <div className="ctr-ex">{list.map(x => <button key={`${x.id}${x.k}`} className="pchip" onClick={() => nav(`/p/${x.id}${x.k ? `?tab=${x.k}` : ''}`)}>{several ? `${PASSION[x.id].name} · ` : ''}{x.label}</button>)}</div>
    </section>
  );
}

// ---------- settings ----------

function LookScreen() {
  const look = useLook();
  const spoiler = useSpoiler();
  return (
    <>
      <Options title="Style" note="Colours and type of the whole app." items={STYLES} value={look.style} set={style => setLook({ style })} mini={id => <Mini style={id} layout="mosaic" />} />
      <Options title="Layout" note="How information is arranged on the home and on every page. On a phone the page is always one column; type size and density still change." items={LAYOUTS} value={look.layout} set={layout => setLook({ layout })} mini={id => <Mini style={look.style} layout={id} />} />
      <section className="ocard ctr-set">
        <div className="ctr-line"><div><h2>Spoiler shield</h2><p className="ctr-note">Blurs every score until you tap it. Useful the morning after a night game.</p></div>
          <button className="btn" role="switch" aria-checked={spoiler.on} aria-pressed={spoiler.on} onClick={spoiler.toggle}>{spoiler.on ? 'On' : 'Off'}</button></div>
      </section>
      <section className="ocard ctr-set">
        <h2>Favourites</h2><p className="ctr-note">What stays at the top of the Center, in the order you add it.</p>
        <div className="ctr-ex">{PASSIONS.map(p => <button key={p.id} className="pchip" aria-pressed={look.pins.includes(p.id)} onClick={() => togglePin(p.id)}>{look.pins.includes(p.id) ? '★' : '☆'} {p.name}</button>)}</div>
      </section>
      <p className="ctr-note">These choices are saved on this device only.</p>
    </>
  );
}

function Options<T extends string>({ title, note, items, value, set, mini }: { title: string; note: string; items: readonly { id: T; name: string; note: string }[]; value: T; set: (v: T) => void; mini: (id: T) => ReactNode }) {
  return (
    <section className="ocard ctr-set">
      <h2>{title}</h2><p className="ctr-note">{note}</p>
      <div className="ctr-opts" style={{ '--n': items.length } as CSSProperties} role="radiogroup" aria-label={title}>
        {items.map(x => (
          <button key={x.id} role="radio" aria-checked={x.id === value} className="ctr-opt" onClick={() => set(x.id)}>
            {mini(x.id)}<b>{x.name}{x.id === value && <em>In use</em>}</b><small>{x.note}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

const Mini = ({ style, layout }: { style: string; layout: string }) => (
  <span className={`ctr-mini m-${style} l-${layout}`} aria-hidden="true">{Array.from({ length: layout === 'compact' ? 12 : layout === 'reading' ? 3 : 6 }, (_, i) => <i key={i}><u /><s /><s /></i>)}</span>
);
