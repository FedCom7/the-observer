// US elections, everything automatic:
// - On Point Politics: the 2026 forecast model (every Senate, House and governor race,
//   chances of control, seat distributions), kept as it was once the site takes it down.
// - Silver Bulletin: the public averages of Trump's approval and the generic ballot, with
//   every poll behind them (the models are paid and not used).
// - race2028.mjs: everything about the next cycle.
// - civicAPI: ratings from the main forecasters (Cook, Sabato, Inside Elections, Split
//   Ticket, Decision Desk, prediction markets) and the calendar of upcoming races.
// Live results on election night are read by the browser (civicAPI, Open America).
import { readFile } from 'node:fs/promises';
import { get, iso, zoned } from './lib.mjs';
import { race2028 } from './race2028.mjs';

const CYCLE = 2026;
const OP = 'https://www.onpointpolitics.us';
const CIVIC = 'https://civicapi.org/api/v2';
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
const r3 = v => (v == null ? null : Math.round(v * 1000) / 1000);

// ---------- On Point Politics: forecast ----------
async function forecast() {
  const m = await get(`${OP}/forecast/model.json`, { json: true, browser: true });
  const chambers = {};
  for (const [k, c] of Object.entries(m.chambers)) {
    chambers[k] = {
      total: c.seatsTotal, dem: r3(c.demControl), demSeats: r1(c.demSeats), gopSeats: r1(c.gopSeats),
      p10: c.demP10, p90: c.demP90, median: c.median,
      // The model counts Republican seats in its distribution: turned to Democratic seats, like every other figure here
      hist: c.hist.map(([gop, p]) => [c.seatsTotal - gop, p]).reverse(), trend: c.trend.map(t => ({ dem: r3(t.dem), seats: r1(t.demSeats) })),
    };
  }
  chambers.senate.notUp = { D: m.meta.senNotUpD, R: m.meta.senNotUpR };
  chambers.governor.notUp = { D: m.meta.govNotUpD, R: m.meta.govNotUpR };
  // The model's margins are Republican minus Democrat and its probability is the Republican's;
  // we store everything from the Democratic side (positive = Democratic lead).
  const races = m.races
    .filter(r => r.office !== 'house' || r.marquee || Math.abs(r.est?.margin ?? 100) < 15)
    .map(r => ({
      id: r.id, office: r.office, st: r.st, state: r.state, district: r.district || null, name: r.name,
      dem: r.dem, gop: r.gop, incParty: r.inc === 1 ? 'R' : r.inc === -1 ? 'D' : null, open: r.open, marquee: r.marquee,
      margin: r1(-r.est.margin), pDem: r3(1 - r.est.prob), lo: r1(-r.est.p90), hi: r1(-r.est.p10),
      poll: r.pollAvg == null ? null : r1(-r.pollAvg), polls: (r.polls ?? []).length,
      trend: (r.trend ?? []).map(t => r3(1 - t.p)),
    }));
  // House seats not in the list above are safe: count them by side for the seat bar
  const safeHouse = m.races.filter(r => r.office === 'house' && !races.some(x => x.id === r.id));
  return {
    updated: m.meta.updated, sims: m.meta.sims, chambers, races,
    safeHouse: { D: safeHouse.filter(r => r.est.margin < 0).length, R: safeHouse.filter(r => r.est.margin >= 0).length },
    url: `${OP}/forecast`,
  };
}

// ---------- Silver Bulletin: public charts ----------
// The averages are Datawrapper charts embedded in the free pages. A page can embed an old version of
// a chart: the chart's own address always leads to the current one.
const SB = 'https://www.natesilver.net/p/';
const SB_PAGES = { approval: 'trump-approval-ratings-nate-silver-bulletin', generic: 'generic-ballot-average-2026-nate-silver-bulletin-congress-polls' };

/** CSV rows as objects; quoted fields may hold commas ("12/21 - 12/28, 2026"). */
function csv(text) {
  const cells = l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'));
  const lines = text.trim().split(/\r?\n/), head = cells(lines[0]);
  return lines.slice(1).map(l => { const c = cells(l); return Object.fromEntries(head.map((h, i) => [h, c[i] ?? ''])); });
}
const usDate = s => { const [m, d, y] = s.split('/').map(Number); return `${y < 100 ? 2000 + y : y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };

async function chart(id) {
  const page = await get(`https://datawrapper.dwcdn.net/${id}/`, { browser: true });
  const v = page.match(new RegExp(`${id}/(\\d+)`))?.[1];
  return v ? csv(await get(`https://datawrapper.dwcdn.net/${id}/${v}/dataset.csv`, { browser: true })) : [];
}

/** "12/21 - 12/28, 2026@@24468" → the last day of the poll. */
const lastDay = s => { const m = s.match(/(\d+)\/(\d+),\s*(\d{4})/); return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null; };

