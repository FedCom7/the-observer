// Dated events for passions without a live API. Every entry is derived
// automatically: from Wikipedia edition pages (the title is computed from the
// year, so next season's page is picked up as soon as someone writes it) or
// from fixed calendar rules. Nothing here is typed in by hand.
import { readFile } from 'node:fs/promises';
import { infobox, iso, ordinal, parseDate, roman, wikitext, zoned } from './lib.mjs';
import { tennisSlams } from './sports.mjs';

const now = new Date();
const Y = now.getUTCFullYear();

/**
 * Each source: the passion, how to name the page for a given year, which
 * years to look at, and the usual local start time (Wikipedia gives dates only,
 * so the time is marked approximate).
 */
const WIKI = [
  // Awards season has its own collector (awards.mjs)
  // America's Cup
  { passion: 'ac', years: [Y, Y + 1], page: y => `${y} America's Cup`, label: () => "America's Cup Match", time: ['14:00', 'Europe/Rome'], weight: 3, place: 'Gulf of Naples', loc: [14.25, 40.83] },
  // Season finales
  { passion: 'nfl', years: [Y, Y + 1], page: y => `Super Bowl ${roman(y - 1966)}`, label: y => `Super Bowl ${roman(y - 1966)}`, time: ['18:30', 'America/New_York'], weight: 3 },
];

/** Date of an edition from a "List of ... ceremonies" table row ("| 84th || January 10, 2027"). */
async function fromList(list, year) {
  const w = await wikitext(list.page);
  if (!w) return null;
  const ed = list.edition(year);
  const line = w.split('\n').find(l => new RegExp(`^\\|\\s*(?:\\[\\[[^|\\]]*\\|)?${ed}\\b`).test(l));
  return line ? parseDate(line.replace(/<ref[\s\S]*$/, ''), year) : null;
}

async function fromWikipedia(src, year) {
  let title = src.page(year);
  const w = await wikitext(title, 0);
  let d = w ? parseDate(infobox(w, ['dates?', 'date_of_event', 'start_date', 'event_date']), year) : null;
  // The edition page may not exist yet, or may lack the date: fall back to the list of ceremonies.
  if (!d && src.list) { d = await fromList(src.list, year); if (d) title = src.list.page; }
  if (!d || d.y !== year && d.y !== year - 1) return null;
  const [hm, tz] = src.time;
  const [hh, mm] = hm.split(':').map(Number);
  const start = zoned(d.y, d.m, d.d, hh, mm, tz);
  return {
    id: `wiki:${title}`,
    passion: src.passion,
    title: src.label(year),
    start: iso(start),
    weight: src.weight,
    approxTime: true,
    place: src.place,
    loc: src.loc,
    link: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    source: 'Wikipedia',
  };
}

/** n-th weekday of a month (weekday 0 = Sunday). */
const nthWeekday = (y, m, weekday, n) => {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
};

/** US federal elections: the Tuesday after the first Monday of November in even years. */
function electionRules() {
  const out = [];
  for (const y of [Y, Y + 1, Y + 2].filter(y => y % 2 === 0)) {
    const firstMonday = nthWeekday(y, 11, 1, 1);
    const day = firstMonday + 1;
    const kind = y % 4 === 0 ? 'Presidential election' : 'Midterms';
    out.push({ id: `rule:election:${y}`, passion: 'elez', title: `Election Day · ${kind}`, start: iso(zoned(y, 11, day, 6, 0, 'America/New_York')), weight: 3, place: 'United States', loc: [-77.04, 38.9], source: 'Fixed date: Tuesday after the first Monday of November' });
    out.push({ id: `rule:election:${y}:close`, passion: 'elez', title: 'First polls close (Indiana, Kentucky)', start: iso(zoned(y, 11, day, 18, 0, 'America/New_York')), weight: 3, place: 'Indiana', loc: [-86.16, 39.77], source: 'Fixed: polls close at 18:00 Eastern in most of Indiana and Kentucky' });
  }
  return out;
}

export async function collectCalendar() {
  const wikiJob = async () => {
    const out = [];
    for (const src of WIKI) for (const y of src.years) {
      const e = await fromWikipedia(src, y).catch(() => null);
      if (e) out.push(e);
    }
    return out;
  };
  // Cycling has its own collector (cycling.mjs)
  const jobs = { wikipedia: wikiJob, tennis: tennisSlams, electionRules: async () => electionRules() };
  const settled = await Promise.allSettled(Object.values(jobs).map(f => f()));
  const status = Object.fromEntries(Object.keys(jobs).map((k, i) => [k, settled[i].status === 'fulfilled' ? `${settled[i].value.length} events` : String(settled[i].reason).slice(0, 80)]));
  // A source that does not answer keeps the dates it gave last time
  let prev = [];
  if (settled.some(r => r.status === 'rejected')) try { prev = JSON.parse(await readFile(new URL('../../public/data/calendar.json', import.meta.url), 'utf8')).events ?? []; } catch { /* first run */ }
  const PREFIX = ['wiki:', 'wta:', 'rule:'];
  const seen = new Set();
  const events = settled.flatMap((r, i) => (r.status === 'fulfilled' ? r.value : prev.filter(e => e.id.startsWith(PREFIX[i]))))
    .filter(e => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .filter(e => Date.parse(e.start) > Date.now() - 30 * 86400e3)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  return { updated: new Date().toISOString(), status, events };
}
