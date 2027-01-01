// The match report: one played (or running) game in full, over any page. Line-ups on the pitch,
// the course of the win probability, scoring, team and player numbers and the running commentary,
// all from ESPN's public game summary.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../core/store';
import { MIN, dayLong, hhmm } from '../core/time';
import type { ObsEvent, Side } from '../core/types';
import { withSituation } from '../sources/play';
import { memJSON, parseCast, type Cast, type CastTeam } from '../sources/gamecast';
import { Score } from './common';
import { CastBody, CastHead } from './GameCast';
import { WinProb } from './power';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports';

/**
 * Opens the report for any element carrying data-match (see matchAttrs). The game is kept in the
 * address (?match=), so the back gesture closes the report and a game can be linked.
 */
export function MatchSheet() {
  const nav = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const key = params.get('match');
  const latest = useRef({ setParams, nav });
  latest.current = { setParams, nav };

  useEffect(() => {
    const open = (e: Event) => {
      const at = (e.target as Element).closest?.<HTMLElement>('[data-match]');
      if (!at) return;
      // A result hidden by the spoiler shield is revealed first; links and buttons inside keep their job
      const inner = (e.target as Element).closest('.score, a, button');
      if (inner && inner !== at && at.contains(inner) && (!inner.classList.contains('score') || (inner as HTMLElement).style.filter)) return;
      e.preventDefault();
      e.stopPropagation();
      const m = at.dataset.match!;
      // A live game has a page of its own
      if (at.dataset.live) { latest.current.nav(`/game/${m}`); return; }
      latest.current.setParams(p => { p.set('match', m); return p; }, { state: { match: true } });
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.target as Element).matches?.('[data-match]')) open(e); };
    document.addEventListener('click', open, true);
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('click', open, true); document.removeEventListener('keydown', onKey, true); };
  }, []);

  const close = () => {
    if (location.state?.match) nav(-1);
    else setParams(p => { p.delete('match'); return p; }, { replace: true });
  };
  return key && /^[a-z-]+\/[a-z0-9._-]+\/\d+$/i.test(key) ? <Report key={key} path={key} close={close} /> : null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Match { cast: Cast; raw: any }

/** One game in full, read again every 15 seconds while it is on and every minute just before it starts. */
export function useGame(path: string) {
  const [m, setM] = useState<Match | null | undefined>(undefined);
  useEffect(() => {
    const [sport, league, id] = path.split('/');
    let on = true, timer = 0;
    const load = () => memJSON<any>(`${SITE}/${sport}/${league}/summary?event=${id}`, MIN / 6).then(j => withSituation(j, sport, league, id)).then(raw => {
      const cast = parseCast(raw, sport, true);
      if (!on) return;
      setM(cast ? { cast, raw } : null);
      if (cast?.state === 'in') timer = window.setTimeout(load, 15e3);
      else if (cast?.state === 'pre' && Date.parse(raw.header.competitions[0].date) - Date.now() < 60 * MIN) timer = window.setTimeout(load, MIN);
    }).catch(() => { if (!on) return; setM(x => x ?? null); timer = window.setTimeout(load, 30e3); });
    load();
    return () => { on = false; clearTimeout(timer); };
  }, [path]);
  return m;
}

function Report({ path, close }: { path: string; close: () => void }) {
  const { now } = useData();
  const m = useGame(path);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // On document, so Escape closes the report without also going back home (a window listener)
    const onKey = (e: KeyboardEvent) => { if (e.key !== 'Escape') return; e.stopPropagation(); close(); };
    document.addEventListener('keydown', onKey);
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = before; };
  }, []);
  return (
    <div className="fs-back" onClick={close}>
      <div className="fs match" role="dialog" aria-modal="true" aria-label="Match report" tabIndex={-1} ref={ref} onClick={e => e.stopPropagation()}>
        <div className="fs-bar"><button className="fs-close" aria-label="Close" onClick={close}>×</button></div>
        {m === undefined ? <div className="empty">Loading the match…</div> : m === null ? <div className="empty">ESPN has no report for this game.</div> : <Body m={m} now={now} path={path} />}
      </div>
    </div>
  );
}

export const sideOf = (t: CastTeam): Side => ({ abbr: t.abbr, name: t.name, logo: t.logo, logoDark: t.logoDark, score: t.score, winner: t.winner, rank: t.rank, color: t.color, alt: t.alt, record: t.record } as Side);

