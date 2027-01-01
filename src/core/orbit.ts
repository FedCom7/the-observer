// Who is in orbit, how they got there and when they come home; what is about to go up or come down.
import { DAY } from './time';
import type { OrbitMission, SpaceData } from '../sources/spaceData';

export interface Astronaut {
  name: string; initials: string; flag: string; agency: string; nationality: string; image: string | null;
  role?: string; mission?: OrbitMission; iss: boolean;
  /** days on this flight, in a career, and hours outside */
  days: number | null; career: number | null; evaHours: number | null;
  age: number | null; rookie: boolean;
}
/** A crewed flight about to leave or to come home. */
export interface Move { kind: 'up' | 'down'; name: string; at: number; /** the source gives the day only */ allDay: boolean; /** what happens on the date */ what: string; crew: string[]; /** in text, when the date is no better than a month */ rough?: string; place?: string }

const ISO: Record<string, string> = {
  American: 'US', Russian: 'RU', Chinese: 'CN', Canadian: 'CA', Japanese: 'JP', Italian: 'IT', French: 'FR', German: 'DE', British: 'GB', Spanish: 'ES', Danish: 'DK', Swedish: 'SE', Norwegian: 'NO',
  Polish: 'PL', Hungarian: 'HU', Indian: 'IN', Pakistani: 'PK', Emirati: 'AE', 'Saudi Arabian': 'SA', Saudi: 'SA', Turkish: 'TR', Belarusian: 'BY', Kazakh: 'KZ', Kazakhstani: 'KZ', Dutch: 'NL', Belgian: 'BE',
  Swiss: 'CH', Austrian: 'AT', Czech: 'CZ', Portuguese: 'PT', Australian: 'AU', Israeli: 'IL', Ukrainian: 'UA', Brazilian: 'BR', Korean: 'KR', 'South Korean': 'KR', Irish: 'IE', Finnish: 'FI', Mexican: 'MX',
};
const BY_AGENCY: Record<string, string> = { NASA: 'US', RFSA: 'RU', CNSA: 'CN', CMSA: 'CN', CSA: 'CA', JAXA: 'JP', ISRO: 'IN', SUPARCO: 'PK', ESA: 'EU' };
/** The flag as an emoji, from the nationality or, without one, the agency. */
export function flagOf(nationality?: string | null, agency?: string | null): string {
  const c = ISO[(nationality ?? '').split(/[,/]/)[0].trim()] ?? BY_AGENCY[agency ?? ''];
  return c ? String.fromCodePoint(...[...c].map(x => 0x1f1e6 + x.charCodeAt(0) - 65)) : '';
}
export const initialsOf = (n: string) => { const w = n.split(/\s+/).filter(Boolean); return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); };

const spanDays = (d?: string | null) => { const m = d?.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/); return m ? +(m[1] ?? 0) + +(m[2] ?? 0) / 24 + +(m[3] ?? 0) / 1440 : null; };
const CHINA = /tiangong|tianhe|shenzhou|CNSA|CMSA/i;

export function astronauts(s: SpaceData, now: number): Astronaut[] {
  return (s.people ?? []).map(p => {
    // Someone may have flown up on one ship and be listed for another: the latest launch counts
    const mission = [...(s.missions ?? [])].sort((a, b) => Date.parse(b.launched) - Date.parse(a.launched)).find(m => m.crew.some(c => c.name === p.name));
    const e = s.iss?.expedition?.crew.find(c => c.name === p.name), up = Date.parse(mission?.launched ?? p.lastFlight ?? '');
    const days = Number.isFinite(up) ? Math.floor((now - up) / DAY) : null;
    // Career totals were read with the page: everyone here is still up, so the days since count too
    const read = e ? spanDays(e.inSpace) : spanDays(p.timeInSpace), since = Math.max(0, now - Date.parse((e ? s.iss?.at : s.updated) ?? '') || 0) / DAY;
    const eva = spanDays(e?.evaTime);
    return {
      name: p.name, initials: initialsOf(p.name), flag: flagOf(p.nationality, p.agency), agency: p.agency, nationality: p.nationality, image: p.image ?? e?.image ?? null,
      role: e?.role ?? mission?.crew.find(c => c.name === p.name)?.role, mission, iss: mission ? !CHINA.test(mission.destination) : !CHINA.test(p.agency),
      days, career: read == null ? null : Math.round(Math.max(days ?? 0, read + since)), evaHours: eva ? Math.round(eva * 24) : null,
      age: e?.age ?? null, rookie: Boolean(e?.firstFlight && e.firstFlight === e.lastFlight),
    };
  }).sort((a, b) => (b.days ?? 0) - (a.days ?? 0));
}

