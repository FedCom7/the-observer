// The Observer's Oscar forecast. For each Oscar category it looks at every contender's record
// at the precursors announced so far (won, nominated, left out) and multiplies the likelihood
// ratios learned from twenty seasons (scripts/collect/awardsHistory.mjs): how much more often
// eventual Oscar winners had that record than the other nominees. The ratios are damped
// because precursors share voters and taste, so they are not independent evidence; those
// whose voters are also Academy voters are damped less. Once the Oscar nominations are out
// only the nominees run (until then a contender's chance to win is multiplied by the chance to be
// nominated, learned from the same seasons), and a film also nominated for Best Picture gets a bonus.
import { PERSON_CATS, filmKey, key, type Award, type AwardsData } from '../sources/awards';

export interface Lr { win: number; nom: number; named: number; none: number; hit: number; n: number }
export interface History {
  updated: string; years: [number, number];
  weights?: { shared: string[]; sharedDamp: number; otherDamp: number; bestPicture: number; early?: number };
  hits?: { year: number; by: Record<string, Record<string, 0 | 1>> }[];
  precursors: { id: string; short: string; seasons: number }[];
  lr: Record<string, Record<string, Lr>>;
  /** who gets nominated: the odds of anybody a precursor names, and how each standing moves them */
  nominations?: Record<string, { odds: number; by: Record<string, Record<Status, number>> }>;
  accuracy: Record<string, { n: number; hits: number; recent: number; recentHits: number } | null>;
  upsets: { year: number; cat: string; winnerP: number; favorite: string | null; favoriteP: number; winner: string }[];
  backtest: { year: number; cat: string; signal: boolean; hit: boolean; winnerP: number; favorite: string | null; favoriteP: number; winner: string }[];
}
/** 'named': nominated, winners not announced yet; 'nom': nominated and lost. */
export type Status = 'win' | 'nom' | 'named' | 'none';
export interface Factor { award: string; short: string; status: Status; lr: number; /** the same for being nominated at all, until the nominations are out */ nom?: number; t: number }
export interface ForecastRow { key: string; name: string; film: string | null; p: number; score: number; factors: Factor[]; inPicture: boolean; /** chance of being nominated, before the nominations */ pNom?: number }

const WEIGHTS_DEFAULT: NonNullable<History['weights']> = { shared: ['sag', 'pga', 'dga', 'wga', 'bafta'], sharedDamp: 0.5, otherDamp: 0.28, bestPicture: 0.8 };

/** When an award's nominations and winners became (or become) known. */
export function awardTimes(a: Award) {
  const d = (k: string) => a.dates.find(x => x.kind === k);
  const fest = d('festival');
  const nom = d('nominations') ?? d('ceremony') ?? fest;
  const win = d('ceremony') ?? (fest ? { ...fest, date: fest.end ?? fest.date } : undefined);
  return { nom: nom ? Date.parse(nom.date) : null, win: win ? Date.parse(win.date) : null };
}

const firstPerson = (s: string | null | undefined) => (s ?? '').split(/,| and | & /)[0].trim();
const DUO = /\s+(?:and|or|&)\s+/;
const duoCache = new WeakMap<AwardsData, Map<string, { key: string; name: string }>>();
/** Directors who work in pairs: each of the two names leads to the same contender. */
function duos(d: AwardsData) {
  let m = duoCache.get(d);
  if (m) return m;
  const names = [
    ...d.awards.flatMap(a => (a.edition?.categories ?? []).filter(c => c.oscar === 'director').flatMap(c => c.nominees.map(n => n.people))),
    ...[...(d.odds?.categories.director?.experts ?? []), ...(d.odds?.categories.director?.users ?? [])].map(r => r.name),
    ...[d.markets?.polymarket?.director, d.markets?.kalshi?.director].flatMap(s => [...(s?.winner ?? []), ...(s?.nom ?? [])].map(r => r.name)),
  ];
  m = new Map();
  for (const s of names) {
    const parts = (s ?? '').split(DUO).map(x => x.trim()).filter(Boolean);
    if (parts.length !== 2 || m.has(key(parts[0])) || m.has(key(parts[1]))) continue;
    const duo = { key: parts.map(key).sort().join(' + '), name: parts.join(' and ') };
    parts.forEach(p => m!.set(key(p), duo));
  }
  duoCache.set(d, m);
  return m;
}

