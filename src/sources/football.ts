// Men's World Cup and Euros: public/data/football.json (scripts/collect/football.mjs) for the
// tournaments, plus ESPN live from the browser for Italy's matches and the Nations League,
// which seeds the Euro qualifying draw. ESPN JSON is untyped, read as `any`.
import { getJSON } from '../core/fetcher';
import { HOUR, MIN, romeAt } from '../core/time';
import type { ObsEvent } from '../core/types';
import { toEvent } from './espn';

export const ITALY = '162';
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

export interface WcSide { abbr: string; name: string; logo: string | null; score: number | null; pens: number | null; winner: boolean }
export interface WcMatch { id: string; date: string; stage: string; round: string; group: string | null; state: 'pre' | 'in' | 'post'; detail: string; home: WcSide | null; away: WcSide | null; venue: string; city: string; country: string }
export interface GroupRow { rank: number; abbr: string; name: string; logo: string | null; p: number; w: number; d: number; l: number; gd: string; pts: number }
export interface WorldCup { year: number; champion: WcSide | null; runnerUp: WcSide | null; third: WcSide | null; goals: number; matches: WcMatch[]; groups: { name: string; rows: GroupRow[] }[] }
/** `tbd`: the winner (or the loser) of a Nations League quarter-final not played yet */
export interface QualTeam { code: string | null; tbd?: { win: boolean; teams: string[] }; w: number; d: number; l: number; gf: number; ga: number; p: number; pts: number }
export interface QualMatch { home: string; away: string; date: string | null; timed?: boolean; score: [number, number] | null }
export interface Euro {
  year: number; from: string | null; to: string | null; hosts: string[]; venues: { city: string; stadium: string; loc: [number, number] }[];
  opening: { venue: string; date: string | null } | null; holder: string;
  qualifying: {
    draw: { date: string; approxTime: boolean; place: string; done: boolean } | null;
    schedule: { stage: string; label: string; from: string; to: string }[];
    groups: { name: string; teams: QualTeam[]; matches?: QualMatch[] }[];
    pots: { pot: string; teams: { code: string; note: string | null }[] }[];
  } | null;
}
export interface NextWorldCup { year: number; from: string | null; to: string | null; hosts: string[]; centenary: string[]; qualified: { code: string; note: string | null }[]; formats: { conf: string; text: string }[]; slots?: { conf: string; direct: number; hosts: number; playoff: number }[] }
export interface NationsGroup { name: string; rows: { rank: number; name: string; abbr: string; logo?: string; p: number; w: number; d: number; l: number; gd: string; pts: number; mine: boolean }[] }

export interface FootballData {
  updated: string; worldCup: WorldCup | null; euro: Euro | null; nextWorldCup: NextWorldCup | null;
  /** Every final and how Italy did (Wikipedia) */
  finals?: { worldCup: Final[]; euro: Final[] } | null;
  /** Italy, results and fixtures (ESPN, live) */
  italy: ObsEvent[];
  /** Nations League groups (ESPN) */
  nations: NationsGroup[];
}

const stat = (e: any, n: string) => e.stats?.find((s: any) => s.name === n)?.displayValue ?? '';

async function italy(): Promise<ObsEvent[]> {
  const y = new Date().getFullYear();
  const pages = await Promise.allSettled([`${SITE}/all/teams/${ITALY}/schedule?season=${y - 1}`, `${SITE}/all/teams/${ITALY}/schedule?season=${y}`, `${SITE}/all/teams/${ITALY}/schedule?fixture=true`].map(u => getJSON<any>(u, 30 * MIN)));
  const seen = new Set<string>();
  return pages.flatMap(p => (p.status === 'fulfilled' ? p.value.events ?? [] : []))
    .map((e: any) => {
      const ev = toEvent(e, 'wc', 'soccer', e.league?.slug ?? 'all', ITALY);
      const friendly = /friendly/i.test(e.league?.slug ?? '');
      return { ...ev, sub: e.league?.name ?? ev.sub, weight: (friendly ? 1 : 2) as 1 | 2 };
    })
    .filter(ev => (seen.has(ev.id) ? false : (seen.add(ev.id), true)))
    .sort((a, b) => a.start - b.start);
}

