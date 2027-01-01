// The College Football Playoff on one board, after Apple Sports: a column for each round, a card for
// each game with the teams' logos, seeds and scores, lines that lead the winners to the next round.
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Score } from '../components/common';
import { matchAttrs } from '../components/matchAttrs';
import { clockText, widgetInk } from '../core/gameLook';
import { countdown, dayLong, dayShort, hhmm } from '../core/time';
import { TEXAS, type CfpRound, type PostGame, type PostTeam } from '../sources/cfb';

const ROUNDS: [CfpRound, string][] = [['First Round', 'First Round'], ['Quarterfinal', 'Quarterfinals'], ['Semifinal', 'Semifinals'], ['National Championship', 'National Championship']];
const WIKI = (path: string) => `https://upload.wikimedia.org/wikipedia/${path}`;
const CFP_LOGO = WIKI('commons/2/23/College_Football_Playoff_Logo_%282026_Update%29.svg');
const BOWL_LOGO: Record<string, string> = {
  'Rose Bowl': WIKI('en/a/a3/Rose_Bowl_Game_logo.svg'), 'Sugar Bowl': WIKI('en/9/98/Sugar_Bowl_Logo.svg'), 'Orange Bowl': WIKI('en/5/51/Orange_Bowl_logo.svg'),
  'Cotton Bowl': WIKI('en/3/3b/Cotton_Bowl_logo.svg'), 'Peach Bowl': WIKI('en/3/39/Peach_Bowl_logo.svg'), 'Fiesta Bowl': WIKI('en/9/9d/Fiesta_Bowl_Logo.svg'),
};

/** The logo of a playoff bowl (or of the playoff itself), on white: several are drawn for it. */
export function BowlBadge({ g, size = 30 }: { g?: Pick<PostGame, 'bowl' | 'cfp'>; size?: number }) {
  if (g && !g.cfp) return null;
  return <span className="cfp-badge" style={{ width: size, height: size }}><img src={(g && BOWL_LOGO[g.bowl]) || CFP_LOGO} alt={g && BOWL_LOGO[g.bowl] ? g.bowl : 'College Football Playoff'} loading="lazy" /></span>;
}

/** Where a game sits in the bracket, top to bottom, from the seeds in it: every winner then moves straight across. */
const SLOTS = [[1, 8, 9], [4, 5, 12], [2, 7, 10], [3, 6, 11]];
const slotOf = (g: PostGame) => { const at = g.teams.map(t => SLOTS.findIndex(x => t.id && x.includes(t.seed ?? 0))).filter(i => i >= 0); return at.length ? Math.min(...at) : null; };

/** The games of a round in their places; one whose teams are still unknown takes a place left free. */
function inPlaces(games: PostGame[], places: number): (PostGame | null)[] {
  const out: (PostGame | null)[] = Array(places).fill(null), rest: PostGame[] = [];
  for (const g of [...games].sort((a, b) => a.start - b.start)) { const s = slotOf(g), at = s === null ? null : Math.floor((s * places) / 4); if (at !== null && !out[at]) out[at] = g; else rest.push(g); }
  rest.forEach(g => { const at = out.indexOf(null); if (at >= 0) out[at] = g; });
  return out;
}

export function CfpBracket({ games, now }: { games: PostGame[]; now: number }) {
  const cols = ROUNDS.map(([r], i) => inPlaces(games.filter(g => g.cfp === r), [4, 4, 2, 1][i]));
  // On a phone one round fills the screen: open on the one being played
  const scroll = useRef<HTMLDivElement>(null), round = Math.max(0, cols.findIndex(c => c.some(g => g && g.state !== 'post')));
  useLayoutEffect(() => { const el = scroll.current, h = el?.querySelectorAll<HTMLElement>('h3')[round]; if (el && h && el.scrollWidth > el.clientWidth) el.scrollLeft = h.offsetLeft - el.offsetLeft - (el.clientWidth - h.offsetWidth) / 2; }, [round]);
  const final = cols[3][0], champion = final?.state === 'post' ? final.teams.find(t => t.winner) : null;
  return (
    <>
      <header className="cfp-head">
        <BowlBadge size={64} />
        <div><h2>College Football Playoff</h2><p className="dek">{champion ? <>National champions: <Score as="b">{champion.name}</Score></> : 'Twelve teams: the first round on campus, then the bowls and the final.'}</p></div>
      </header>
      <div className="cfp-scroll" ref={scroll}>
        <div className="cfp-board">
          {ROUNDS.map(([r, name], c) => <h3 key={r} style={{ gridColumn: c + 1 }}>{name}</h3>)}
          {cols.flatMap((col, c) => col.map((g, i) => {
            const span = 8 / col.length, before = c > 0 ? cols[c - 1] : null;
            // The team still to come is the winner of the game before, when that is known
            const from = before ? (c === 1 ? [before[i]] : [before[i * 2], before[i * 2 + 1]]) : [];
            return (
              <div key={`${c}-${i}`} className={`cfp-cell c${c}${c === 2 || c === 3 ? ' joins' : ''}${c < 3 ? ' leads' : ''}${c === 1 || c === 2 ? (i % 2 ? ' from-low' : ' from-top') : ''}`} style={{ gridColumn: c + 1, gridRow: `${2 + i * span} / span ${span}` } as CSSProperties}>
                {g ? <Game g={g} now={now} from={from} /> : <div className="cfp-game" />}
              </div>
            );
          }))}
        </div>
      </div>
    </>
  );
}

