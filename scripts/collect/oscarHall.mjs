// The whole history of the Oscars, from Wikipedia: Best Picture, Director and the acting winners
// of every ceremony since 1929, with the nominees for Best Picture, and every film that has won
// an Oscar with its awards and nominations.
// Past ceremonies do not change: only the missing ones and, in March, the latest are read.
import { readFile } from 'node:fs/promises';
import { ordinal, wikitext } from './lib.mjs';
import { clean, nomineeTables, oscarCat } from './awardsParse.mjs';

const FILE = new URL('../../public/data/oscar-hall.json', import.meta.url);
const V = 1;
const PICTURE = /^(?:best picture|outstanding (?:production|picture|motion picture)|best motion picture)/i;
const PEOPLE = ['director', 'actor', 'actress', 'supActor', 'supActress'];
// The first ceremonies did not follow the calendar: two were held in 1930, none in 1933
const EARLY = { 1: 1929, 2: 1930, 3: 1930, 4: 1931, 5: 1932 };
const tidy = s => (s ?? '').replace(/\s*[–—-]\s*$/, '').trim();

/** The main winners of one ceremony. */
export function ceremony(w, n) {
  const T = nomineeTables(w);
  const pic = T.find(c => PICTURE.test(c.category));
  if (!pic?.nominees.some(x => x.winner)) return null;
  const out = { n, y: EARLY[n] ?? 1928 + n, picture: pic.nominees.filter(x => x.winner).map(x => tidy(x.film)), nominees: pic.nominees.filter(x => !x.winner).map(x => tidy(x.film)) };
  for (const cat of PEOPLE) {
    // Assistant and dance directors had their own prizes in the thirties
    const c = T.find(x => oscarCat(x.category, 'oscars') === cat && !/assistant|dance|comedy/i.test(x.category));
    const won = c?.nominees.filter(x => x.winner && x.people).map(x => [tidy(x.people), tidy(x.film)]) ?? [];
    if (won.length) out[cat] = won;
  }
  return out;
}

/** "''[[Film]]'' || year || awards || nominations" rows: [title, year, awards, nominations, best picture]. */
export function winningFilms(w) {
  const out = [];
  for (const row of w.split(/\n\|-/).slice(1)) {
    const cells = row.split('\n').slice(1).join('\n').replace(/^\s*\|/, '').replace(/\n\|(?![|}])/g, '||').split('||');
    if (cells.length < 4) continue;
    const title = clean(cells[0]);
    const year = +(clean(cells[1]).match(/\d{4}/)?.[0] ?? 0), wins = parseInt(clean(cells[2]), 10), noms = parseInt(clean(cells[3]), 10);
    if (title && year && wins >= 0 && noms > 0) out.push([title, year, wins, noms, /EEDD82/i.test(row.split('\n')[0]) ? 1 : 0]);
  }
  return out;
}

export async function collectOscarHall() {
  let prev = null;
  try { prev = JSON.parse(await readFile(FILE, 'utf8')); } catch { /* first run */ }
  const have = new Map((prev?.v === V ? prev.years : []).map(y => [y.n, y]));
  const d = new Date(), march = d.getUTCMonth() === 2;
  // Before March the latest ceremony is last year's
  const last = d.getUTCFullYear() - 1928 - (d.getUTCMonth() < 2 ? 1 : 0);
  const latest = Math.max(0, ...have.keys());
  const status = {};
  for (let n = 1; n <= last; n++) {
    if (have.has(n) && !(n === latest && march)) continue;
    const w = await wikitext(`${ordinal(n)} Academy Awards`);
    const c = w && ceremony(w, n);
    if (c) have.set(n, c); else status[n] = 'not read';
  }
  let films = prev?.films ?? [], filmsAt = prev?.filmsAt ?? null;
  if (!films.length || Date.now() - Date.parse(filmsAt ?? 0) > 7 * 86400e3) {
    const w = await wikitext('List of Academy Award–winning films').catch(() => null);
    const list = w ? winningFilms(w) : [];
    // A page read badly must not replace a good list
    if (list.length > 1000) { films = list; filmsAt = d.toISOString(); } else status.films = `${list.length} films`;
  }
  return { updated: d.toISOString(), v: V, status, filmsAt, years: [...have.values()].sort((a, b) => a.n - b.n), films };
}
