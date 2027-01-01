// The House elected in November 2026, seat by seat (Wikipedia): who won, with the runoffs held after
// election night, and which seats changed party. The live count does not say who held an open seat.
import { readFile } from 'node:fs/promises';
import { wikitext } from './lib.mjs';

export const HOUSE_YEAR = 2026;
const SEATS = 435, TERRITORIES = new Set(['AS', 'DC', 'GU', 'MP', 'PR', 'VI']);
const PARTY = { Democratic: 'D', DFL: 'D', 'Democratic-NPL': 'D', Republican: 'R', Independent: 'I' };
const plain = s => s.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^{}]*\}\}/g, '').replace(/'{2,}|<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** One candidate's line: "Jerry Carl (Republican) 58.9%". */
function candidate(l) {
  const m = plain(l.replace(/^\*+/, '')).match(/^(.*?)\s*\(([^()]+)\)\s*([\d.]+)?%?/);
  return m && m[1] ? { name: m[1], party: PARTY[m[2].split(/[/,]/)[0].trim()] ?? 'O', pct: m[3] ? Number(m[3]) : null, ...(/\{\{aye\}\}/i.test(l) ? { winner: true } : {}) } : null;
}

export function houseSeats(w) {
  const body = w.slice(w.indexOf('\n==Alabama==')).replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '');
  const seats = {};
  for (const part of body.split(/\n!\s*(?:[^|\n{]*\|)?\s*(?=\{\{ushr\|)/).slice(1)) {
    const [, st, d] = part.match(/^\{\{ushr\|(\w\w)\|(\w+)/) ?? [];
    if (!st || TERRITORIES.has(st)) continue;
    const row = part.split(/\n\|-|\n\|\}/)[0];
    const runoff = /Runoff:/.test(row);
    const cands = row.split('\n').filter(l => /^\*/.test(l) && /\{\{Party stripe/i.test(l)).map(candidate).filter(Boolean).sort((a, b) => Number(Boolean(b.winner)) - Number(Boolean(a.winner)) || (b.pct ?? 0) - (a.pct ?? 0)).slice(0, 2);
    const gain = row.match(/'''\s*(?:\[\[[^\]|]*\|)?(Democratic|Republican|DFL|Independent)(?:\]\])? gain/i)?.[1];
    // A district drawn from two has a row for each sitting member: the result is the same
    const key = `${st}-${d === 'AL' ? 0 : Number(d)}`, old = seats[key];
    seats[key] = { gain: gain ? PARTY[gain] : old?.gain ?? null, ...(runoff ? { runoff: true } : {}), cands: cands.length ? cands : old?.cands ?? [] };
  }
  return seats;
}

export async function collectElectionsHouse() {
  const prev = await readFile(new URL('../../public/data/elections-house.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => null);
  const open = Object.values(prev?.seats ?? {}).filter(s => !s.cands.some(c => c.winner)).length;
  // Twice a day while a seat is open, then once a week
  if (prev?.year === HOUSE_YEAR && Date.now() - Date.parse(prev.updated) < (open ? 0.5 : 6.5) * 86400e3) return prev;
  const w = await wikitext(`${HOUSE_YEAR} United States House of Representatives elections`);
  const seats = houseSeats(w ?? '');
  if (Object.keys(seats).length !== SEATS) throw new Error(`House tables changed: ${Object.keys(seats).length} seats`);
  return { updated: new Date().toISOString(), year: HOUSE_YEAR, seats };
}
