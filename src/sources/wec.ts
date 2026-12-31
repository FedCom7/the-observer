// Shape of public/data/wec.json (scripts/collect/wec.mjs) and its calendar events.
import { getJSON } from '../core/fetcher';
import { MIN } from '../core/time';
import type { ObsEvent } from '../core/types';

export interface WecSession { name: string; start: string; kind: 'practice' | 'qualifying' | 'hyperpole' | 'race' | 'other'; tbc?: boolean }
export interface WecRace { slug: string; name: string; year: number; url: string; start: string | null; end: string | null; provisional: boolean; sessions: WecSession[] }
export interface WecRow { pos: number; number: string; team: string; vehicle: string; cls: string; drivers: string[]; laps: number | null; gap: string; time?: string; status: string; bestLap: string }
export interface WecResult { session: string; kind: WecSession['kind']; hour: number | null; final: boolean; rows: WecRow[] }
export interface WecCrew { pos: number; names: string[]; team: string; points: number | null; results: string[] }
export interface WecTeam { pos: number; name: string; team?: string; points: number | null; results: string[]; results2?: string[] }
export interface WecData {
  updated: string;
  season: number;
  races: WecRace[];
  results: Record<string, { event: string; sessions: WecResult[] }>;
  standings: { rounds: string[]; hypercarDrivers: WecCrew[]; hypercarManufacturers: WecTeam[]; lmgt3Drivers: WecCrew[]; lmgt3Teams: WecTeam[]; url: string } | null;
}

/** The timing pages write everything in capitals: teams and drivers get their own spelling back. */
const WORDS: Record<string, string> = { bmw: 'BMW', wrt: 'WRT', af: 'AF', thor: 'THOR', wtr: 'WTR', tf: 'TF', dk: 'DK', asp: 'ASP', totalenergies: 'TotalEnergies', apr: 'APR', clx: 'CLX', dkr: 'DKR', idec: 'IDEC', rd: 'RD', tds: 'TDS', ao: 'AO', by: 'by', of: 'of', crowdstrike: 'CrowdStrike' };
export const tidyTeam = (t: string) => t.split(' ').map(w => WORDS[w.toLowerCase()] ?? w).join(' ').replace('Mclaren', 'McLaren');
const DRIVERS: Record<string, string> = { 'Felipe Derani Luis': 'Luis Felipe Derani', 'María López José': 'José María López', 'Felix Felbermayr Horst': 'Horst Felix Felbermayr' };
export const tidyDriver = (n: string) => DRIVERS[n] ?? n.replace(/\p{Lu}{3,}/gu, w => w[0] + w.slice(1).toLowerCase()).replace(/\bAL-/, 'Al-').replace(/\bVan Der\b/, 'van der').replace(/\bDi Resta/, 'di Resta');
/** The surname as it is used: "de Vries", "van der Linde", "Pier Guidi" */
export const surname = (n: string) => n.match(/ ((?:van der |van |von |de |di |da |del |pier )\S+)$/i)?.[1] ?? n.split(' ').slice(-1)[0];
export const crew = (names: string[]) => names.map(n => surname(n.replace(/["“”]/g, ''))).join(' / ');

const CIRCUITS: [RegExp, [number, number], string][] = [
  // Before Le Mans: the Austin race is called "Lone Star Le Mans"
  [/Lone Star|Americas/, [-97.64, 30.13], 'Circuit of the Americas'],
  [/Barcelona/, [2.26, 41.57], 'Circuit de Barcelona-Catalunya'], [/Monza/, [9.28, 45.62], 'Monza'],
  [/Imola/, [11.71, 44.34], 'Imola'], [/Spa/, [5.97, 50.44], 'Spa-Francorchamps'], [/Le Mans/, [0.21, 47.95], 'Circuit de la Sarthe'],
  [/S[ãa]o Paulo/, [-46.7, -23.7], 'Interlagos'],
  [/Fuji/, [138.93, 35.37], 'Fuji Speedway'], [/Bahrain/, [50.51, 26.03], 'Sakhir'], [/Qatar/, [51.45, 25.49], 'Lusail'],
  [/Silverstone/, [-1.02, 52.07], 'Silverstone'],
];

/** Round number of a race within its season (1-based, by date). */
export const roundOf = (d: WecData, r: WecRace) => d.races.filter(x => x.year === r.year).indexOf(r) + 1;

export function wecEvents(d: WecData): ObsEvent[] {
  const out: ObsEvent[] = [];
  for (const race of d.races) {
    const c = CIRCUITS.find(([re]) => re.test(race.name));
    const res = race.year === d.season ? d.results[String(roundOf(d, race))] : undefined;
    race.sessions.forEach((s, i) => {
      const hyper = /hypercar/i.test(s.name) || !/LMGT3|LMP2/i.test(s.name);
      const done = res?.sessions.find(x => x.session.toLowerCase() === s.name.split(' · ')[0].toLowerCase() && x.final);
      const p1 = done?.rows[0];
      out.push({
        id: `wec:${race.slug}:${i}`,
        passion: 'wec',
        title: `${race.name} · ${s.name}`,
        sub: p1 ? `P1 #${p1.number} ${p1.team}` : `WEC ${race.year} · Round ${roundOf(d, race)}`,
        start: Date.parse(s.start),
        state: done ? 'post' : 'pre',
        weight: s.kind === 'race' ? 3 : (s.kind === 'qualifying' || s.kind === 'hyperpole') && hyper ? 2 : 1,
        tbc: s.tbc,
        place: c?.[2],
        loc: c?.[1],
        link: race.url,
      });
    });
  }
  return out;
}

export const loadWec = async () => {
  const d = await getJSON<WecData>(`${import.meta.env.BASE_URL}data/wec.json`, 2 * MIN);
  return { ...d, results: Object.fromEntries(Object.entries(d.results).map(([k, r]) => [k, { ...r, sessions: r.sessions.map(s => ({ ...s, rows: s.rows.map(x => ({ ...x, team: tidyTeam(x.team), drivers: x.drivers.map(tidyDriver) })) })) }])) };
};