async function nations(): Promise<NationsGroup[]> {
  const j = await getJSON<any>('https://site.api.espn.com/apis/v2/sports/soccer/uefa.nations/standings', HOUR);
  return (j.children ?? []).map((g: any) => ({
    name: g.name,
    rows: (g.standings?.entries ?? []).map((e: any) => ({
      rank: Number(stat(e, 'rank')) || 0, name: e.team?.shortDisplayName ?? e.team?.displayName ?? '', abbr: e.team?.abbreviation ?? '', logo: e.team?.logos?.[0]?.href,
      p: Number(stat(e, 'gamesPlayed')) || 0, w: Number(stat(e, 'wins')) || 0, d: Number(stat(e, 'ties')) || 0, l: Number(stat(e, 'losses')) || 0,
      gd: stat(e, 'pointDifferential'), pts: Number(stat(e, 'points')) || 0, mine: String(e.team?.id) === ITALY,
    })).sort((a: any, b: any) => a.rank - b.rank),
  }));
}

export async function loadFootball(): Promise<FootballData> {
  /* the editions played after the lists below */
  const [file, it, nl] = await Promise.allSettled([getJSON<Omit<FootballData, 'italy' | 'nations'>>(`${import.meta.env.BASE_URL}data/football.json`, 10 * MIN), italy(), nations()]);
  if (file.status === 'rejected') throw file.reason;
  const f = file.value, last = f.worldCup;
  for (const x of f.finals?.worldCup ?? []) if (!WC_FINALS.some(y => y.year === x.year)) { WC_FINALS.push({ ...x, ...(last?.champion && last.year === x.year ? { goals: last.goals, matches: last.matches.length } : {}) }); WC_WINNERS.push([x.year, x.winner]); }
  for (const x of f.finals?.euro ?? []) if (!EURO_FINALS.some(y => y.year === x.year)) { EURO_FINALS.push(x); EURO_WINNERS.push([x.year, x.winner]); }
  return { ...file.value, italy: it.status === 'fulfilled' ? it.value : [], nations: nl.status === 'fulfilled' ? nl.value : [] };
}

/** Calendar: Italy's matches, the qualifying draw, the opening matches of the tournaments. */
export function footballEvents(d: FootballData): ObsEvent[] {
  const out: ObsEvent[] = [...d.italy];
  const q = d.euro?.qualifying;
  if (q?.draw) out.push({ id: `wc:euroq-draw:${d.euro!.year}`, passion: 'wc', title: `Euro ${d.euro!.year} qualifying draw`, sub: `${q.draw.place} · Italy in ${q.pots.find(p => p.teams.some(t => t.code === 'ITA'))?.pot ?? 'the draw'}`, start: Date.parse(q.draw.date), state: q.draw.done ? 'post' : 'pre', weight: 3, approx: q.draw.approxTime, place: q.draw.place });
  const e = d.euro;
  if (e?.opening?.date) out.push({ id: `wc:euro-open:${e.year}`, passion: 'wc', title: `Euro ${e.year} opening match`, sub: e.opening.venue, start: Date.parse(e.opening.date), state: 'pre', weight: 3, approx: true, place: e.opening.venue });
  const n = d.nextWorldCup;
  if (n?.from) {
    const [y, m, dd] = n.from.slice(0, 10).split('-').map(Number);
    out.push({ id: `wc:wc-open:${n.year}`, passion: 'wc', title: `${n.year} World Cup opening match`, sub: n.hosts.join(', '), start: romeAt(y, m, dd, 21), state: 'pre', weight: 3, approx: true, tbc: true });
  }
  return out;
}