/** One key per contender across sources: a person's name, or the film's canonical title (songs: the song's title). */
export function contenderKey(d: AwardsData, cat: string, name: string | null | undefined) {
  if (cat === 'director') { const k = key((name ?? '').split(DUO)[0].split(',')[0]); return duos(d).get(k)?.key ?? k; }
  if (PERSON_CATS.has(cat)) return key(firstPerson(name));
  if (cat === 'song') return key((name ?? '').split(/\s+[-–]\s+/)[0]);
  return filmKey(d, name);
}

/** Everyone in the running in a category: Gold Derby, the markets, the precursors' nominees. */
export function contenders(d: AwardsData, cat: string) {
  const out = new Map<string, { name: string; film: string | null }>();
  const add = (name: string | null | undefined, film: string | null = null) => {
    const k = contenderKey(d, cat, name);
    if (!k || out.has(k)) return;
    const duo = cat === 'director' ? duos(d).get(key((name ?? '').split(DUO)[0].split(',')[0])) : undefined;
    out.set(k, { name: duo?.name ?? (PERSON_CATS.has(cat) ? firstPerson(name) : name!), film });
  };
  for (const r of [...(d.odds?.categories[cat]?.experts ?? []).slice(0, 12), ...(d.odds?.categories[cat]?.users ?? []).slice(0, 8)]) add(r.name, r.film);
  for (const src of [d.markets?.polymarket?.[cat], d.markets?.kalshi?.[cat]]) for (const r of [...(src?.winner ?? []).slice(0, 10), ...(src?.nom ?? []).slice(0, 10)]) add(r.name);
  for (const z of [d.analysts?.zauzmer?.winner, d.analysts?.zauzmer?.nom]) for (const r of (z?.cats[cat] ?? []).slice(0, 8)) add(r.name, r.film);
  for (const a of d.awards) for (const c of a.edition?.categories ?? []) if (c.oscar === cat) for (const n of c.nominees) add(PERSON_CATS.has(cat) ? n.people : cat === 'song' ? n.song ?? n.film : n.film, PERSON_CATS.has(cat) ? n.film : null);
  return out;
}

/** The Oscar nominees of a category, once announced (as known at time t): contender key -> film. */
function oscarNominees(d: AwardsData, cat: string, t: number) {
  const noms = (d.awards.find(a => a.id === 'oscars')?.edition?.categories ?? []).filter(c => c.oscar === cat).flatMap(c => c.nominees);
  const announced = d.oscarSteps.find(s => s.kind === 'nominations');
  if (!noms.length || (announced && t < Date.parse(announced.date))) return null;
  return new Map(noms.map(n => [contenderKey(d, cat, PERSON_CATS.has(cat) ? n.people : cat === 'song' ? n.song ?? n.film : n.film), n.film]));
}

/** A contender's record at one award, as known at time t (null when the award has not spoken yet). */
export function recordAt(d: AwardsData, a: Award, cat: string, k: string, t: number): Status | null { return statusAt(d, a, cat, k, t); }
function statusAt(d: AwardsData, a: Award, cat: string, k: string, t: number): Status | null {
  const cats = (a.edition?.categories ?? []).filter(c => c.oscar === cat);
  if (!cats.length) return null;
  const { nom, win } = awardTimes(a);
  if (nom != null && t < nom) return null;
  const all = cats.flatMap(c => c.nominees);
  const isK = (n: { people: string | null; film: string | null; song: string | null }) => contenderKey(d, cat, PERSON_CATS.has(cat) ? n.people : cat === 'song' ? n.song ?? n.film : n.film) === k;
  const winnersKnown = a.state === 'winners' && (win == null || t >= win);
  if (winnersKnown && all.some(n => n.winner && isK(n))) return 'win';
  if (all.some(isK)) return winnersKnown ? 'nom' : 'named';
  return 'none';
}

