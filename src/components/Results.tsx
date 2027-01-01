// A followed team's games, season by season and competition by competition: each opens its match report.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { dayShort } from '../core/time';
import { loadResults, type Result, type ResultTeam } from '../sources/results';
import { Score } from './common';
import { GameTile, tileOf } from './GameTile';
import { matchAttrs } from './matchAttrs';
import { useHub } from '../core/look';
import { Chips } from './tabs';

const SHOWN = 12;

/** One played game; with `me`, marked won, drawn or lost from that team's side. */
export function GameRow({ g, sport, league, me }: { g: Result; sport: ResultTeam['sport']; league: string; me?: string }) {
  const hub = useHub();
  const [mine, other] = g.home.id === me ? [g.home, g.away] : [g.away, g.home];
  const res = mine.winner ? 'W' : other.winner ? 'L' : 'D';
  const row = (s: Result['home']) => (
    <span className="rs-t" style={{ fontWeight: s.winner ? 700 : 400, color: s.winner ? 'var(--o-ink)' : 'var(--o-ink2)' }}>
      {s.logo ? <img src={s.logo} alt="" loading="lazy" /> : <i />}<span>{s.name}</span>
      <Score as="b">{s.score ?? ''}{s.pens != null ? ` (${s.pens})` : ''}</Score>
    </span>
  );
  if (hub) return <GameTile e={tileOf(g, sport, league, me)} />;
  return (
    <div className="rs-game" role="button" {...matchAttrs({ sport, league: sport === 'soccer' ? 'all' : league, id: g.id })}>
      <small>{dayShort(g.date)}{[g.comp, g.round].some(Boolean) ? ' · ' : ''}{[g.comp, g.round].filter(Boolean).join(' · ')}{me && <Score><em className={`r-${res}`}>{res}</em></Score>}</small>
      {row(g.home)}{row(g.away)}
      {g.venue && <small>{g.venue}</small>}
    </div>
  );
}

export function ResultsList({ team, seasons = 3, picker, from }: { team: ResultTeam; seasons?: number; picker?: ReactNode; from?: number }) {
  const [back, setBack] = useState(0);
  const [comp, setComp] = useState('all');
  const [all, setAll] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [data, setData] = useState<{ back: number; games: Result[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const season = back && current ? current - back : undefined;
  const opened = useRef(false);
  useEffect(() => {
    let on = true;
    setFailed(false);
    loadResults(team, season).then(x => {
      if (!on) return;
      if (!season) setCurrent(x.season);
      // Between two seasons the new one is still empty: open on the last one played
      if (!opened.current) { opened.current = true; if (!x.games.length && seasons > 1) return setBack(1); }
      setData({ back, games: x.games });
    }).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, [team.sport, team.id, season, back]);
  const games = data?.back === back ? data.games : null;
  const comps = [...new Set(games?.map(g => g.comp) ?? [])];
  const list = (games ?? []).filter(g => comp === 'all' || g.comp === comp);
  // ESPN names a basketball season after the year it ends, a soccer one after the year it starts
  const name = (y: number) => (team.sport === 'soccer' ? `${y}–${String(y + 1).slice(2)}` : team.sport === 'basketball' ? `${y - 1}–${String(y).slice(2)}` : String(y));
  return (
    <section className="ocard">
      <h2>Results and match reports</h2>
      <p className="dek">Open a game for the line-ups, the scoring and the numbers.</p>
      {picker}
      {current && <Chips label="Season" items={Array.from({ length: from ? current - from + 1 : seasons }, (_, k) => ({ k, label: name(current - k) }))} value={back} set={k => { setBack(k); setComp('all'); setAll(false); }} />}
      {comps.length > 1 && <Chips label="Competition" items={['all', ...comps].map(k => ({ k, label: k === 'all' ? 'All competitions' : k }))} value={comp} set={k => { setComp(k); setAll(false); }} />}
      {failed ? <p className="dek">ESPN did not answer: try again in a moment.</p> : !games ? <p className="dek">Loading the games…</p> : !list.length ? <p className="dek">No game played yet.</p> : (
        <>
          <div className="rs-grid">
            {(all ? list : list.slice(0, SHOWN)).map(g => <GameRow key={g.id} g={g} sport={team.sport} league={team.league} me={team.id} />)}
          </div>
          {list.length > SHOWN && <button className="btn rs-more" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `All ${list.length} games`}</button>}
        </>
      )}
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}