function Body({ m, now, path }: { m: Match; now: number; path: string }) {
  const { cast: c, raw } = m;
  const comp = raw.header.competitions[0];
  const start = Date.parse(comp.date);
  const e = { home: sideOf(c.teams.home), away: sideOf(c.teams.away), state: c.state, start, clock: c.clock } as ObsEvent;
  const league = raw.header.league?.name;
  const officials: any[] = raw.gameInfo?.officials ?? [];
  const referee = c.sport === 'soccer' ? officials[0]?.displayName : undefined;
  // Win probability through the game (American sports): one point per play, in order
  const wpRaw: any[] = raw.winprobability ?? [];
  const wp = wpRaw.length > 10 ? wpRaw.map((w, i) => ({ t: i / (wpRaw.length - 1), p: Number(w.homeWinPercentage) })) : null;
  const periods = Math.max(c.sport === 'baseball' ? 9 : 4, ...comp.competitors.map((x: any) => x.linescores?.length ?? 0));
  const commentary: any[] = c.sport === 'soccer' ? (raw.commentary ?? []).filter((x: any) => x.text) : [];
  const link = raw.header.links?.find((l: any) => l.rel?.includes('summary') || l.rel?.includes('desktop'))?.href;
  return (
    <div className="mt-body lw">
      <div className="mt-eyebrow">{[league, c.note, dayLong(start), c.state === 'pre' ? null : hhmm(start)].filter(Boolean).join(' · ')}</div>
      <CastHead e={e} c={c} now={now} />
      <div className="lw-where">{[c.venue, c.weather, referee && `Referee ${referee}`, c.odds && `Odds ${c.odds}`, c.tv].filter(Boolean).join(' · ')}</div>
      {wp && <section className="mt-card"><h3>Win probability, play by play</h3><Score as="div"><WinProb points={wp} home={c.teams.home.abbr} away={c.teams.away.abbr} homeColor={c.teams.home.color ?? '#3987e5'} awayColor={c.teams.away.color ?? '#d95926'} periods={periods} prefix={c.sport === 'baseball' ? '' : 'Q'} /></Score></section>}
      {c.sport === 'soccer' && c.lineups && <Pitch c={c} />}
      <section className="mt-card"><CastBody c={c} /></section>
      {c.sport === 'soccer' && <PlayerNumbers raw={raw} c={c} />}
      {commentary.length > 0 && (
        <details className="mt-card lw-more">
          <summary>Minute by minute ({commentary.length})</summary>
          <Score as="div"><ol className="mt-story">{[...commentary].reverse().map((x, i) => <li key={i}><time>{x.time?.displayValue}</time><p>{x.text}</p></li>)}</ol></Score>
        </details>
      )}
      <Link className="mt-link" to={`/game/${path}`}>Open the full page →</Link>
      {link && <a className="mt-link" href={link} target="_blank" rel="noreferrer">Open on ESPN ↗</a>}
    </div>
  );
}

/* ───────────────────────────── Formations ───────────────────────────── */

// How far up the pitch a position plays, and how far to the side (ESPN abbreviations: CD-L, LM, AM-R…)
const depth = (p: string) => (/^G/.test(p) ? 0 : /^(CD|LB|RB|D|SW|LWB|RWB)/.test(p) ? 1 : /^(DM|CDM)/.test(p) ? 2 : /^(AM|CAM)/.test(p) ? 4 : /^(F|CF|LF|RF|ST|S|LW|RW)(\b|-|$)/.test(p) ? 5 : 3);
const lateral = (p: string) => (/^L/.test(p) ? 0 : /-L/.test(p) ? 1 : /-R/.test(p) ? 3 : /^R/.test(p) ? 4 : 2);

/** The two starting elevens drawn on one pitch: the home side on top, attacking down. */
export function Pitch({ c, card = 'mt-card' }: { c: Cast; card?: string }) {
  const half = (key: 'home' | 'away') => {
    const l = c.lineups![key];
    const rows = [1, ...(l.formation ?? '').split('-').map(Number).filter(Boolean)];
    const sorted = [...l.starters].sort((a, b) => depth(a.pos) - depth(b.pos));
    if (rows.reduce((a, b) => a + b, 0) !== sorted.length) return null;
    let at = 0;
    return rows.map(n => sorted.slice(at, (at += n)).sort((a, b) => lateral(a.pos) - lateral(b.pos)));
  };
  const sides = (['home', 'away'] as const).map((k, i) => ({ k, top: i === 0, rows: half(k) }));
  if (sides.some(s => !s.rows)) return null;
  return (
    <section className={card}>
      <h3>Starting line-ups<span>{c.teams.home.abbr} {c.lineups!.home.formation} · {c.teams.away.abbr} {c.lineups!.away.formation}</span></h3>
      <div className="mt-pitch">
        {sides.map(({ k, top, rows }) => (
          <div key={k} className={`mt-half${top ? '' : ' low'}`}>
            {/* Each side faces the other: the top team's rows run downwards, mirrored left to right */}
            {rows!.map((row, i) => (
              <div key={i} className="mt-line">
                {(top ? [...row].reverse() : row).map(p => (
                  <div key={p.name} className="mt-player">
                    <b style={{ borderColor: c.teams[k].color }}>{p.n}</b>
                    <span>{p.name.split(' ').slice(1).join(' ') || p.name}{p.sub === 'out' ? ' ↓' : ''}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

const COLS: [string, string][] = [['totalGoals', 'G'], ['goalAssists', 'A'], ['totalShots', 'Sh'], ['shotsOnTarget', 'SoT'], ['foulsCommitted', 'Fls'], ['yellowCards', 'YC'], ['redCards', 'RC'], ['saves', 'Sv']];

/** Every player who took part, with what ESPN counted for them. */
export function PlayerNumbers({ raw, c, card = 'mt-card', open }: { raw: any; c: Cast; card?: string; open?: boolean }) {
  const rosters: any[] = raw.rosters ?? [];
  const teams = (['home', 'away'] as const).map(k => ({
    k,
    players: (rosters.find(r => r.homeAway === k)?.roster ?? []).filter((p: any) => (p.starter || p.subbedIn) && p.stats?.length),
  })).filter(t => t.players.length);
  if (!teams.length) return null;
  const val = (p: any, k: string) => Number(p.stats.find((s: any) => s.name === k)?.value ?? p.stats.find((s: any) => s.name === k)?.displayValue ?? 0);
  return (
    <details className={`${card} lw-more`} open={open} data-full>
      <summary>Player numbers</summary>
      {teams.map(({ k, players }) => (
        <div key={k} className="lw-scroll">
          <table className="lw-box">
            <thead><tr><th>{c.teams[k].name}</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}</tr></thead>
            <tbody>{players.map((p: any) => (
              <tr key={p.athlete.id ?? p.athlete.displayName}><th>{p.athlete.shortName ?? p.athlete.displayName}{p.subbedIn ? ' ↑' : ''}</th>{COLS.map(([s]) => <td key={s}><Score>{val(p, s) || '·'}</Score></td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ))}
    </details>
  );
}
