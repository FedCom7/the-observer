export type CatId = 'mil' | 'usa' | 'mot' | 'pol' | 'spa' | 'out' | 'cul' | 'tech' | 'int';

export type PassionId =
  | 'milan' | 'nfl' | 'pats' | 'cfb' | 'texas' | 'dodgers' | 'mlb' | 'nba'
  | 'f1' | 'wec' | 'dakar' | 'elez' | 'space'
  | 'cicl' | 'sci' | 'tennis' | 'ac' | 'royal' | 'awards' | 'apple' | 'fashion'
  | 'wc' | 'oly' | 'more';

export type EventState = 'pre' | 'in' | 'post';

export interface Side {
  abbr: string;
  name: string;
  score?: string;
  winner?: boolean;
  /** true when this side is the team I follow */
  mine?: boolean;
  /** ESPN team id */
  id?: string;
  /** crest on a light background / on a dark one */
  logo?: string;
  logoDark?: string;
  /** the team's colours, as #rrggbb */
  color?: string;
  alt?: string;
  record?: string;
  /** ranking, when the source has one (college football) */
  rank?: number;
}

/** What is happening in a live game: only the fields of its sport are filled. */
export interface LivePlay {
  /** side with the ball, or at bat */
  poss?: 'home' | 'away';
  /** football: ball and line to gain, 0–100 from the visitors' goal line (left) to the home side's (right) */
  ball?: number;
  toGain?: number;
  /** "1st & 10 at BYU 24" and "1st & 10" */
  situation?: string;
  short?: string;
  red?: boolean;
  timeouts?: { home: number; away: number };
  lastPlay?: string;
  /** baseball */
  bases?: [boolean, boolean, boolean];
  balls?: number;
  strikes?: number;
  outs?: number;
  batter?: string;
  pitcher?: string;
  /** soccer: goals and red cards */
  scorers?: { home: string[]; away: string[] };
}

export interface ObsEvent {
  id: string;
  passion: PassionId;
  title: string;
  sub?: string;
  /** epoch ms */
  start: number;
  state: EventState;
  /** short live status, e.g. "Q2 5:59" or "67'" */
  clock?: string;
  home?: Side;
  away?: Side;
  play?: LivePlay;
  place?: string;
  loc?: [number, number];
  tv?: string;
  link?: string;
  /** 1 normal, 2 notable, 3 headline */
  weight?: 1 | 2 | 3;
  /** date still to be confirmed by the source */
  tbc?: boolean;
  /** the source gives the day but not the start time; the time shown is the usual one */
  approx?: boolean;
  /** F1 session whose state comes from the live ESPN feed */
  f1Live?: boolean;
  /** played on neutral ground (bowls, finals) */
  neutral?: boolean;
  /** ESPN coordinates for live refresh */
  espn?: { sport: string; league: string; id: string };
}

export interface StandingRow {
  rank: number | string;
  name: string;
  values: (string | number)[];
  mine?: boolean;
  move?: number;
  /** what the card of this row shows (components/peeks) */
  peek?: RowPeek;
}

export type RowPeek =
  | { kind: 'team'; sport: string; league: string; id: string; name: string; place: string; logo?: string; logoDark?: string; facts: [string, string][] }
  | { kind: 'series'; league: string; round: string; bestOf: number; teams: { id: string; abbr: string; wins: number; seed: number | null }[]; done: boolean; winner: string | null; next: number | null }
  | { kind: 'driver'; name: string };

export interface Standing {
  passion: PassionId;
  title: string;
  meta?: string;
  cols: string[];
  rows: StandingRow[];
  updated?: number;
}

export interface NewsItem {
  id: string;
  passion: PassionId;
  title: string;
  source: string;
  time: number;
  url?: string;
}

export interface SourceStatus {
  ok: boolean;
  updated?: number;
  error?: string;
}
