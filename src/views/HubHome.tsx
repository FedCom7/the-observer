// The home of the Stadium style: chapters, each opened by a sentence that answers, and everything on cards.
import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { GameTile } from '../components/GameTile';
import { LiveTile, LiveWidget } from '../components/LiveWidget';
import { Art, tintVars } from '../components/passionArt';
import { Theatre } from '../components/Theatre';
import { Tbc, inOrder } from '../components/common';
import { CATS, PASSION, PASSIONS } from '../core/passions';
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

export function HubHome({ open, elections, standings }: { open: Open; elections: ReactNode; standings: ReactNode }) {
  const { events, now, news, standings: tables } = useData();
  const nav = useNavigate();
  const live = events.filter(e => e.state === 'in').sort((a, b) => weight(b) - weight(a));
  const games = events.filter(e => isGame(e) && e.state !== 'in' && weight(e) >= 2 && !e.tbc && (e.state === 'post' ? now - e.start < 36 * HOUR : e.start > now && e.start - now < 4 * DAY));
  const shown = rows([...games].sort((a, b) => weight(b) - weight(a) || Math.abs(a.start - now) - Math.abs(b.start - now)), 12).sort((a, b) => a.start - b.start);
  const seen = new Set<PassionId>();
  const coming = rows(events.filter(e => !isGame(e) && e.state === 'pre' && e.start > now && (e.weight ?? 1) >= 2 && !seen.has(e.passion) && seen.add(e.passion)), 8);
  const nextOf = (id: PassionId) => events.find(e => e.passion === id && e.state === 'pre' && e.start > now);
  const liveIn = new Set(live.map(e => e.passion));
  const places = Object.values(tables).flatMap(t => { const r = t?.rows.find(x => x.mine); return r && Number(r.rank) > 0 ? [`${r.name} ${nth(Number(r.rank))}`] : []; });
  const stories = news.slice(0, 12);
  return (
    <main className="hb">
      <Chapter title={dayLong(now)} answer={watchLine(live, games)} link="Live wall" go={() => nav('/live')}>
        {live.length > 0 && <div className="hb-live">{live.slice(0, 6).map(e => (isGame(e) && e.espn ? <LiveWidget key={e.id} e={e} /> : <LiveTile key={e.id} e={e} onOpen={() => open(e.passion)} />))}</div>}
        {shown.length > 0 && <div className="hb-four">{shown.map(e => <GameTile key={e.id} e={e} onOpen={e.state === 'pre' || !e.espn ? () => open(e.passion) : undefined} extra={e.state === 'pre' ? `in ${countdown(e.start - now)}` : undefined} />)}</div>}
      </Chapter>

      {coming.length > 0 && <Chapter title="Coming up" answer={`${PASSION[coming[0].passion].name} is next, in ${countdown(coming[0].start - now)}.`}>
        <div className="hb-four">{coming.map(e => (
          <button key={e.id} className="pc pc-when" style={tintVars(e.passion) as CSSProperties} onClick={() => open(e.passion)}>
            <Art id={e.passion} /><small>{PASSION[e.passion].name}</small><b>{countdown(e.start - now)}</b>
            <strong>{e.title}<Tbc e={e} /></strong><span>{[`${dayShort(e.start)} ${e.approx ? '≈' : ''}${hhmm(e.start)}`, e.place ?? e.sub].filter(Boolean).join(' · ')}</span>
          </button>))}
        </div>
      </Chapter>}

      <Chapter title="Your passions" answer={`${PASSIONS.length} sections, one card each.`} link="Search" go={() => nav('/center')}>
        <div className="hb-four hb-doors">{PASSIONS.map(p => { const e = nextOf(p.id); return (
          <button key={p.id} className="pc" style={tintVars(p.id) as CSSProperties} onClick={() => open(p.id)}>
            <Art id={p.id} /><strong>{p.name}</strong><span>{liveIn.has(p.id) ? <><i className="live-dot" /> Live now</> : e ? `${dayShort(e.start)} · ${e.title}` : CATS[p.cat]}</span>
          </button>); })}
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
