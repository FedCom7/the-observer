// Every game a followed team has played, season by season, from ESPN's team schedule.
import { isLight } from '../core/look';
import { MIN } from '../core/time';
import { memJSON } from './gamecast';

const SITE = 'https://site.api.espn.com/apis/site/v2/sports';

export interface ResultSide { id: string; name: string; abbr?: string; logo?: string; score: number | null; pens: number | null; winner: boolean }
export interface Result { id: string; date: number; comp: string; round: string; venue?: string; home: ResultSide; away: ResultSide }
export interface ResultTeam { sport: 'soccer' | 'football' | 'baseball' | 'basketball'; league: string; id: string }

/* eslint-disable @typescript-eslint/no-explicit-any */
export const resultSide = (c: any): ResultSide => ({
  id: String(c?.team?.id ?? c?.id ?? ''), name: c?.team?.shortDisplayName ?? c?.team?.displayName ?? '', abbr: c?.team?.abbreviation,
  logo: (isLight() ? undefined : c?.team?.logos?.[1]?.href) ?? c?.team?.logos?.[0]?.href,
  score: c?.score == null || c.score === '' ? null : Number(c.score.value ?? c.score.displayValue ?? c.score),
  pens: c?.score?.shootoutScore ?? null, winner: Boolean(c?.winner),
});

/** Played games, newest first. `season` is ESPN's year (the starting year for soccer); omit for the current one. */
export async function loadResults(t: ResultTeam, season?: number): Promise<{ season: number; games: Result[] }> {
  // American sports split regular season and playoffs into two schedules; soccer's "all" covers every competition
  const base = `${SITE}/${t.sport}/${t.sport === 'soccer' ? 'all' : t.league}/teams/${t.id}/schedule`;
  const types = t.sport === 'soccer' ? [null] : [2, 3];
  const pages = await Promise.all(types.map(type => {
    const q = [season && `season=${season}`, type && `seasontype=${type}`].filter(Boolean).join('&');
    return memJSON<any>(`${base}${q ? `?${q}` : ''}`, 10 * MIN);
  }));
  const games: Result[] = [];
  for (const [i, j] of pages.entries()) {
    for (const e of j.events ?? []) {
      const c = e.competitions?.[0];
      if (!c?.status?.type?.completed) continue;
      const home = c.competitors?.find((x: any) => x.homeAway === 'home'), away = c.competitors?.find((x: any) => x.homeAway === 'away');
      if (!home || !away) continue;
      const comp = t.sport === 'soccer' ? e.league?.name ?? e.season?.displayName ?? '' : types[i] === 3 ? 'Postseason' : 'Regular season';
      const round = t.sport === 'football' ? (types[i] === 3 ? c.notes?.[0]?.headline ?? '' : e.week?.number ? `Week ${e.week.number}` : '') : c.notes?.[0]?.headline ?? '';
      games.push({ id: String(e.id), date: Date.parse(e.date), comp, round, venue: c.venue?.fullName, home: resultSide(home), away: resultSide(away) });
    }
  }
  return { season: pages[0]?.requestedSeason?.year ?? pages[0]?.season?.year ?? season ?? new Date().getFullYear(), games: games.sort((a, b) => b.date - a.date) };
}

/** Every match of a tournament edition (World Cup, Euro), newest first. */
export async function loadTournament(league: string, year: number): Promise<Result[]> {
  const j = await memJSON<any>(`${SITE}/soccer/${league}/scoreboard?dates=${year}&limit=200`, 60 * MIN);
  const games: Result[] = [];
  for (const e of j.events ?? []) {
    const c = e.competitions?.[0];
    const home = c?.competitors?.find((x: any) => x.homeAway === 'home'), away = c?.competitors?.find((x: any) => x.homeAway === 'away');
    if (!c?.status?.type?.completed || !home || !away) continue;
    const stage = String(e.season?.slug ?? '').replace(/-/g, ' ').replace(/^./, x => x.toUpperCase());
    games.push({ id: String(e.id), date: Date.parse(e.date), comp: stage, round: '', venue: c.venue?.fullName, home: { ...resultSide(home), logo: home.team?.logo }, away: { ...resultSide(away), logo: away.team?.logo } });
  }
  return games.sort((a, b) => b.date - a.date);
}

/** The teams of a league, by name. */
export async function loadTeams(sport: string, league: string): Promise<{ id: string; name: string }[]> {
  const j = await memJSON<any>(`${SITE}/${sport}/${league}/teams?limit=1000`, 24 * 60 * MIN);
  return (j.sports?.[0]?.leagues?.[0]?.teams ?? []).map((t: any) => ({ id: String(t.team.id), name: t.team.displayName as string })).sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name));
}
