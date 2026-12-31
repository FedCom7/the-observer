// Any team of the leagues around my passions, by name, for the Center's search. Lists load on the first search.
import { alias, hasAll, norm } from '../core/search';
import { MIN } from '../core/time';
import type { PassionId } from '../core/types';
import { memJSON } from './gamecast';

export interface FoundTeam { key: string; sport: 'soccer' | 'football' | 'baseball' | 'basketball'; league: string; leagueName: string; id: string; name: string; color: PassionId; text: string; short: string }

const LEAGUES: { sport: FoundTeam['sport']; league: string; name: string; color: PassionId }[] = [
  { sport: 'soccer', league: 'ita.1', name: 'Serie A', color: 'milan' }, { sport: 'football', league: 'nfl', name: 'NFL', color: 'nfl' },
  { sport: 'basketball', league: 'nba', name: 'NBA', color: 'nba' }, { sport: 'baseball', league: 'mlb', name: 'MLB', color: 'mlb' },
  { sport: 'football', league: 'college-football', name: 'College football', color: 'cfb' },
  { sport: 'soccer', league: 'eng.1', name: 'Premier League', color: 'wc' }, { sport: 'soccer', league: 'esp.1', name: 'LaLiga', color: 'wc' },
  { sport: 'soccer', league: 'ger.1', name: 'Bundesliga', color: 'wc' }, { sport: 'soccer', league: 'fra.1', name: 'Ligue 1', color: 'wc' },
];
/** The teams with their own page. */
const OWN: Record<string, PassionId> = { 'soccer:103': 'milan', 'nfl:17': 'pats', 'college-football:251': 'texas', 'mlb:19': 'dodgers' };
export const ownPage = (t: FoundTeam) => OWN[`${t.sport === 'soccer' ? 'soccer' : t.league}:${t.id}`];

let list: Promise<FoundTeam[]> | null = null;
export function allTeams(): Promise<FoundTeam[]> {
  list ??= Promise.allSettled(LEAGUES.map(async l => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const j = await memJSON<any>(`https://site.api.espn.com/apis/site/v2/sports/${l.sport}/${l.league}/teams?limit=1000`, 24 * 60 * MIN);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (j.sports?.[0]?.leagues?.[0]?.teams ?? []).map(({ team: t }: any): FoundTeam => ({
      key: `${l.league}:${t.id}`, sport: l.sport, league: l.league, leagueName: l.name, id: String(t.id), name: t.displayName, color: l.color,
      text: norm([t.displayName, t.shortDisplayName, t.name, t.location, t.abbreviation].filter(Boolean).join(' ')), short: norm(t.name ?? t.shortDisplayName ?? ''),
    }));
  })).then(r => {
    const ok = r.flatMap(x => (x.status === 'fulfilled' ? x.value : []));
    if (!ok.length) { list = null; throw new Error('The team lists are not available right now.'); }
    return ok;
  });
  return list;
}

/** Best first: the name itself, then names that start with the words. Leagues keep their order. */
export function matchTeams(teams: FoundTeam[], words: string[]): FoundTeam[] {
  if (!words.length || words.join('').length < 3) return [];
  const q = words.map(alias).join(' ');
  const score = (t: FoundTeam) => (norm(t.name) === q || t.short === q ? 0 : ` ${t.text} `.includes(` ${q} `) ? 1 : 2);
  const hits = teams.filter(t => hasAll(t.text, words)).map((t, i) => ({ t, i, s: score(t) })).sort((a, b) => a.s - b.s || a.i - b.i);
  // With a real match, names that merely begin the same way are noise ("Inter" and Florida International)
  const names = new Set<string>();
  return hits.filter(h => h.s < 2 || hits[0].s === 2).map(x => x.t).filter(t => (names.has(t.league + t.name) ? false : (names.add(t.league + t.name), true)));
}
