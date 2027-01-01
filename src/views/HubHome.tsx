// The home of the Stadium style: chapters, each opened by a sentence that answers, and everything on cards.
import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { GameTile } from '../components/GameTile';
import { useFocusLine } from '../components/focusLine';
import { LiveTile, LiveWidget } from '../components/LiveWidget';
import { Art, tintVars } from '../components/passionArt';
import { peekEvent, peekPassion } from '../components/peeks';
import { Theatre } from '../components/Theatre';
import { Tbc, inOrder } from '../components/common';
import { PASSION } from '../core/passions';
import { useFocus } from '../core/focus';
import type { Focus } from '../core/phases';
import { useData } from '../core/store';
import { DAY, HOUR, countdown, dayLong, dayShort, hhmm, newsTime } from '../core/time';
import type { ObsEvent, PassionId } from '../core/types';

type Open = (p: PassionId) => void;

function Chapter({ title, answer, link, go, children }: { title: string; answer: string; link?: string; go?: () => void; children: ReactNode }) {
  return (
    <section className="hb-cap">
      <header><div><h2>{title}</h2><p>{answer}</p></div>{link && <button onClick={go}>{link} ›</button>}</header>
      {children}
    </section>
  );
}

const isGame = (e: ObsEvent) => Boolean(e.home && e.away);
const mine = (e: ObsEvent) => Boolean(e.home?.mine || e.away?.mine);
const weight = (e: ObsEvent) => (e.weight ?? 1) + (mine(e) ? 2 : 0);
/** As many cards as fill whole rows of four, unless there are fewer than four. */
const rows = <T,>(list: T[], max: number) => list.slice(0, Math.min(max, list.length < 4 ? list.length : list.length - (list.length % 4)));

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const names = (e: ObsEvent) => { const [a, b] = inOrder(e)!; return [a.name, b.name] as const; };

function watchLine(live: ObsEvent[], games: ObsEvent[]): string {
  const g = live.filter(isGame);
  if (live.length === 1) return g.length ? `${names(g[0])[0]} and ${names(g[0])[1]} are playing right now.` : `${live[0].title} is on right now.`;
  if (live.length) return `${live.length} events are on right now.`;
  const next = games.filter(e => e.state === 'pre').sort((a, b) => weight(b) - weight(a) || a.start - b.start)[0];
  if (!next) return 'No game of yours in the next three days.';
  return `${names(next)[0]} ${next.neutral || next.espn?.sport === 'soccer' ? 'against' : 'at'} ${names(next)[1]} is the one to watch.`;
}

const focusLine = (top: Focus[]) => { const n = top.map(f => PASSION[f.id].name.replace(/^The /, 'the ')); return `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}.`; };

