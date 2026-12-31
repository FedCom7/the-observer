// Past seasons of the team sports and past tournaments: every game opens its match report.
import { useEffect, useState } from 'react';
import { loadTeams, loadTournament, type Result, type ResultTeam } from '../sources/results';
import { GameRow, ResultsList } from './Results';
import { Chips } from './tabs';

/** Any team of a league, any season back to `from`, playoffs included. */
export function LeagueArchive({ sport, league, team, from }: { sport: ResultTeam['sport']; league: string; team: string; from: number }) {
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);
  const [id, setId] = useState(team);
  useEffect(() => { let on = true; loadTeams(sport, league).then(x => on && setTeams(x)).catch(() => {}); return () => { on = false; }; }, [sport, league]);
  const picker = teams.length ? (
    <select className="arc-select" aria-label="Team" value={id} onChange={e => setId(e.target.value)}>
      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
    </select>
  ) : null;
  return <ResultsList key={id} team={{ sport, league, id }} picker={picker} from={from} />;
}

const CUPS = [
  ...[2026, 2022, 2018, 2014, 2010, 2006, 2002].map(y => ({ k: `fifa.world/${y}`, label: `World Cup ${y}` })),
  ...[2024, 2020, 2016, 2012, 2008, 2004].map(y => ({ k: `uefa.euro/${y}`, label: `Euro ${y}` })),
].sort((a, b) => b.k.slice(-4).localeCompare(a.k.slice(-4)));

/** Every World Cup and Euro match, edition by edition. */
export function CupArchive() {
  const [k, setK] = useState(CUPS[0].k);
  const [data, setData] = useState<{ k: string; games?: Result[]; failed?: boolean } | null>(null);
  useEffect(() => {
    let on = true;
    const [league, year] = k.split('/');
    loadTournament(league, Number(year)).then(games => on && setData({ k, games })).catch(() => on && setData({ k, failed: true }));
    return () => { on = false; };
  }, [k]);
  const now = data?.k === k ? data : null;
  return (
    <section className="ocard arc" data-full>
      <h2>Past tournaments, match by match</h2>
      <p className="dek">World Cups and Euros: open a match for the line-ups, the goals and the numbers.</p>
      <Chips label="Tournament" items={CUPS} value={k} set={setK} />
      {!now ? <p className="dek">Loading the matches…</p> : now.failed ? <p className="dek">ESPN did not answer: try again in a moment.</p> : !now.games!.length ? <p className="dek">ESPN has no matches for this edition.</p>
        : <div className="rs-grid">{now.games!.map(g => <GameRow key={g.id} g={g} sport="soccer" league="all" />)}</div>}
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}