async function silver() {
  const LABEL = { approval: ['Approve', 'Disapprove', 'Trump job approval'], generic: ['Democrats', 'Republicans', 'Generic ballot'] };
  const out = {};
  for (const [key, page] of Object.entries(SB_PAGES)) {
    const html = await get(SB + page, { browser: true }).catch(() => '');
    const ids = [...new Set([...html.matchAll(/datawrapper\.dwcdn\.net(?:\/|%2F)([A-Za-z0-9]{5})(?:\/|%2F)/g)].map(m => m[1]))];
    const [la, lb, title] = LABEL[key];
    let series = null, polls = [];
    for (const id of ids) {
      const rows = await chart(id).catch(() => []);
      if (!rows.length) continue;
      const day = rows[0].modeldate !== undefined, a = key === 'approval' ? 'approve' : 'dem', b = key === 'approval' ? 'disapprove' : 'rep';
      if (day && rows[0][a] !== undefined) {
        const all = rows.map(x => ({ d: usDate(x.modeldate), a: r1(+x[a]), b: r1(+x[b]) })).filter(x => Number.isFinite(x.a) && Number.isFinite(x.b)).sort((x, y) => x.d.localeCompare(y.d));
        const cut = new Date(Date.now() - 120 * 86400e3).toISOString().slice(0, 10);
        // Daily points for the last four months, weekly before that
        series = all.filter((x, i) => x.d >= cut || i % 7 === 0 || i === all.length - 1);
      } else if (rows[0].Pollster !== undefined && rows[0][la] !== undefined) {
        polls = rows.map(x => { const [n, type] = x.Sample.split('@@')[0].split(' '); return { pollster: x.Pollster.replace(/<[^>]+>/g, '').replace(/\^Sponsor: ([^^]+)\^/, ' for $1').trim(), date: lastDay(x.Dates), n: Number(n.replace(/,/g, '')) || null, type: type ?? '', a: +x[la], b: +x[lb], margin: r1(+x[la] - +x[lb]) }; })
          .filter(x => x.date && Number.isFinite(x.margin)).sort((x, y) => y.date.localeCompare(x.date));
      }
    }
    if (!series?.length) continue;
    const z = series.at(-1), m = r1(z.a - z.b);
    out[key] = {
      title, source: 'Silver Bulletin', a: { label: la, value: z.a }, b: { label: lb, value: z.b }, margin: m,
      marginText: key === 'approval' ? `${m > 0 ? '+' : ''}${m.toFixed(1)}` : `${m >= 0 ? 'D' : 'R'}+${Math.abs(m).toFixed(1)}`, marginDefinition: `${la} minus ${lb}`,
      updated: z.d, n: polls.length, url: SB + page, series, latest: polls.slice(0, 30),
    };
  }
  if (!out.approval) throw new Error('no approval chart');
  return out;
}

// ---------- civicAPI: forecasters' ratings ----------
const RATERS = { cook: 'Cook', sabato: 'Sabato', insideelections: 'Inside Elections', splitticket: 'Split Ticket', ddhq: 'Decision Desk', fiftyplusone: 'FiftyPlusOne', kalshi: 'Kalshi', polymarket: 'Polymarket' };

async function raters() {
  const out = { names: RATERS, senate: {}, governor: {}, totals: { senate: {}, governor: {} }, asOf: null };
  for (const office of ['senate', 'governor']) {
    for (const [id] of Object.entries(RATERS)) {
      if (id === 'fiftyplusone' && office === 'governor') continue;
      try {
        const j = await get(`${CIVIC}/forecast/${office}/${CYCLE}/${id}`, { json: true });
        out.totals[office][id] = j.totals;
        out.asOf = j.last_updated ?? out.asOf;
        for (const [st, v] of Object.entries(j.states ?? {})) {
          (out[office][st] ??= {})[id] = v.rating;
          // Markets give a percentage instead of a category
          if (v.democrat_pct != null && /kalshi|polymarket/.test(id)) out[office][st][id] = `${Math.round(v.democrat_pct)}% D`;
        }
      } catch { /* this forecaster does not cover the office */ }
    }
  }
  return out;
}

// ---------- calendar of upcoming US elections ----------
/** n-th weekday of a month (weekday 0 = Sunday). */
const nthWeekday = (y, m, weekday, n) => 1 + ((weekday - new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 7) % 7) + (n - 1) * 7;
const electionDay = y => nthWeekday(y, 11, 1, 1) + 1;