/** Every final, and how Italy did. loadFootball adds the editions played after the last one here. */
export interface Final { year: number; host: string; winner: string; second: string; score: string; goals?: number; matches?: number; italy: string }
export const WC_FINALS: Final[] = [
  { year: 1930, host: 'Uruguay', winner: 'URU', second: 'ARG', score: '4–2', goals: 70, matches: 18, italy: 'Did not enter' },
  { year: 1934, host: 'Italy', winner: 'ITA', second: 'TCH', score: '2–1 a.e.t.', goals: 70, matches: 17, italy: 'Winners' },
  { year: 1938, host: 'France', winner: 'ITA', second: 'HUN', score: '4–2', goals: 84, matches: 18, italy: 'Winners' },
  { year: 1950, host: 'Brazil', winner: 'URU', second: 'BRA', score: '2–1', goals: 88, matches: 22, italy: 'Group stage' },
  { year: 1954, host: 'Switzerland', winner: 'FRG', second: 'HUN', score: '3–2', goals: 140, matches: 26, italy: 'Group stage' },
  { year: 1958, host: 'Sweden', winner: 'BRA', second: 'SWE', score: '5–2', goals: 126, matches: 35, italy: 'Did not qualify' },
  { year: 1962, host: 'Chile', winner: 'BRA', second: 'TCH', score: '3–1', goals: 89, matches: 32, italy: 'Group stage' },
  { year: 1966, host: 'England', winner: 'ENG', second: 'FRG', score: '4–2 a.e.t.', goals: 89, matches: 32, italy: 'Group stage' },
  { year: 1970, host: 'Mexico', winner: 'BRA', second: 'ITA', score: '4–1', goals: 95, matches: 32, italy: 'Runners-up' },
  { year: 1974, host: 'West Germany', winner: 'FRG', second: 'NED', score: '2–1', goals: 97, matches: 38, italy: 'Group stage' },
  { year: 1978, host: 'Argentina', winner: 'ARG', second: 'NED', score: '3–1 a.e.t.', goals: 102, matches: 38, italy: 'Fourth place' },
  { year: 1982, host: 'Spain', winner: 'ITA', second: 'FRG', score: '3–1', goals: 146, matches: 52, italy: 'Winners' },
  { year: 1986, host: 'Mexico', winner: 'ARG', second: 'FRG', score: '3–2', goals: 132, matches: 52, italy: 'Round of 16' },
  { year: 1990, host: 'Italy', winner: 'FRG', second: 'ARG', score: '1–0', goals: 115, matches: 52, italy: 'Third place' },
  { year: 1994, host: 'the United States', winner: 'BRA', second: 'ITA', score: '0–0 (3–2 p)', goals: 141, matches: 52, italy: 'Runners-up' },
  { year: 1998, host: 'France', winner: 'FRA', second: 'BRA', score: '3–0', goals: 171, matches: 64, italy: 'Quarter-final' },
  { year: 2002, host: 'South Korea and Japan', winner: 'BRA', second: 'GER', score: '2–0', goals: 161, matches: 64, italy: 'Round of 16' },
  { year: 2006, host: 'Germany', winner: 'ITA', second: 'FRA', score: '1–1 (5–3 p)', goals: 147, matches: 64, italy: 'Winners' },
  { year: 2010, host: 'South Africa', winner: 'ESP', second: 'NED', score: '1–0 a.e.t.', goals: 145, matches: 64, italy: 'Group stage' },
  { year: 2014, host: 'Brazil', winner: 'GER', second: 'ARG', score: '1–0 a.e.t.', goals: 171, matches: 64, italy: 'Group stage' },
  { year: 2018, host: 'Russia', winner: 'FRA', second: 'CRO', score: '4–2', goals: 169, matches: 64, italy: 'Did not qualify' },
  { year: 2022, host: 'Qatar', winner: 'ARG', second: 'FRA', score: '3–3 (4–2 p)', goals: 172, matches: 64, italy: 'Did not qualify' },
  { year: 2026, host: 'the US, Canada and Mexico', winner: 'ESP', second: 'ARG', score: '1–0 a.e.t.', goals: 308, matches: 104, italy: 'Did not qualify' },
];
export const EURO_FINALS: Final[] = [
  { year: 1960, host: 'France', winner: 'URS', second: 'YUG', score: '2–1 a.e.t.', italy: 'Did not enter' },
  { year: 1964, host: 'Spain', winner: 'ESP', second: 'URS', score: '2–1', italy: 'Did not qualify' },
  { year: 1968, host: 'Italy', winner: 'ITA', second: 'YUG', score: '2–0', italy: 'Winners' },
  { year: 1972, host: 'Belgium', winner: 'FRG', second: 'URS', score: '3–0', italy: 'Did not qualify' },
  { year: 1976, host: 'Yugoslavia', winner: 'TCH', second: 'FRG', score: '2–2 (5–3 p)', italy: 'Did not qualify' },
  { year: 1980, host: 'Italy', winner: 'FRG', second: 'BEL', score: '2–1', italy: 'Fourth place' },
  { year: 1984, host: 'France', winner: 'FRA', second: 'ESP', score: '2–0', italy: 'Did not qualify' },
  { year: 1988, host: 'West Germany', winner: 'NED', second: 'URS', score: '2–0', italy: 'Semi-final' },
  { year: 1992, host: 'Sweden', winner: 'DEN', second: 'GER', score: '2–0', italy: 'Did not qualify' },
  { year: 1996, host: 'England', winner: 'GER', second: 'CZE', score: '2–1 a.e.t.', italy: 'Group stage' },
  { year: 2000, host: 'Belgium and the Netherlands', winner: 'FRA', second: 'ITA', score: '2–1 a.e.t.', italy: 'Runners-up' },
  { year: 2004, host: 'Portugal', winner: 'GRE', second: 'POR', score: '1–0', italy: 'Group stage' },
  { year: 2008, host: 'Austria and Switzerland', winner: 'ESP', second: 'GER', score: '1–0', italy: 'Quarter-final' },
  { year: 2012, host: 'Poland and Ukraine', winner: 'ESP', second: 'ITA', score: '4–0', italy: 'Runners-up' },
  { year: 2016, host: 'France', winner: 'POR', second: 'FRA', score: '1–0 a.e.t.', italy: 'Quarter-final' },
  { year: 2020, host: 'eleven cities', winner: 'ITA', second: 'ENG', score: '1–1 (3–2 p)', italy: 'Winners' },
  { year: 2024, host: 'Germany', winner: 'ESP', second: 'ENG', score: '2–1', italy: 'Round of 16' },
];
export const WC_WINNERS: [number, string][] = WC_FINALS.map(f => [f.year, f.winner]);
export const EURO_WINNERS: [number, string][] = EURO_FINALS.map(f => [f.year, f.winner]);