const key = (s: string) => s.toLowerCase().replace(/^(spacex|nasa'?s?)\s+/, '').replace(/[^a-z0-9]/g, '');
const same = (a?: string | null, b?: string | null) => { const x = key(a ?? ''), y = key(b ?? ''); return x.length > 3 && y.length > 3 && (x === y || x.startsWith(y) && !/\d/.test(x[y.length]) || y.startsWith(x) && !/\d/.test(y[x.length])); };
/** "Equipaggio: Petelin, Borisov, Burnham" · "Exp. 75: Dubrov, Kikina, Menon" */
const named = (d?: string | null) => { const m = d?.match(/^[^:\n]{2,24}:\s*([^\n.]+)/); const l = m?.[1].split(',').map(x => x.trim()) ?? []; return l.length && l.every(x => /^\p{Lu}[\p{L}' -]{1,24}$/u.test(x)) ? l : []; };

/** Crewed flights to and from orbit, in order of date. China's station is not followed. */
export function crewMoves(s: SpaceData, now: number): Move[] {
  const items = (s.agenda?.items ?? []).filter(i => i.crewed && i.vehicle && !CHINA.test(`${i.vehicle} ${i.station}`)), out: Move[] = [];
  const inOrbit = (s.missions ?? []).filter(m => !CHINA.test(`${m.name} ${m.destination}`));
  const missionOf = (v: string) => inOrbit.find(m => same(m.name, v) || same(m.spacecraft, v));
  const alive = (t: number) => t > now - DAY / 2;

  for (const l of s.crewed ?? []) {
    const t = Date.parse(l.net), name = l.mission || l.name;
    if (l.past || CHINA.test(`${l.mission} ${l.description}`) || missionOf(name)) continue;
    const dock = items.find(i => i.kind === 'dock' && same(i.vehicle, name) && alive(Date.parse(i.date)));
    const crew = l.crew?.length ? l.crew.map(c => c.name) : named(dock?.description);
    if (!l.tbc && alive(t)) out.push({ kind: 'up', name, at: t, allDay: false, what: 'Launch', crew, place: l.location || l.pad });
    else if (dock) out.push({ kind: 'up', name, at: Date.parse(dock.date), allDay: dock.allDay, what: 'Docking', crew, place: dock.location });
    else if (alive(t)) out.push({ kind: 'up', name, at: t, allDay: true, what: 'Launch', crew, rough: /^(day|hour|minute|second)/i.test(l.precision ?? '') ? undefined : new Date(t).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) });
  }
  for (const i of items) {
    const t = Date.parse(i.date), m = missionOf(i.vehicle!);
    if (!alive(t)) continue;
    if (i.kind === 'dock') { if (!m && !out.some(x => x.kind === 'up' && same(x.name, i.vehicle))) out.push({ kind: 'up', name: i.vehicle!, at: t, allDay: i.allDay, what: 'Docking', crew: named(i.description), place: i.location }); continue; }
    // A ship that leaves one port for another is not going home; a flight still to go up comes home later
    const moved = i.kind === 'undock' && items.some(x => x.kind === 'dock' && same(x.vehicle, i.vehicle) && Date.parse(x.date) >= t && Date.parse(x.date) - t < 1.5 * DAY);
    if (moved || !m || out.some(x => x.kind === 'down' && same(x.name, m.name))) continue;
    out.push({ kind: 'down', name: m.name, at: t, allDay: i.allDay, what: i.kind === 'landing' ? 'Landing' : 'Undocking', crew: m.crew.map(c => c.name), place: m.landing });
  }
  return out.sort((a, b) => a.at - b.at);
}
/** Close enough to change the card: a date, not a month, within two weeks. */
export const isNear = (m: Move, now: number) => !m.rough && m.at - now < 14 * DAY;
/** Went up in the last three days. */
export const isFresh = (a: Astronaut) => a.days != null && a.days < 3;