async function calendar() {
  const Y = new Date().getUTCFullYear();
  const out = [];
  for (let y = Y; y <= Y + 2; y++) {
    const d = `${y}-11-${String(electionDay(y)).padStart(2, '0')}`;
    if (y % 2 === 0) out.push({ date: d, title: y % 4 === 0 ? 'Presidential election, plus House, a third of the Senate and governors' : 'Midterm elections: House, a third of the Senate, 36 governors', kind: 'general' });
    // Odd years take turns: Kentucky, Louisiana and Mississippi the year before a presidential vote, Virginia and New Jersey the year after
    else out.push({ date: d, title: y % 4 === 3 ? 'Governors of Kentucky and Mississippi, state legislatures, mayors, ballot measures' : 'Off-year elections: Virginia and New Jersey governors, mayors, ballot measures', kind: 'offyear' });
  }
  // Races civicAPI already lists after today (specials, runoffs, next cycle)
  const from = new Date(Date.now() + 86400e3).toISOString().slice(0, 10), to = `${Y + 2}-12-31`;
  for (const q of ['US Senate', 'Governor', 'US House', 'President', 'Runoff', 'Special']) {
    try {
      const j = await get(`${CIVIC}/race/search?startDate=${from}&endDate=${to}&country=US&query=${encodeURIComponent(q)}&limit=100`, { json: true });
      for (const r of j.races ?? []) {
        if (!/US Senate|Governor|House of Representatives|President/.test(r.type) || r.type === 'Lieutenant Governor') continue;
        out.push({ date: r.election_date.slice(0, 10), title: r.election_name, kind: /Primary/i.test(r.election_type) ? 'primary' : 'race', civicId: r.id });
      }
    } catch { /* keep the rules */ }
  }
  // Single races on a general Election Day are already covered by that day's entry
  const general = new Set(out.filter(e => e.kind !== 'race' && e.kind !== 'primary').map(e => e.date));
  const seen = new Set();
  return out.filter(e => !(e.civicId && general.has(e.date))).filter(e => (seen.has(e.title + e.date) ? false : (seen.add(e.title + e.date), true))).sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- civicAPI: seats called in this cycle's general election ----------
const FINAL_FROM = Date.parse(`${CYCLE}-12-05T00:00:00Z`);
const sideOf = p => (/democrat|dfl/i.test(p) ? 'D' : /republican/i.test(p) ? 'R' : 'I');

async function finalSeats() {
  const day = `${CYCLE}-11-${String(electionDay(CYCLE)).padStart(2, '0')}`;
  const out = { asOf: new Date().toISOString() };
  // Seats decided in a runoff after election night, which civicAPI leaves open
  const house = await readFile(new URL('../../public/data/elections-house.json', import.meta.url), 'utf8').then(JSON.parse).then(h => (h.year === CYCLE ? h.seats : {})).catch(() => ({}));
  const later = r => house[`${r.province}-${Number(r.election_name.match(/US House (\d+)/)?.[1] ?? 0)}`]?.cands.find(c => c.winner)?.party;
  for (const [key, type] of [['senate', 'US Senate'], ['governor', 'Governor'], ['house', 'House of Representatives']]) {
    const j = await get(`${CIVIC}/race/search?startDate=${day}&endDate=${day}&country=US&type=${encodeURIComponent(type)}&limit=500&offset=0`, { json: true });
    const races = (j.races ?? []).filter(r => /^[A-Z]{2}$/.test(r.province ?? '') && !/^(US|DC|PR|GU|VI|AS|MP)$/.test(r.province) && (key !== 'senate' || r.election_type === 'General'));
    if (!races.length) throw new Error(`no ${key} races`);
    const t = { D: 0, R: 0, I: 0, open: 0 };
    for (const r of races) { const w = r.candidates.find(c => c.winner); const p = w ? sideOf(w.party) : key === 'house' ? later(r) : null; if (p) t[p === 'O' ? 'I' : p]++; else t.open++; }
    out[key] = t;
  }
  return out;
}

export async function collectElections() {
  const status = {};
  const step = async (name, fn) => { try { const v = await fn(); status[name] = 'ok'; return v; } catch (err) { status[name] = `failed: ${err.message.slice(0, 80)}`; return null; } };
  // On Point takes its pages down after a vote: what it published last stays, with its own date
  const prev = await readFile(new URL('../../public/data/elections.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => ({}));
  const [fresh, sb, y2028, ratings, cal, seats] = await Promise.all([step('onpoint-model', forecast), step('silver-bulletin', silver), race2028(prev.race2028 ?? {}, status), step('civicapi-ratings', raters), step('calendar', calendar), Date.now() > FINAL_FROM ? step('civicapi-final', finalSeats) : null]);
  const model = fresh ?? (prev.cycle === CYCLE ? prev.model : null) ?? null;
  // A state with one seat has no district number, as in the results
  for (const r of model?.races ?? []) if (r.office === 'house' && /at-large/i.test(r.name)) r.district = null;
  const averages = { approval: prev.polls?.approval, generic: prev.polls?.generic, ...sb };
  const final = seats ?? (prev.cycle === CYCLE ? prev.final : null) ?? null;
  if (!model && !averages.approval) throw new Error(`no data: ${JSON.stringify(status)}`);
  const day = electionDay(CYCLE);
  return {
    cycle: CYCLE,
    electionDay: iso(zoned(CYCLE, 11, day, 6, 0, 'America/New_York')),
    updated: new Date().toISOString(),
    status,
    senate: { current: { D: 47, R: 53 }, majority: 51 },
    house: { majority: 218 },
    model, polls: averages, race2028: y2028, ratings: ratings ?? prev.ratings ?? null, calendar: cal ?? prev.calendar ?? null, final,
  };
}
