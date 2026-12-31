// The road to 2028: primary polls, head-to-heads, who might run, the primary calendar and the
// Senate seats on the ballot, read from Wikipedia's 2028 pages; the odds come from Polymarket.
import { get, wikitext } from './lib.mjs';
import { grid, plain } from './teamsParse.mjs';

const DAY = 86400e3;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const r1 = v => Math.round(v * 10) / 10;
const mean = xs => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Text of a cell: footnotes hold nested templates that `plain` would leave half open. */
const txt = s => {
  let t = String(s ?? '').replace(/\{\{\s*sort name\s*\|/gi, '{{sortname|');
  for (let i = 0; i < 4; i++) t = t.replace(/\{\{\s*efn\s*\|(?:[^{}]|\{\{[^{}]*\}\})*\}\}/gi, '');
  return plain(t).replace(/^\|\s*/, '').replace(/\s*\/\s*/g, ' ').trim();
};
const pctOf = s => { const m = s.match(/(\d+(?:\.\d+)?)\s*%/); return m ? Number(m[1]) : null; };

/** Last day of a poll: "December 18–21, 2026", "November 30 – December 2, 2026", "December 4-8" (year given). */
export function endDate(s, year) {
  const y = Number(s.match(/\b(20\d\d)\b(?!.*\b20\d\d\b)/)?.[1] ?? year);
  const body = s.replace(/,?\s*\b20\d\d\b/g, '').toLowerCase();
  const m = [...body.matchAll(new RegExp(`(${MONTHS.map(x => x.slice(0, 3)).join('|')})[a-z]*`, 'g'))].at(-1);
  const d = [...body.matchAll(/\d{1,2}/g)].at(-1);
  if (!y || !m || !d) return null;
  return `${y}-${String(MONTHS.findIndex(x => x.startsWith(m[1])) + 1).padStart(2, '0')}-${d[0].padStart(2, '0')}`;
}

const tablesOf = w => w.split(/\n\{\|/).slice(1).map(t => t.split(/\n\|\}/)[0]);
/** The wikitext under a heading, down to the next heading of the same or a higher level. */
function section(w, name) {
  const m = w.match(new RegExp(`^(=+)\\s*${name}\\s*\\1\\s*$`, 'mi'));
  if (!m) return '';
  const rest = w.slice(m.index + m[0].length);
  const end = rest.search(new RegExp(`^={1,${m[1].length}}[^=]`, 'm'));
  return end < 0 ? rest : rest.slice(0, end);
}

const NOT_PEOPLE = /^(poll source|date|sample|margin|moe|other|undecided|lead|none|unsure|not sure|would not|aggregator)/i;

/** Rows of a poll table: pollster, last day, sample and the share of every named column. */
function pollRows(table, year) {
  // Some tables open with the header row before any row separator
  const g = grid(`{|${table}`.replace(/\n(?=[|!])/, '\n|-\n'));
  const head = g.find(r => r.some(c => c?.head && /poll source/i.test(c.text)));
  if (!head) return [];
  const names = head.map(c => txt(c?.raw).replace(/\s*\((R|D|I)\)$/, ''));
  const iDate = names.findIndex(n => /^date/i.test(n)), iN = names.findIndex(n => /^sample/i.test(n));
  const out = [];
  for (const r of g) {
    if (r === head || !r[0] || r[0].head) continue;
    const date = endDate(txt(r[iDate]?.raw), year);
    if (!date || /\bheld\b/i.test(txt(r[iDate + 1]?.raw))) continue;
    const v = {};
    names.forEach((n, i) => { if (n && !NOT_PEOPLE.test(n) && i > iDate) { const p = pctOf(txt(r[i]?.raw)); if (p != null) v[n] = p; } });
    if (!Object.keys(v).length) continue;
    const pollster = txt(r[0].raw).replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1');
    const sample = txt(r[iN]?.raw);
    out.push({ pollster, date, n: Number(sample.replace(/,/g, '').match(/\d+/)?.[0] ?? 0) || null, type: sample.match(/\b(LV|RV|A|V)\b/)?.[1] ?? '', v });
  }
  return out;
}

/** One poll per pollster (its latest) among those ended in the last `days` days of the list. */
function recent(polls, days, now = Date.now()) {
  const seen = new Set();
  return [...polls].sort((a, b) => b.date.localeCompare(a.date)).filter(p => now - Date.parse(p.date) < days * DAY && !seen.has(p.pollster) && seen.add(p.pollster));
}

async function primary(party) {
  const w = await wikitext(`Nationwide opinion polling for the 2028 ${party} Party presidential primaries`);
  if (!w) throw new Error(`no ${party} primary polls`);
  const polls = [];
  for (const y of [2025, 2026, 2027, 2028]) for (const t of tablesOf(section(w, String(y)))) polls.push(...pollRows(t, y));
  if (!polls.length) throw new Error(`no rows in the ${party} primary polls`);
  // A quiet stretch must not empty the page: widen the window until there are a few polls
  const days = [45, 90, 180].find(d => recent(polls.filter(p => Object.keys(p.v).length >= 5), d).length >= 4) ?? 365;
  // Polls offering only two or three names give everyone a much larger share
  const wide = polls.filter(p => Object.keys(p.v).length >= 5);
  const pool = recent(wide, days);
  const names = [...new Set(pool.flatMap(p => Object.keys(p.v)))];
  // Someone a third of the pollsters never offer is not comparable with the others
  const avg = names.map(name => { const xs = pool.map(p => p.v[name]).filter(x => x != null); return { name, pct: r1(mean(xs)), n: xs.length }; })
    .filter(x => x.n >= Math.max(2, pool.length / 3)).sort((a, b) => b.pct - a.pct);
  const top = avg.slice(0, 6).map(x => x.name);
  const months = [...new Set(wide.map(p => p.date.slice(0, 7)))].sort();
  const trend = months.map(m => {
    const own = wide.filter(p => p.date.startsWith(m));
    return { m, n: own.length, v: Object.fromEntries(top.map(t => { const xs = own.map(p => p.v[t]).filter(x => x != null); return [t, xs.length >= 2 ? r1(mean(xs)) : null]; })) };
  }).filter(x => x.n >= 2);
  const latest = [...polls].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  return { days, n: pool.length, updated: latest[0].date, avg: avg.slice(0, 10), trend, latest };
}

async function headToHead() {
  const w = await wikitext('Nationwide opinion polling for the 2028 United States presidential election');
  if (!w) throw new Error('no head-to-head page');
  const out = [];
  for (const m of w.matchAll(/^====\s*([^=\n]+?) vs\. ([^=\n]+?)\s*====\s*$/gm)) {
    if (/ vs\. | as an Independent/i.test(m[2])) continue;
    const body = w.slice(m.index + m[0].length).split(/^={2,4}[^=]/m)[0];
    const polls = tablesOf(body).flatMap(t => pollRows(t)).map(p => { const k = Object.values(p.v); return { ...p, r: k[0], d: k[1] }; }).filter(p => p.r != null && p.d != null);
    if (!polls.length) continue;
    // The last five pollsters of the past year; older polls describe another race
    const pool = recent(polls, 365).slice(0, 5);
    if (!pool.length) continue;
    out.push({ rep: m[1], dem: m[2], r: r1(mean(pool.map(p => p.r))), d: r1(mean(pool.map(p => p.d))), n: pool.length, updated: pool[0].date, from: pool.at(-1).date, last: { pollster: pool[0].pollster, r: pool[0].r, d: pool[0].d } });
  }
  return out.sort((a, b) => b.n - a.n || b.updated.localeCompare(a.updated));
}

/** People in a candidates section: gallery captions, table rows or bullet points. */
function people(w, names) {
  const body = names.map(n => section(w, n)).join('\n').replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '');
  const out = [];
  for (const line of body.split('\n')) {
    const cap = line.match(/\{\{center\|(.*?)\}\}/);
    if (cap) {
      const [role, name, ...rest] = cap[1].split(/<br\s*\/?>/i).map(txt);
      const place = rest.find(x => /^(of|from) /.test(x)) ?? '';
      if (name && !out.some(x => x.name === name)) out.push({ name, role: `${role}${place ? ` ${place}` : ''}` });
    } else if (/^\*\s*\[\[/.test(line)) {
      const [name, ...rest] = txt(line.replace(/^\*\s*/, '')).split(', ');
      if (!out.some(x => x.name === name)) out.push({ name, role: rest.join(', ').replace(/\s*\([^)]*\)/g, '').split(/, | and (?=candidate|nominee|\d)/)[0].replace(/ from$/, '') });
    } else {
      const row = line.match(/^\|.*'''\[\[(?:[^\]|]*\|)?([^\]]+)\]\]'''/);
      if (row && !out.some(x => x.name === row[1])) out.push({ name: row[1], role: '' });
    }
  }
  return out;
}

/** "January 22 | 55 | South Carolina": one entry per date, with its states and pledged delegates. */
function primaryDates(w) {
  const t = tablesOf(section(w, 'Primaries and caucus calendar'))[0];
  if (!t) return [];
  const by = new Map();
  for (const r of grid(`{|${t}`)) {
    if (!r[0] || r[0].head) continue;
    const date = endDate(txt(r[0].raw), 2028), state = txt(r.at(-1)?.raw), n = Number(txt(r[r.length - 2]?.raw).replace(/\D/g, ''));
    if (!date || !state) continue;
    const e = by.get(date) ?? { date, states: [], delegates: 0, superTuesday: /super tuesday/i.test(r[0].text) };
    e.states.push(state); e.delegates += n || 0;
    by.set(date, e);
  }
  return [...by.values()].sort((a, b) => a.date.localeCompare(b.date));
}

async function fields() {
  const [d, r] = [await wikitext('2028 Democratic Party presidential primaries'), await wikitext('2028 Republican Party presidential primaries')];
  if (!d || !r) throw new Error('no primaries page');
  const of = w => ({ declared: people(w, ['Declared']), exploring: people(w, ['Formed exploratory committee', 'Exploratory committee']), interested: people(w, ['Expressed interest']), mentioned: people(w, ['Speculated by the media']), declined: people(w, ['Declined to run']) });
  return { D: of(d), R: of(r), calendar: primaryDates(d) };
}

const STATES = Object.fromEntries('Alabama:AL,Alaska:AK,Arizona:AZ,Arkansas:AR,California:CA,Colorado:CO,Connecticut:CT,Delaware:DE,Florida:FL,Georgia:GA,Hawaii:HI,Idaho:ID,Illinois:IL,Indiana:IN,Iowa:IA,Kansas:KS,Kentucky:KY,Louisiana:LA,Maine:ME,Maryland:MD,Massachusetts:MA,Michigan:MI,Minnesota:MN,Mississippi:MS,Missouri:MO,Montana:MT,Nebraska:NE,Nevada:NV,New Hampshire:NH,New Jersey:NJ,New Mexico:NM,New York:NY,North Carolina:NC,North Dakota:ND,Ohio:OH,Oklahoma:OK,Oregon:OR,Pennsylvania:PA,Rhode Island:RI,South Carolina:SC,South Dakota:SD,Tennessee:TN,Texas:TX,Utah:UT,Vermont:VT,Virginia:VA,Washington:WA,West Virginia:WV,Wisconsin:WI,Wyoming:WY'.split(',').map(x => x.split(':')));

async function senate() {
  const w = await wikitext('2028 United States Senate elections');
  if (!w) throw new Error('no 2028 Senate page');
  const out = [];
  for (const [name, special] of [['Special elections during the preceding Congress', true], ['Elections leading to the next Congress', false]]) {
    const t = tablesOf(section(w, name))[0];
    if (!t) continue;
    for (const r of grid(`{|${t}`)) {
      const state = txt(r[0]?.raw).replace(/\s*\(.*$/, ''), st = STATES[state];
      if (!st) continue;
      const cells = r.map(c => txt(c?.raw)), raw = r.map(c => c?.raw ?? '').join('\n');
      const last = cells.map(c => c.match(/^(\d+(?:\.\d+)?)%\s*([DRI])\b/)).find(Boolean);
      const status = cells.find(c => /^(Incumbent|Interim)/i.test(c)) ?? '';
      const running = [...raw.matchAll(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]\s*\((Republican|Democratic|Independent)/g)].map(m => ({ name: m[1], party: m[2][0] }));
      out.push({ st, state, senator: cells[1], party: cells.find(c => /^(Republican|Democratic|Independent)/.test(c))?.[0] ?? null, share: last ? Number(last[1]) : null, status, special, running });
    }
  }
  if (out.length < 30) throw new Error(`only ${out.length} Senate seats`);
  return out;
}

/** Polymarket's chances. A price is kept only where buyers and sellers are close: an untraded name sits at a made-up price. */
async function odds() {
  const one = async slug => {
    const [e] = await get(`https://gamma-api.polymarket.com/events?slug=${slug}`, { json: true });
    return (e?.markets ?? []).filter(m => m.active && !m.closed && m.groupItemTitle && Number(m.bestAsk) - Number(m.bestBid) <= 0.03 && Number(m.volumeNum ?? m.volume) > 10e3)
      .map(m => ({ name: m.groupItemTitle, p: Math.round(((Number(m.bestAsk) + Number(m.bestBid)) / 2) * 1000) / 1000 }))
      .filter(x => x.p >= 0.015).sort((a, b) => b.p - a.p).slice(0, 10);
  };
  const [president, D, R] = await Promise.all(['presidential-election-winner-2028', 'democratic-presidential-nominee-2028', 'republican-presidential-nominee-2028'].map(one));
  if (!president.length) throw new Error('no odds');
  return { president, D, R, at: new Date().toISOString() };
}

/** Every step on its own: one missing page keeps what it gave last time. */
export async function race2028(prev = {}, status = {}) {
  const step = async (k, fn) => { try { const v = await fn(); status[`2028-${k}`] = 'ok'; return v; } catch (err) { status[`2028-${k}`] = `failed: ${err.message.slice(0, 80)}`; return prev?.[k] ?? null; } };
  const [D, R, matchups, field, seats, market] = await Promise.all([step('D', () => primary('Democratic')), step('R', () => primary('Republican')), step('matchups', headToHead), step('field', fields), step('senate', senate), step('odds', odds)]);
  return { D, R, matchups, field, senate: seats, odds: market };
}