export function HubHome({ open, elections, standings }: { open: Open; elections: ReactNode; standings: ReactNode }) {
  const { events, now, news, standings: tables } = useData();
  const nav = useNavigate(), focus = useFocus(), line = useFocusLine();
  const weightNow = new Map(focus.map(f => [f.id, f.score]));
  const live = events.filter(e => e.state === 'in').sort((a, b) => weight(b) - weight(a));
  const games = events.filter(e => isGame(e) && e.state !== 'in' && weight(e) >= 2 && !e.tbc && (e.state === 'post' ? now - e.start < 36 * HOUR : e.start > now && e.start - now < 4 * DAY));
  const shown = rows([...games].sort((a, b) => weight(b) - weight(a) || Math.abs(a.start - now) - Math.abs(b.start - now)), 12).sort((a, b) => a.start - b.start);
  const seen = new Set<PassionId>();
  // One date for each passion: the eight that matter most, in order of time
  const coming = rows(events.filter(e => !isGame(e) && e.state === 'pre' && e.start > now && (e.weight ?? 1) >= 2 && !seen.has(e.passion) && seen.add(e.passion))
    .sort((a, b) => (weightNow.get(b.passion) ?? 0) - (weightNow.get(a.passion) ?? 0)), 8).sort((a, b) => a.start - b.start);
  // Four passions of the moment, then those under way or close, then the quiet ones: whole rows, and none is left out
  const top = focus.slice(0, 4), others = focus.slice(4), n = Math.min(12, Math.max(4, Math.round(others.filter(f => f.phase.kind !== 'off' || f.score > 1.5).length / 4) * 4));
  const busy = others.slice(0, n), quiet = others.slice(n);
  const places = Object.values(tables).flatMap(t => { const r = t?.rows.find(x => x.mine); return r && Number(r.rank) > 0 ? [`${r.name} ${nth(Number(r.rank))}`] : []; });
  // The latest stories, three for each passion at most, more room for the ones in focus
  const told = new Map<PassionId, number>(), room = (id: PassionId) => (top.some(f => f.id === id) ? 3 : 1);
  const stories = news.filter(x => { const c = told.get(x.passion) ?? 0; if (c >= room(x.passion)) return false; told.set(x.passion, c + 1); return true; }).slice(0, 12);
  return (
    <main className="hb">
      <Chapter title={dayLong(now)} answer={watchLine(live, games)} link="Live wall" go={() => nav('/live')}>
        {live.length > 0 && <div className="hb-live">{live.slice(0, 6).map(e => (isGame(e) && e.espn ? <LiveWidget key={e.id} e={e} /> : <LiveTile key={e.id} e={e} onOpen={() => open(e.passion)} />))}</div>}
        {shown.length > 0 && <div className="hb-four">{shown.map(e => <GameTile key={e.id} e={e} peek={e.state === 'pre' || !e.espn ? peekEvent(e) : undefined} extra={e.state === 'pre' ? `in ${countdown(e.start - now)}` : undefined} />)}</div>}
      </Chapter>

      <Chapter title="In focus" answer={focusLine(top)}>
        <div className="hb-focus">{top.map(f => (
          <button key={f.id} className="pc pc-top" style={tintVars(f.id) as CSSProperties} {...peekPassion(f)} onClick={() => open(f.id)}>
            <Art id={f.id} /><small>{f.phase.name}</small><strong>{PASSION[f.id].name}</strong>
            {f.next && <b>{f.live && <i className="live-dot" />}{line(f.next)}</b>}
            <span>{f.phase.say}</span>
            {f.story && <em>{f.story.title}</em>}
          </button>))}
        </div>
      </Chapter>

      {coming.length > 0 && <Chapter title="Coming up" answer={`${PASSION[coming[0].passion].name} is next, in ${countdown(coming[0].start - now)}.`}>
        <div className="hb-four">{coming.map(e => (
          <button key={e.id} className="pc pc-when" style={tintVars(e.passion) as CSSProperties} {...peekEvent(e)}>
            <Art id={e.passion} /><small>{PASSION[e.passion].name}</small><b>{countdown(e.start - now)}</b>
            <strong>{e.title}<Tbc e={e} /></strong><span>{[`${dayShort(e.start)} ${e.approx ? '≈' : ''}${hhmm(e.start)}`, e.place ?? e.sub].filter(Boolean).join(' · ')}</span>
          </button>))}
        </div>
      </Chapter>}

      <Chapter title="Everything else" answer={quiet.length ? `${busy.length} more under way or close, ${quiet.length} in a quiet phase.` : 'All your other passions.'} link="Search" go={() => nav('/center')}>
        <div className="hb-four hb-doors">{busy.map(f => (
          <button key={f.id} className="pc" style={tintVars(f.id) as CSSProperties} {...peekPassion(f)} onClick={() => open(f.id)}>
            <Art id={f.id} /><small>{f.phase.name}</small><strong>{PASSION[f.id].name}</strong><span>{f.live && <i className="live-dot" />} {f.next ? line(f.next) : f.phase.say}</span>
          </button>))}
        </div>
        <div className="hb-quiet">{quiet.map(f => (
          <button key={f.id} style={tintVars(f.id) as CSSProperties} {...peekPassion(f)} onClick={() => open(f.id)}>
            <strong>{PASSION[f.id].name}</strong><span>{f.phase.name}</span><small>{f.next ? line(f.next) : f.phase.then[0] ? `${f.phase.then[0].name} from ${f.phase.then[0].when}` : ''}</small>
          </button>))}
        </div>
      </Chapter>

      <Chapter title="Standings" answer={places.length ? `${places.slice(0, 4).join(', ')}.` : 'Where everyone stands.'}>{standings}</Chapter>

      <Chapter title="The map" answer="Where it is all happening.">
        <div className="hb-map"><section className="panel map"><Theatre open={open} /></section>{elections}</div>
      </Chapter>

      {stories.length > 0 && <Chapter title="The wire" answer={`${news.filter(n => now - n.time < DAY).length} stories in the last day.`}>
        <ul className="hb-news">{stories.map(n => <li key={n.id}><a href={n.url} target="_blank" rel="noreferrer"><strong>{n.title}</strong><span>{PASSION[n.passion].name} · {newsTime(n.time, now).replace('Today ', '')}</span></a></li>)}</ul>
      </Chapter>}
    </main>
  );
}
