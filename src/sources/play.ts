// What is happening in a game right now, read from ESPN's scoreboard or game summary in one shape:
// ball, downs and timeouts in football, bases and count in baseball, scorers in soccer.
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { LivePlay } from '../core/types';
import { shortName } from './names';

/** Without the clock in front and the empty brackets ESPN leaves while the tacklers are unknown. */
export const tidy = (t?: string) => t?.replace(/^\(\d+:\d+\)\s*/, '').replace(/\s*\(\)/g, '');

const CORE = 'https://sports.core.api.espn.com/v2/sports';

/** Where the ball is, 0–100 from the visitors' goal line (left) to the home side's (right). */
function ballAt(s: any, home: string, away: string): number | undefined {
  const m = String(s.possessionText ?? '').match(/^(\S+) (\d+)$/);
  if (m && m[1] === home) return 100 - Number(m[2]);
  if (m && m[1] === away) return Number(m[2]);
  // ESPN counts yards from the home side's goal line
  return s.yardLine >= 0 && s.yardLine <= 100 ? 100 - s.yardLine : undefined;
}

/** `comp` is the competition of a scoreboard or of a summary's header; `sum` the summary itself, when there is one. */
export function playOf(sport: string, comp: any, sum?: any): LivePlay | undefined {
  const cs: any[] = comp?.competitors ?? [];
  const h = cs.find(c => c.homeAway === 'home'), a = cs.find(c => c.homeAway === 'away');
  if (comp?.status?.type?.state !== 'in' && sum?.header?.competitions?.[0]?.status?.type?.state !== 'in') return undefined;
  const side = (id: any): 'home' | 'away' | undefined => (id == null ? undefined : String(id) === String(h?.team?.id ?? h?.id) ? 'home' : String(id) === String(a?.team?.id ?? a?.id) ? 'away' : undefined);
  const s = sum?.situation ?? comp.situation;
  if (sport === 'football') {
    const last = s?.lastPlay ?? sum?.drives?.current?.plays?.slice(-1)[0];
    // College summaries carry no situation: the end of the last play says the same
    const at = s ?? last?.end;
    const poss = side(s?.possession ?? at?.team?.id);
    const ball = at ? ballAt(at, h?.team?.abbreviation ?? '', a?.team?.abbreviation ?? '') : undefined;
    const down = at?.down > 0;
    const to = (v: any) => (typeof v === 'number' && v >= 0 ? v : undefined);
    return {
      poss, ball, situation: down ? at.downDistanceText ?? undefined : undefined, short: down ? at.shortDownDistanceText ?? undefined : undefined,
      toGain: down && ball !== undefined && poss ? Math.min(100, Math.max(0, ball + (poss === 'home' ? -1 : 1) * at.distance)) : undefined,
      red: Boolean(s?.isRedZone), lastPlay: tidy(last?.text),
      timeouts: to(s?.homeTimeouts) !== undefined ? { home: s.homeTimeouts, away: s.awayTimeouts ?? 0 } : undefined,
    };
  }
  if (sport === 'baseball' && s) {
    const last = s.lastPlay?.text ?? sum?.plays?.filter((p: any) => p.type?.type !== 'start-batterpitcher').slice(-1)[0]?.text;
    return {
      bases: [Boolean(s.onFirst), Boolean(s.onSecond), Boolean(s.onThird)], balls: s.balls ?? 0, strikes: s.strikes ?? 0, outs: s.outs ?? 0, lastPlay: last,
      poss: /^(bot|end)/i.test(comp.status?.type?.shortDetail ?? '') ? 'home' : 'away',
      batter: shortName(s.batter?.athlete), pitcher: shortName(s.pitcher?.athlete),
    };
  }
  if (sport === 'soccer') {
    const scorers = { home: [] as string[], away: [] as string[] };
    const evs: any[] = sum ? sum.keyEvents ?? [] : comp.details ?? [];
    for (const d of evs) {
      const goal = d.scoringPlay, red = d.redCard ?? /red card/i.test(d.type?.text ?? ''), k = side(d.team?.id);
      if (!k || (!goal && !red)) continue;
      const who = shortName(d.athletesInvolved?.[0] ?? d.participants?.[0]?.athlete) ?? '';
      const pen = d.penaltyKick ?? /penalty/i.test(d.type?.text ?? ''), own = d.ownGoal ?? /own goal/i.test(d.type?.text ?? '');
      scorers[k].push(`${who} ${d.clock?.displayValue ?? ''}${red ? ' 🟥' : own ? ' (og)' : pen ? ' (pen)' : ''}`.trim());
    }
    return { scorers, lastPlay: sum?.commentary?.slice(-1)[0]?.text };
  }
  if (sport === 'basketball') {
    const last = s?.lastPlay ?? sum?.plays?.slice(-1)[0];
    return { lastPlay: last?.text, poss: undefined };
  }
  return undefined;
}

/** A summary completed, for football, with the live situation (down, ball, timeouts) ESPN serves on its own. */
export async function withSituation<T>(sum: T, sport: string, league: string, id: string): Promise<T> {
  const j = sum as any;
  if (sport !== 'football' || j?.header?.competitions?.[0]?.status?.type?.state !== 'in') return sum;
  try {
    const res = await fetch(`${CORE}/${sport}/leagues/${league}/events/${id}/competitions/${id}/situation`);
    if (!res.ok) return sum;
    const s = await res.json();
    if (s.yardLine === undefined) return sum;
    const last = j.drives?.current?.plays?.slice(-1)[0];
    return { ...j, situation: { ...s, possession: s.team?.$ref?.match(/teams\/(\d+)/)?.[1], lastPlay: last ? { text: last.text } : j.situation?.lastPlay } };
  } catch { return sum; }
}