function Game({ g, now, from }: { g: PostGame; now: number; from: (PostGame | null)[] }) {
  const live = g.state === 'in', done = g.state === 'post';
  const known = new Set(g.teams.map(t => t.id).filter(Boolean));
  const open = from.filter((x): x is PostGame => x !== null && !x.teams.some(t => t.id && known.has(t.id)));
  const ink = widgetInk({ abbr: '', name: '', color: g.teams[0]?.color }, { abbr: '', name: '', color: g.teams[1]?.color });
  const row = (t: PostTeam, i: number) => {
    const src = t.id ? null : open[Math.min(i, open.length - 1)];
    return (
      <div key={i} className={`cfp-team${done && !t.winner ? ' lose' : ''}${t.id === TEXAS ? ' mine' : ''}`}>
        {t.id ? <><img className="lg-light" src={`https://a.espncdn.com/i/teamlogos/ncaa/500/${t.id}.png`} alt="" loading="lazy" /><img className="lg-dark" src={`https://a.espncdn.com/i/teamlogos/ncaa/500-dark/${t.id}.png`} alt="" loading="lazy" /></> : <i className="cfp-tbd" />}
        <span>{t.seed && t.id ? <small>{t.seed}</small> : null}{t.id ? t.name : src ? <em>{src.cfp === 'First Round' ? `Winner ${src.teams.map(x => x.abbr).join('/')}` : `${src.bowl} winner`}</em> : <em>To be decided</em>}</span>
        {g.state === 'pre' ? <small>{t.id ? t.record : ''}</small> : <Score as="b">{t.score}</Score>}
        {done && t.winner ? <Score className="cfp-win">◀</Score> : <i />}
      </div>
    );
  };
  return (
    <div className={`cfp-game${live ? ' on-air' : ''}`} role="button" {...matchAttrs(known.size ? { sport: 'football', league: 'college-football', id: g.id } : null, live)}
      style={live ? { background: `linear-gradient(160deg, ${ink[0]}, ${ink[1]})` } : undefined}>
      <div className="cfp-top">
        <span>{live ? <><i className="live-dot" />{clockText(g.clock)}</> : done ? <>{g.clock ?? 'Final'} · {dayShort(g.start)}</> : <>{dayShort(g.start)}{g.timeValid ? ` · ${hhmm(g.start)}` : ''}</>}</span>
        {g.cfp !== 'First Round' && <BowlBadge g={g} />}
      </div>
      {g.teams.map(row)}
      <div className="cfp-foot">{g.cfp === 'First Round' || g.bowl === g.cfp ? '' : <b>{g.bowl}</b>}{[g.venue === g.bowl ? g.city : g.venue, g.state === 'pre' ? g.tv : null, g.state === 'pre' && g.start > now ? `in ${(g.start - now < 864e5 ? `${Math.ceil((g.start - now) / 36e5)}h` : countdown(g.start - now).replace(/ .*/, ''))}` : null].filter(Boolean).join(' · ')}</div>
    </div>
  );
}

/** The bowls that host the playoff this season. */
export function PlayoffBowls({ games }: { games: PostGame[] }) {
  const list = games.filter(g => g.cfp && g.cfp !== 'First Round').sort((a, b) => a.start - b.start);
  if (!list.length) return null;
  return (
    <section className="ocard">
      <h2>The stages of the playoff</h2>
      {list.map(g => <div key={g.id} className="cfp-stage"><BowlBadge g={g} size={46} /><div><b>{g.bowl}</b><small>{g.cfp === g.bowl ? '' : `${g.cfp} · `}{dayLong(g.start)}</small><small>{[g.venue, g.city].filter(Boolean).join(', ')}</small></div></div>)}
      <div className="osrc">Logos: Wikipedia</div>
    </section>
  );
}
