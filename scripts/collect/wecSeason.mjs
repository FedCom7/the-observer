// FIA WEC beyond this weekend, from the public results pages of fiawec.com: every
// session of the season (the classification of every class: laps, times, gaps, average speed,
// best lap), kept one file per session in wec-sessions/<year>/<id>.json, every car with its
// crew, the manufacturers' pace round by round; Le Mans winners from Wikipedia.
// (The Al Kamel timing site moved to a new application in October 2026; these pages are
// the public replacement for the classifications.)
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { UA, decode, get, wikitext } from './lib.mjs';

const WEC = 'https://www.fiawec.com';
const DATA = new URL('../../public/data/', import.meta.url);
const round = (v, d = 3) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
const secs = t => { if (!t || t === '-') return null; const p = t.replace(/'/g, ':').split(':').map(Number); return p.reduce((a, v) => a * 60 + v, 0); };
const strip = s => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const title = s => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** When a race is surely over: its length from the name, the formation lap and red flags (the clock never stops), and the time to publish. */
export function raceOverAt(name, start) {
  const t = Date.parse(start ?? '');
  const hours = /24 Hours/i.test(name) ? 24 : /1812/.test(name) ? 10 : Number(name.match(/(\d+) Hours/i)?.[1]) || (/Bahrain/i.test(name) ? 8 : 6);
  return Number.isFinite(t) ? t + (hours + 1) * 3600e3 : null;
}

const RESULTS = 'Editorial:CMS:CompleteResultsComponent';
let menu = null;
/** The results page as first opened: the state its menus start from, and the ids of the seasons and classes. */
const openResults = () => (menu ??= get(`${WEC}/en/page/resultats-1`, { browser: true }).then(html => {
  const props = html.match(new RegExp(`data-live-name-value="${RESULTS}"[\\s\\S]*?data-live-props-value="([^"]*)"`))?.[1];
  if (!props) throw new Error('WEC results page: menus not found');
  const ids = model => Object.fromEntries(options(html, model).map(o => [o.label.toUpperCase(), Number(o.id)]));
  return { props: JSON.parse(decode(props)), seasons: ids('seasonId'), classes: ids('categoryId') };
}).catch(err => { menu = null; throw err; }));
const options = (html, model) => [...(html.match(new RegExp(`<select[^>]*data-model="${model}"[^>]*>([\\s\\S]*?)</select>`))?.[1] ?? '').matchAll(/<option([^>]*)value="(\d+)"[^>]*>([^<]*)/g)]
  .map(m => ({ id: m[2], label: strip(m[3]), on: /\bselected\b/.test(m[1]) }));

/**
 * One classification, asked the way the page's own menus do (its plain links always answer with the latest race):
 * the sessions of the race, what is really shown, and the rows of the class.
 */
async function results(year, raceId, sessionId, cls) {
  const { props, seasons, classes } = await openResults();
  const updated = { raceId: Number(raceId) };
  if (seasons[year]) updated.seasonId = seasons[year];
  if (sessionId) updated.sessionId = Number(sessionId);
  if (cls) { if (!classes[cls]) throw new Error(`WEC results page: no class ${cls}`); updated.categoryId = classes[cls]; }
  const body = new FormData();
  body.append('data', JSON.stringify({ props, updated }));
  const res = await fetch(`${WEC}/en/_components/${RESULTS}`, { method: 'POST', headers: { 'User-Agent': UA, Accept: 'application/vnd.live-component+html', 'X-Requested-With': 'XMLHttpRequest' }, body });
  if (!res.ok) throw new Error(`${res.status} WEC results ${raceId}/${sessionId}`);
  const html = await res.text();
  await new Promise(r => setTimeout(r, 150));
  const on = model => options(html, model).find(o => o.on)?.id ?? null;
  const sessions = [...html.matchAll(/data-live-id-param="(\d+)"[^>]*title="([^"]+)"/g)].map(m => ({ id: m[1], name: decode(m[2]) }));
  return { sessions, race: on('raceId'), session: on('sessionId'), rows: classification(html) };
}

/** The rows of the classification table. */
function classification(html) {
  const i = html.indexOf('<table class="table table-sm table-standing');
  const rows = [];
  if (i >= 0) {
    const table = html.slice(i, html.indexOf('</table>', i));
    // Columns differ by session (a race has total time and the lap of the best lap; qualifying the time of day):
    // read them from the header. "Competitors" spans two cells (the pictures and the number).
    const heads = [...table.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => strip(m[1]));
    const at = name => { const k = heads.indexOf(name); return k < 0 ? -1 : k >= 2 ? k + 1 : k; };
    for (const tr of table.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
      const c = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => strip(m[1]));
      if (c.length < 6) continue;
      const brand = tr.match(/alt="([^"#]+)"\s+class="brand-logo"/)?.[1] ?? null;
      const cell = name => (at(name) >= 0 ? c[at(name)] : null);
      rows.push({
        pos: Number(c[0]) || null, number: c[2].replace('#', ''), brand: brand ? title(brand) : null, team: title(c[3]), laps: Number(cell('Laps')) || null,
        time: cell('Total time'), gap: cell('Gap'), avg: Number(cell('Avg. (km/h)')) || null, best: cell('Best lap'), bestOn: Number(cell('On')) || null,
      });
    }
  }
  return rows;
}

/** The classes in a session: its name says so when it is not all of them. */
const classesOf = (session, race) => {
  const named = ['HYPERCAR', 'LMP2', 'LMGT3'].filter(c => session.toUpperCase().includes(c));
  return named.length ? named : /24 Hours of Le Mans/i.test(race) ? ['HYPERCAR', 'LMP2', 'LMGT3'] : ['HYPERCAR', 'LMGT3'];
};

/** A car's model, class and crew (fixed for the season: read once). */
async function car(year, num) {
  const html = await get(`${WEC}/en/car/${year}/${num}`, { browser: true });
  let vehicle = null, cls = null;
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { const j = JSON.parse(m[1]); const v = (j['@graph'] ?? []).find(g => g['@type'] === 'Vehicle'); if (v) { vehicle = v.name.replace(/^#\d+\s*/, ''); cls = v.vehicleConfiguration ?? null; } } catch { /* other block */ }
  }
  const drivers = [...new Set([...html.matchAll(/\/en\/driver\/\d{4}\/\d+[^>]*>[\s\S]{0,400}?alt="([^"]+)"/g)].map(m => decode(m[1])).filter(n => !/^#/.test(n)))]
    // "Lorcan HANAFIN" is already in order; without capitals the surname comes first
    .map(n => { const w = n.split(' '); if (/^\p{Lu}\p{Ll}/u.test(w[0]) && /^[\p{Lu}'-]{2,}$/u.test(w.at(-1))) return n; return w.length > 1 ? `${w.at(-1)} ${w.slice(0, -1).join(' ')}` : n; });
  return { vehicle: vehicle ? vehicle.replace(/\b([A-Z]{2,})\b/g, w => (w.length > 3 ? w[0] + w.slice(1).toLowerCase() : w)) : null, cls, drivers };
}

const NOREF = w => w.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{efn[^{}]*(?:\{\{[^{}]*\}\}[^{}]*)*\}\}/g, '').replace(/\{\{nowrap\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/g, '$1');
const links = c => c.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1').replace(/'{2,3}/g, '').trim();
const people = c => [...c.matchAll(/\{\{sort ?name\|([^|}]+)\|([^|}]+)/g)].map(m => `${m[1].trim()} ${m[2].trim()}`);
// {{flagathlete|[[Page|Name]]|JPN}}: the name inside
const flagged = c => { const m = c?.match(/\{\{flagathlete\|(?:\[\[(?:[^\]|]*\|)?([^\]]+)\]\]|([^|}]+))/); return m ? (m[1] ?? m[2]).trim() : null; };

/** Le Mans: wins by manufacturer, team and driver, with the years, and the winner of every edition. */
async function leMans() {
  const w = await wikitext('List of 24 Hours of Le Mans winners');
  if (!w) return null;
  const table = head => { const i = w.indexOf(head); if (i < 0) return []; const t = w.slice(w.indexOf('{|', i), w.indexOf('\n|}', i)); return t.split(/\n\|-[^\n]*/).slice(1); };
  const parse = rows => rows.map(r => {
    const head = r.match(/!\s*scope="?row"?[^|\n]*\|([^\n]*)/)?.[1] ?? '';
    // "[[Matra]]-[[Simca]]": a joint effort has two links
    const name = people(head)[0] ?? links(head.replace(/\{\{[^}]*\}\}/g, ''));
    const nat = head.match(/\{\{flagicon\|([^|}]+)/)?.[1] ?? null;
    const wins = Number(r.match(/\n\|\s*(\d+)\s*\n/)?.[1]);
    const years = [...r.matchAll(/\{\{24hLM\|(\d{4})\}\}/g)].map(m => +m[1]);
    return name && wins ? { name, nation: nat, wins, years } : null;
  }).filter(Boolean);
  // One block of rows per edition: the drivers down the rows, the rest in the first one
  const main = NOREF(w.slice(0, w.indexOf('===By manufacturer===')));
  const editions = [];
  for (const block of main.split(/\n!\s*scope="?row"?[^\n]*?\{\{24hLM\|/).slice(1)) {
    const year = Number(block.slice(0, 4)), body = block.split('\n|}')[0];
    const cells = body.split('\n').filter(l => /^\|(?!-)/.test(l) && !/\{\{sort ?name/.test(l)).map(l => l.replace(/^\|\s*(?:(?:rowspan|style)[^|]*\|)?/, ''));
    // Class, team, car, tyre: 1924 has no tyre maker on record
    const tyre = cells.findIndex(c => /\{\{tire/.test(c)), at = tyre < 0 ? 3 : tyre;
    if (!year || !cells[at - 1]) continue;
    const nums = cells.slice(at + 1, at + 4).map(c => Number(c.replace(/[^\d.]/g, '')));
    editions.push({ year, drivers: people(body), team: flagged(cells[at - 2]), car: links(cells[at - 1].replace(/\{\{[^}]*\}\}/g, '')), laps: nums[0] || null, km: nums[1] || null });
  }
  return { manufacturers: parse(table('===By manufacturer===')), teams: parse(table('===By team===')).slice(0, 20), drivers: parse(table('===By driver===')).slice(0, 30), editions };
}

/** The champions of every WEC season. */
async function champions() {
  const w = await wikitext('List of FIA World Endurance champions');
  if (!w) return null;
  const rows = head => {
    const i = w.indexOf(head);
    if (i < 0) return [];
    const from = w.indexOf('{|', i), t = NOREF(w.slice(from, w.indexOf('\n|}', from)));
    return t.split(/\n!\s*scope="?row"?/).slice(1).map(b => {
      const top = b.split('\n')[0], season = top.match(/\|(\d{4}(?:[–-]\d\d)?)\]\]/)?.[1];
      // An asterisk marks a season still in progress
      return season && !/\*/.test(top) ? { season: season.replace('-', '–'), text: b, first: b.split('\n').slice(1).filter(l => /^\|(?!-)/.test(l) && !/\{\{sort ?name/.test(l)) } : null;
    }).filter(Boolean);
  };
  const makes = ["===World Manufacturers' Championship===", '===Hypercar World Endurance Championship==='].flatMap(h => rows(h).map(r => ({ season: r.season, name: flagged(r.first[0])?.replace(/ Gazoo Racing$/, '') ?? null })));
  return rows("===World Endurance Drivers' Championship===").map(r => ({ season: r.season, drivers: people(r.text), team: flagged(r.first[0]), manufacturer: makes.find(m => m.season === r.season)?.name ?? null }));
}

export async function collectWecSeason() {
  const now = Date.now();
  const cal = JSON.parse(await readFile(new URL('wec.json', DATA), 'utf8'));
  let prev = null;
  try { prev = JSON.parse(await readFile(new URL('wec-season.json', DATA), 'utf8')); } catch { /* first run */ }
  const run = y => cal.races.filter(r => r.year === y && r.sessions[0] && Date.parse(r.sessions[0].start) < now);
  // Over the winter the calendar already lists next year's races: keep showing the last season run
  const over = !run(cal.season).length && prev?.rounds?.length > 0;
  const year = over ? prev.year : cal.season;
  const dir = new URL(`wec-sessions/${year}/`, DATA);
  await mkdir(dir, { recursive: true });
  const have = new Set(await readdir(dir).catch(() => []));
  const rounds = [];
  const cars = { ...(prev?.year === year ? prev.cars : {}) };
  // Rounds already closed are kept; the others are read whole, so a session missed one time is found the next
  const started = over ? prev.rounds.map(r => ({ ...r, url: `${WEC}/en/race/${r.slug}` })) : run(year);
  for (const [i, r] of started.entries()) {
    const old = prev?.year === year ? prev.rounds?.find(x => x.slug === r.slug) : null;
    if (old?.closed) { rounds.push(old); continue; }
    const n = old?.round ?? i + 1, ended = now > Date.parse(r.end ?? r.start) + 2 * 86400e3;
    let raceId = old?.raceId ?? null, list = null, missed = false;
    try {
      if (!raceId) raceId = (await get(r.url, { browser: true })).match(/resultats-1\?raceId=(\d+)&amp;sessionId=\d+/)?.[1] ?? null;
      if (raceId) { const x = await results(year, raceId); if (x.race === raceId) list = x.sessions; }
    } catch { /* tried again next time */ }
    if (!list?.length) { if (old) rounds.push(old); continue; }
    const sessions = [];
    for (const s of list.sort((a, b) => a.id - b.id)) {
      const file = `${s.id}.json`;
      let x = null;
      if (have.has(file)) try { x = JSON.parse(await readFile(new URL(file, dir), 'utf8')); } catch { /* reread */ }
      if (!x?.final || !x.classes) {
        const rows = [], classes = [];
        let whole = true, elsewhere = 0;
        for (const cls of classesOf(s.name, r.name)) {
          const res = await results(year, raceId, s.id, cls).catch(() => null);
          // Never file one session's result under another; a class that cannot be read keeps the rows it had
          const good = res && res.race === raceId && res.session === s.id;
          if (!good) whole = false;
          if (res && res.race === raceId && res.session !== s.id) elsewhere++;
          const got = good && res.rows.length ? res.rows.map(row => ({ ...row, cls })) : (x?.rows ?? []).filter(row => (row.cls ?? cars[row.number]?.cls ?? '').toUpperCase() === cls);
          if (got.length) { rows.push(...got); classes.push(cls); }
        }
        // Listed without results (the Imola test days): the page shows the race in their place
        if (elsewhere === classesOf(s.name, r.name).length && !x?.classes) continue;
        if (!whole) missed = true;
        if (rows.length) {
          // The page shows the order of the moment while the race runs: until it is surely over, the file says so
          const overAt = /^race$/i.test(s.name) ? raceOverAt(r.name, r.sessions?.find(k => k.kind === 'race')?.start) ?? Date.parse(r.end ?? r.start) + 86400e3 : 0;
          x = { id: s.id, round: n, race: r.name, name: s.name, classes, rows, final: whole && ended, ...(Date.now() < overAt ? { running: true } : {}) };
          await writeFile(new URL(file, dir), JSON.stringify(x));
        }
      }
      if (!x) continue; // not run yet, or cancelled
      sessions.push({ id: x.id, name: x.name });
      for (const row of x.rows) if (!cars[row.number]) cars[row.number] = null;
    }
    rounds.push({ round: n, slug: r.slug, name: r.name, start: r.start, end: r.end, raceId, sessions, ...(ended && !missed && sessions.some(x => /^race$/i.test(x.name)) ? { closed: true } : {}) });
  }
  // Cars: model, class, crew (read once a season)
  for (const num of Object.keys(cars).filter(k => !cars[k])) cars[num] = await car(year, num).catch(() => null);
  // Manufacturer pace per round: best lap against the best, in qualifying (hyperpole) and in the race
  const pace = {};
  for (const rd of rounds) {
    for (const s of rd.sessions) {
      const x = JSON.parse(await readFile(new URL(`${s.id}.json`, dir), 'utf8'));
      const kind = /^race$/i.test(s.name) ? 'race' : /hyperpole/i.test(s.name) ? 'hyperpole' : /qualifying/i.test(s.name) ? 'quali' : null;
      if (!kind || x.running) continue;
      const bestBy = {};
      const hyper = x.rows.filter(row => /hypercar/i.test(cars[row.number]?.cls ?? ''));
      if (!hyper.length) continue;
      for (const row of hyper) { const b = secs(row.best), m = row.brand; if (b && m) bestBy[m] = Math.min(bestBy[m] ?? Infinity, b); }
      const top = Math.min(...Object.values(bestBy));
      for (const [m, b] of Object.entries(bestBy)) ((pace[m] ??= {})[`${kind}${rd.round}`] = round((b / top - 1) * 100));
      if (kind === 'race') {
        const fin = hyper.filter(row => row.pos && row.brand);
        const bestPos = {};
        fin.forEach((row, k) => { if (!bestPos[row.brand]) bestPos[row.brand] = k + 1; });
        for (const [m, p] of Object.entries(bestPos)) (pace[m] ??= {})[`pos${rd.round}`] = p;
        const lead = fin[0]?.avg;
        for (const row of fin) if (row.avg && lead && !(pace[row.brand][`avg${rd.round}`])) pace[row.brand][`avg${rd.round}`] = round((1 - row.avg / lead) * 100);
      }
    }
  }
  // A page read badly never replaces a longer list
  const [lm, ch] = await Promise.all([leMans().catch(() => null), champions().catch(() => null)]);
  const leMansOut = lm && lm.editions.length >= (prev?.leMans?.editions?.length ?? 0) && lm.manufacturers.length >= (prev?.leMans?.manufacturers?.length ?? 0) ? lm : prev?.leMans ?? null;
  const champs = ch && ch.length >= (prev?.champions?.length ?? 0) ? ch : prev?.champions ?? [];
  return { updated: new Date(now).toISOString(), year, rounds, cars, pace, leMans: leMansOut, champions: champs };
}