/** Probabilities for a category at time t (now by default), with each contender's factors. */
export function forecastCategory(d: AwardsData, h: History, cat: string, t = Date.now()): ForecastRow[] {
  const weights = h.weights ?? WEIGHTS_DEFAULT;
  const nominated = oscarNominees(d, cat, t);
  const best = cat === 'picture' ? null : oscarNominees(d, 'picture', t);
  // Until the nominations: chance to be nominated times chance to win once there
  const field = nominated ? undefined : h.nominations?.[cat], early = field ? weights.early ?? 1 : 1;
  const people = [...contenders(d, cat).entries()].filter(([k]) => !nominated || nominated.has(k));
  const rows: ForecastRow[] = people.map(([k, v]) => {
    const inPicture = Boolean(best?.has(filmKey(d, nominated?.get(k) ?? (PERSON_CATS.has(cat) || cat === 'song' ? v.film : v.name))));
    const factors: Factor[] = [];
    for (const a of d.awards) {
      const L = h.lr[a.id]?.[cat];
      if (!L) continue;
      const st = statusAt(d, a, cat, k, t);
      if (!st) continue;
      // A study written before 'named' existed falls back to no evidence either way
      factors.push({ award: a.id, short: a.short, status: st, lr: L[st] ?? 1, ...(field ? { nom: field.by[a.id]?.[st] ?? 1 } : {}), t: (st === 'win' ? awardTimes(a).win : awardTimes(a).nom) ?? 0 });
    }
    const won = factors.reduce((s, f) => s + early * (weights.shared.includes(f.award) ? weights.sharedDamp : weights.otherDamp) * Math.log(f.lr), inPicture ? weights.bestPicture : 0);
    const pNom = field && factors.length ? 1 / (1 + Math.exp(-factors.reduce((s, f) => s + Math.log(f.nom ?? 1), Math.log(field.odds)))) : undefined;
    return { key: k, name: v.name, film: v.film, p: 0, score: won + (pNom != null ? Math.log(pNom) : 0), factors, inPicture, pNom };
  });
  if (!rows.length) return rows;
  const m = Math.max(...rows.map(r => r.score));
  const e = rows.map(r => Math.exp(r.score - m));
  const tot = e.reduce((a, b) => a + b, 0);
  rows.forEach((r, i) => { r.p = e[i] / tot; });
  return rows.sort((a, b) => b.p - a.p);
}

/** How many precursors have spoken in a category (the forecast means little before a few have). */
export const evidence = (rows: ForecastRow[]) => new Set(rows.flatMap(r => r.factors.map(f => f.award))).size;

/** The forecast replayed after every announcement of the season, for the race chart. */
export function raceSeries(d: AwardsData, h: History, cat: string, top = 6) {
  const now = Date.now();
  const events: { t: number; award: string; short: string; kind: 'nominations' | 'winners' }[] = [];
  for (const a of d.awards) {
    if (!h.lr[a.id]?.[cat] || !(a.edition?.categories ?? []).some(c => c.oscar === cat)) continue;
    const { nom, win } = awardTimes(a);
    if (nom != null && nom <= now) events.push({ t: nom, award: a.id, short: a.short, kind: 'nominations' });
    if (win != null && win <= now && a.state === 'winners' && win !== nom) events.push({ t: win, award: a.id, short: a.short, kind: 'winners' });
  }
  events.sort((a, b) => a.t - b.t);
  const steps = events.map(e => ({ ...e, rows: forecastCategory(d, h, cat, e.t + 60e3) }));
  const final = steps.length ? steps[steps.length - 1].rows : forecastCategory(d, h, cat);
  const keys = final.slice(0, top).map(r => r.key);
  const series = keys.map(k => ({ key: k, name: final.find(r => r.key === k)!.name, values: steps.map(s => s.rows.find(r => r.key === k)?.p ?? 0) }));
  return { events: steps.map(({ rows, ...e }) => { void rows; return e; }), series };
}
