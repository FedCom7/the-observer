// A game that is not being played, as a tile: two slanted halves in the teams' colours, the time
// or the result in the middle, the stadium at the foot. Once it is over only the winner keeps its colour.
import type { CSSProperties, ReactNode } from 'react';
import { tileInk } from '../core/gameLook';
import { useInks } from '../core/logoInk';
import { dayShort, hhmm, isNight } from '../core/time';
import type { ObsEvent, Side } from '../core/types';
import type { Result, ResultSide } from '../sources/results';
import { TEXAS, type PostGame, type PostTeam } from '../sources/cfb';
import { Score, Tbc, inOrder, useSpoiler } from './common';
import { LiveWidget, WidgetCrest } from './LiveWidget';
import { matchAttrs } from './matchAttrs';

type Game = Pick<ObsEvent, 'home' | 'away' | 'state' | 'start' | 'espn'> & Partial<ObsEvent>;

const ahead = (a: Side, b: Side) => a.winner ?? (b.winner ? false : a.score != null && b.score != null && Number(a.score) !== Number(b.score) ? Number(a.score) > Number(b.score) : undefined);

export function GameTile({ e, extra, foot, onOpen, peek }: { e: Game; /** a card over the tile (components/peeks) instead of the match report */ peek?: object; /** one more thing to say at the foot */ extra?: ReactNode; foot?: ReactNode; /** what a click does, when it is not the match report */ onOpen?: () => void }) {
  const [x, y] = inOrder(e) ?? [], [a, b] = useInks(x, y), { on } = useSpoiler();
  if (!a || !b) return null;
  if (e.state === 'in' && e.id) return <LiveWidget e={e as ObsEvent} />;
  const [ca, cb] = tileInk(a, b), post = e.state === 'post';
  // With the shield on the colours must not give the result away
  const won = post && !on ? (ahead(a, b) ? ' win-a' : ahead(b, a) ? ' win-b' : '') : '';
  const side = (s: Side, k: string) => (
    <span className={`gt-side gt-${k}`}><WidgetCrest s={s} /><b title={s.name}>{s.mine && <em>★ </em>}<span className="gt-ab">{s.abbr || s.name}</span><span className="gt-nm">{s.name}</span></b>{s.record && <small>{s.record}</small>}</span>
  );
  const day = dayShort(e.start), old = post && Date.now() - e.start > 300 * 864e5 ? ` ${new Date(e.start).getFullYear()}` : '';
  const line = foot ?? [e.sub, e.place].filter(Boolean).join(' · ');
  const open = peek ? { role: 'button', ...peek } : onOpen ? { role: 'button', tabIndex: 0, onClick: onOpen, onKeyDown: (k: { key: string }) => { if (k.key === 'Enter') onOpen(); } } : e.espn ? { role: 'button', ...matchAttrs(e.espn) } : {};
  return (
    <div className={`gt${won}${a.mine || b.mine ? ' mine' : ''}`} style={{ '--a': ca, '--b': cb } as CSSProperties} {...open}>
      <div className="gt-in">
        {side(a, 'a')}
        <span className="gt-mid">
          {post ? <Score as="b"><i>{a.score ?? '–'}</i><i>{b.score ?? '–'}</i></Score> : <b>{e.approx ? '≈' : ''}{hhmm(e.start)}</b>}
          <small>{post ? [e.clock && !/^\d/.test(e.clock) ? e.clock : 'Final', ''].join('') : <>{day}{isNight(e.start) ? ' ☾' : ''}<Tbc e={e} /></>}</small>
          {post && <small>{day}{old}</small>}
          {!post && e.tv && <small>{e.tv}</small>}
        </span>
        {side(b, 'b')}
      </div>
      {(line || extra) && <div className="gt-foot">{line}{line && extra ? ' · ' : ''}{extra}</div>}
    </div>
  );
}

/** A game of a team's season, as the schedule gives it. */
export const tileOf = (g: Result, sport: string, league: string, me?: string): Game => {
  const s = (t: ResultSide): Side => ({ abbr: t.abbr ?? '', name: t.name, logo: t.logo, logoDark: t.logo, score: t.score == null ? undefined : `${t.score}${t.pens != null ? ` (${t.pens})` : ''}`, winner: t.winner || undefined, mine: t.id === me || undefined });
  return { home: s(g.home), away: s(g.away), state: 'post', start: g.date, sub: [g.comp, g.round].filter(Boolean).join(' · '), place: g.venue, espn: { sport, league: sport === 'soccer' ? 'all' : league, id: g.id } };
};

export const ncaaLogo = (id: string) => ({ logo: `https://a.espncdn.com/i/teamlogos/ncaa/500/${id}.png`, logoDark: `https://a.espncdn.com/i/teamlogos/ncaa/500-dark/${id}.png` });
/** A bowl or a playoff game of college football. */
export function bowlTile(g: PostGame): Game | null {
  const [a, b] = g.teams;
  if (!a?.id || !b?.id || g.state === 'in') return null;
  const s = (t: PostTeam): Side => ({ abbr: t.abbr, name: t.seed ? `${t.seed} ${t.name}` : t.name, score: t.score, winner: t.winner || undefined, record: t.record, color: t.color, mine: t.id === TEXAS || undefined, ...ncaaLogo(t.id!) });
  return { away: s(a), home: s(b), state: g.state as Game['state'], start: g.start, approx: !g.timeValid, tv: g.tv, espn: { sport: 'football', league: 'college-football', id: g.id } };
}
