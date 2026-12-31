// Every crewed launch since 1961 and SpaceX's launches year by year (Launch Library). The past does
// not change: once a week one request adds the flights since the last one known
// (the first reading, 12 pages, was done once by hand: Launch Library allows 15 requests an hour).
import { readFile } from 'node:fs/promises';
import { get } from './lib.mjs';

const LL = 'https://ll.thespacedevs.com/2.3.0';
const SPACEX_ID = 121;
const DAY = 86400e3;
const read = async f => { try { return JSON.parse(await readFile(new URL(`../../public/data/${f}.json`, import.meta.url), 'utf8')); } catch { return null; } };

/**
 * Launches that carried people towards space. Launch Library also files as "crewed" the glides and
 * low test flights of SpaceShipTwo, the lunar modules leaving the Moon, and two accidents on the
 * pad (Apollo 1, Soyuz T-10-1) in which nothing took off.
 */
const flew = l => !/^Apollo LM|Apollo 1 \(|T-10-1|VSS \w+ (GF|CC|CF|PF)\d|VF-02/.test(l.name);
// Three flights of 2004 that Launch Library does not have
const MISSING = [['2004-06-21T14:50:00Z', 'Flight 15P'], ['2004-09-29T15:10:00Z', 'Flight 16P'], ['2004-10-04T14:49:00Z', 'Flight 17P']]
  .map(([date, mission]) => ({ id: `ss1-${mission.slice(7)}`, date, rocket: 'SpaceShipOne', mission, status: 'Success' }));

const flight = l => ({
  id: l.id, date: l.net, rocket: l.name.split('|')[0].trim(), mission: l.name.split('|').pop().trim(),
  status: l.status?.abbrev ?? '',
});

export { flew, flight, MISSING };
export async function collectSpaceHistory() {
  const prev = await read('space-history'), sx = (await read('space'))?.spacex;
  const out = { updated: prev?.updated ?? null, crewed: prev?.crewed ?? [], spacex: { ...prev?.spacex } };
  const stale = !prev || Date.now() - Date.parse(prev.updated) > 7 * DAY;
  if (stale) {
    try {
      const since = out.crewed.length ? new Date(Date.parse(out.crewed.at(-1).date) - 30 * DAY).toISOString() : '1961-01-01T00:00:00Z';
      const known = new Map(out.crewed.map(l => [l.id, l]));
      const { results } = await get(`${LL}/launches/previous/?is_crewed=true&mode=list&limit=100&ordering=net&net__gte=${since}`, { json: true });
      for (const l of [...results.filter(flew).map(flight), ...MISSING]) known.set(l.id, l);
      out.crewed = [...known.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
      // Last year's SpaceX launches once more in January, when it is over
      const now = new Date(), y = now.getUTCFullYear() - 1;
      if (now.getUTCMonth() === 0 || out.spacex[y] == null) out.spacex[y] = (await get(`${LL}/launches/previous/?lsp__id=${SPACEX_ID}&mode=list&limit=1&net__gte=${y}-01-01T00:00:00Z&net__lt=${y + 1}-01-01T00:00:00Z`, { json: true })).count;
      out.updated = now.toISOString();
    } catch (err) {
      if (!prev) throw err;
      console.error(`[space-history] ${err.message}`);
    }
  }
  // This year's count is already read every six hours for the SpaceX screen
  if (sx?.year) out.spacex[sx.year] = Math.max(sx.yearCount, out.spacex[sx.year] ?? 0);
  return out;
}