/** Country names for FIFA codes used in Wikipedia and the history tables. */
export const COUNTRY: Record<string, string> = {
  URU: 'Uruguay', ITA: 'Italy', FRG: 'West Germany', GER: 'Germany', BRA: 'Brazil', ENG: 'England', ARG: 'Argentina', FRA: 'France', ESP: 'Spain', URS: 'Soviet Union',
  TCH: 'Czechoslovakia', NED: 'Netherlands', DEN: 'Denmark', GRE: 'Greece', POR: 'Portugal', BEL: 'Belgium', CRO: 'Croatia', CZE: 'Czechia', NOR: 'Norway', SER: 'Serbia',
  SRB: 'Serbia', TUR: 'Türkiye', WAL: 'Wales', SUI: 'Switzerland', AUT: 'Austria', BIH: 'Bosnia and Herzegovina', GEO: 'Georgia', HUN: 'Hungary', ISR: 'Israel', KVX: 'Kosovo', KOS: 'Kosovo', YUG: 'Yugoslavia', MEX: 'Mexico', USA: 'United States', JPN: 'Japan', KOR: 'South Korea', AUS: 'Australia', SEN: 'Senegal', EGY: 'Egypt', COL: 'Colombia', ECU: 'Ecuador', CAN: 'Canada',
  NIR: 'Northern Ireland', POL: 'Poland', IRL: 'Republic of Ireland', SCO: 'Scotland', SVN: 'Slovenia', SWE: 'Sweden', UKR: 'Ukraine', MKD: 'North Macedonia', ROU: 'Romania',
  SVK: 'Slovakia', ALB: 'Albania', ISL: 'Iceland', FIN: 'Finland', MNE: 'Montenegro', BUL: 'Bulgaria', ARM: 'Armenia', AZE: 'Azerbaijan', BLR: 'Belarus', CYP: 'Cyprus',
  EST: 'Estonia', FRO: 'Faroe Islands', KAZ: 'Kazakhstan', LVA: 'Latvia', LTU: 'Lithuania', LUX: 'Luxembourg', MLT: 'Malta', MDA: 'Moldova', AND: 'Andorra', LIE: 'Liechtenstein',
  SMR: 'San Marino', GIB: 'Gibraltar', MAR: 'Morocco', PAR: 'Paraguay', RUS: 'Russia',
};
