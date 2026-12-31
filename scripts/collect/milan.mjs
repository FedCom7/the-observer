// AC Milan between the games: who is out and until when, and the transfer market.
// Absences: Fantacalcio.it's list of unavailable Serie A players. It is written in Italian prose, so we
// keep the facts only (what, since when, expected return) and link to the page for the rest.
// Market: Wikipedia's page of the season (deals by window, squad with contract expiries).
import { readFile } from 'node:fs/promises';
import { decode, get, parseFeed, wikitext } from './lib.mjs';
import { grid, plain } from './teamsParse.mjs';

const DAY = 86400e3;
const IT = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FANTA = 'https://www.fantacalcio.it/indisponibili-serie-a';
const ymd = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

// First match wins: the precise words come before the generic ones
const WHAT = [
  [/crociato/, 'Cruciate ligament'], [/achille/, 'Achilles tendon'], [/rotul/, 'Kneecap tendon'], [/menisc/, 'Meniscus'], [/bicipite femorale|flessor|ischiocrural|semimembranos|semitendinos/, 'Hamstring'],
  [/retto femorale|quadricipite|coscia/, 'Thigh'], [/adduttor|pubalgia|inguin/, 'Groin'], [/fascia lata|\banca\b/, 'Hip'], [/soleo|polpaccio|gemello/, 'Calf'], [/ginocchio/, 'Knee'], [/caviglia/, 'Ankle'],
  [/spalla|clavicola/, 'Shoulder'], [/schiena|lombar|vertebr/, 'Back'], [/piede|metatars|alluce/, 'Foot'], [/\btibia|perone/, 'Leg'], [/mano|polso|braccio|gomito/, 'Arm'], [/costol/, 'Ribs'], [/zigomo|naso|volto|mandibol/, 'Face'],
  [/influenz|febbr[ei]\b(?!aio)|virus|gastro/, 'Illness'], [/affaticament|sovraccaric/, 'Muscle fatigue'], [/muscol/, 'Muscle injury'],
];
const KIND = [[/rottura/, 'rupture'], [/lussazion/, 'dislocation'], [/frattur/, 'fracture'], [/lesion/, 'tear'], [/distorsion/, 'sprain']];

/** "metà gennaio", "fine di febbraio", "prima metà di gennaio" as an English phrase and a day to sort by. */
function monthPart(s, now, past = false) {
  const m = s.match(new RegExp(`(?:(\\d{1,2}|inizio|prima met[àa]|seconda met[àa]|met[àa]|fine)[\\s°]*(?:di |d')?)?(${IT.join('|')})`, 'i'));
  if (!m) return null;
  const mi = IT.indexOf(m[2].toLowerCase()), w = (m[1] ?? '').toLowerCase(), t = new Date(now);
  let y = t.getUTCFullYear();
  if (past && mi > t.getUTCMonth()) y--;
  if (!past && mi < t.getUTCMonth() - 1) y++;
  const [text, d] = /^\d/.test(w) ? [`${Number(w)} ${EN[mi]}`, Number(w)] : w === 'inizio' ? [`Early ${EN[mi]}`, 5] : w.startsWith('prima') ? [`First half of ${EN[mi]}`, 10] : w.startsWith('seconda') ? [`Second half of ${EN[mi]}`, 22] : w.startsWith('met') ? [`Mid-${EN[mi]}`, 15] : w === 'fine' ? [`Late ${EN[mi]}`, 27] : [EN[mi], 15];
  return { text, date: ymd(y, mi, d) };
}

export function injury(prose, now = Date.now()) {
  const s = decode(prose.replace(/<[^>]+>/g, ' ')).replace(/&agrave;/g, 'à').replace(/&egrave;/g, 'è').replace(/&rsquo;|’/g, "'").replace(/\s+/g, ' ').trim();
  const low = s.toLowerCase();
  const what = WHAT.find(([re]) => re.test(low))?.[1] ?? 'Fitness problem', kind = KIND.find(([re]) => re.test(low))?.[1];
  const surgery = /operat[oa]|operazione|intervento/.test(low);
  const over = /stagione finita|fuori fino a fine stagione|stagione (?:gi[àa] )?conclusa/.test(low);
  // The return is what follows the last word about coming back; the start is the first date before it
  const words = [...low.matchAll(/rientr|ritorn|rived|recuperabil|disponibil|in campo (?:da|a)|convocati (?:da|a)|ipotesi/g)];
  const back = words.map(m => monthPart(low.slice(m.index, m.index + 130), now)).filter(Boolean)
    .filter(x => Date.parse(x.date) > now - 20 * DAY).at(-1) ?? null;
  const since = monthPart(words.length ? low.slice(0, words[0].index) : low, now, true);
  const doubt = !over && (/a rischio|da valutare|in dubbio|acciaccat|non al meglio/.test(low));
  const tendon = kind && /tendin/.test(low) && !/tendon|ligament/.test(what) ? ' tendon' : '';
  return { what: `${what}${tendon}${kind ? ` ${kind}` : ''}`, surgery, since: since && Date.parse(since.date) <= now ? since : null, back: over ? null : back, over, doubt };
}

/** Milan's card on the page: three lists, injured, suspended and one yellow card from a ban. */
export function parseAbsences(html, now = Date.now()) {
  const card = html.split(/class="card team-card"/).slice(1).find(c => /<span class="team-name">\s*Milan\s*<\/span>/.test(c));
  if (!card) throw new Error('Milan not in the page');
  const lists = { out: [], suspended: [], warned: [] };
  const cols = card.split(/<div class="col">/).slice(1);
  for (const c of cols) {
    const label = plain((c.match(/<header>([\s\S]*?)<\/header>/) ?? [])[1] ?? '').toLowerCase();
    const key = /squalific/.test(label) ? 'suspended' : /diffidat/.test(label) ? 'warned' : /infortun|indispon/.test(label) ? 'out' : null;
    if (!key) continue;
    for (const li of c.matchAll(/<strong class="item-name">([\s\S]*?)<\/strong>([\s\S]*?)<\/li>/g)) {
      const name = decode(plain(li[1])), prose = li[2];
      if (/^nessuno$/i.test(name)) continue;
      lists[key].push(key === 'out' ? { name, role: /portiere/i.test(prose) ? 'G' : /difensore/i.test(prose) ? 'D' : /centrocampista/i.test(prose) ? 'M' : /attaccante/i.test(prose) ? 'F' : null, ...injury(prose, now) } : { name });
    }
  }
  if (!cols.length) throw new Error('page layout changed');
  return lists;
}

const key = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Ties a surname to the player of the squad (two Terracciano: the role decides). */
function link(p, squad) {
  const last = key(p.name).split(' ').filter(x => x.length > 1).join(' ');
  const hits = squad.filter(x => ` ${key(x.name)} `.includes(` ${last} `));
  const hit = hits.find(x => p.role && x.pos === p.role) ?? hits[0];
  return { ...p, name: hit?.name ?? p.name, espn: hit?.espn ?? null, pos: hit?.pos ?? p.role ?? null };
}

const tablesOf = w => w.split(/\n\{\|/).slice(1).map(t => t.split(/\n\|\}/)[0]);
const noComments = w => w.replace(/<!--[\s\S]*?-->/g, '');
function section(w, name) {
  const m = w.match(new RegExp(`^(=+)\\s*${name}\\s*\\1\\s*$`, 'mi'));
  if (!m) return '';
  const rest = w.slice(m.index + m[0].length), end = rest.search(new RegExp(`^={1,${m[1].length}}[^=]`, 'm'));
  return end < 0 ? rest : rest.slice(0, end);
}
const cell = c => plain((c?.raw ?? '').replace(/\{\{\s*(?:Cref2|efn)[^{}]*\}\}/gi, ''));

function dealDate(raw) {
  const t = raw.match(/\{\{\s*dts[^}]*?\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (t) return `${t[1]}-${t[2].padStart(2, '0')}-${t[3].padStart(2, '0')}`;
  const s = plain(raw).match(/(\d{1,2}) ([A-Za-z]+) (\d{4})/), mi = s ? EN.findIndex(m => m.toLowerCase() === s[2].toLowerCase()) : -1;
  return mi >= 0 ? ymd(Number(s[3]), mi, Number(s[1])) : null;
}
/** "€74,000,000" as millions; "Free", "Undisclosed" stay words. */
const fee = s => { const m = s.match(/€\s*([\d.,]+)/); return { text: s.replace(/\s+/g, ' ') || 'Undisclosed', m: m ? Math.round(Number(m[1].replace(/[.,]/g, '')) / 1e5) / 10 : null }; };

const TYPES = { In: 'in', 'Loans in': 'loan-in', 'Loan returns': 'return', Out: 'out', 'Loans ended': 'loan-end', 'Loans out': 'loan-out' };
function deals(w, window) {
  const body = section(w, `${window} window`);
  const list = [];
  for (const [name, type] of Object.entries(TYPES)) {
    const t = tablesOf(section(body, name))[0];
    if (!t) continue;
    for (const r of grid(`{|${t}`)) {
      if (!r[0] || r[0].head || r.length < 6) continue;
      const player = cell(r[2]);
      if (!player) continue;
      const f = fee(cell(r[5]));
      list.push({ type, date: dealDate(r[0].raw), pos: cell(r[1]) || null, player, club: cell(r[4]) || null, fee: f.text, m: f.m, note: cell(r[6]) || null });
    }
  }
  const opens = body.match(/effective starting from (\d{1,2}) ([A-Za-z]+) (\d{4})/);
  return { list: list.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')), opens: opens ? dealDate(opens.slice(1).join(' ')) : null };
}

function contracts(w) {
  const out = [];
  for (const r of grid(`{|${tablesOf(section(w, 'Squad information'))[0] ?? ''}`)) {
    if (!r[0] || r[0].head || r.length < 9) continue;
    const until = Number(cell(r[6]).match(/20\d\d/)?.[0]);
    if (until) out.push({ player: cell(r[1]).replace(/\s*\(.*$/, ''), until, pos: cell(r[3]).split(/\s*\/\s*/)[0] || null });
  }
  return out;
}

async function market(now) {
  const d = new Date(now), y = d.getUTCMonth() >= 5 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  const raw = await wikitext(`${y}–${String(y + 1).slice(2)} AC Milan season`);
  if (!raw) throw new Error('no season page');
  const w = noComments(raw);
  const summer = deals(w, 'Summer'), winter = deals(w, 'Winter');
  if (!summer.list.length && !winter.list.length) throw new Error('no deals read');
  return { season: `${y}–${String(y + 1).slice(2)}`, summer: summer.list, winter: winter.list, winterOpens: winter.opens, contracts: contracts(w), url: `https://en.wikipedia.org/wiki/${y}%E2%80%93${String(y + 1).slice(2)}_AC_Milan_season#Transfers` };
}

/** Transfer talk: headlines that name Milan and a deal. Rumours, shown as such. */
async function talk() {
  const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent('"AC Milan" (transfer OR signing OR loan OR bid OR contract) when:5d')}&hl=en-US&gl=US&ceid=US:en`, { browser: true });
  const seen = new Set(), feed = parseFeed(xml);
  // Google sometimes answers with an empty list: that is a refusal, not a day without news
  if (!feed.length) throw new Error('empty feed');
  return feed.map(i => { const k = i.title.lastIndexOf(' - '); return { title: k > 0 ? i.title.slice(0, k) : i.title, source: k > 0 ? i.title.slice(k + 3) : 'Google News', time: new Date(i.time).toISOString(), url: i.link }; })
    .filter(i => /\bmilan\b|rossoner/i.test(i.title) && !/\binter milan\b(?!.*\bac milan\b)/i.test(i.title) && /transfer|sign|loan|\bbid|offer|target|deal|swap|january|contract|renew|join|move|interest|talks|agree|fee|€|£/i.test(i.title) && !/\bwomen|femminile|futuro|primavera/i.test(i.title))
    .filter(i => { const k = key(i.title).slice(0, 50); return !seen.has(k) && seen.add(k); })
    .sort((a, b) => b.time.localeCompare(a.time)).slice(0, 10);
}

export async function collectMilan(now = Date.now()) {
  const read = f => readFile(new URL(`../../public/data/${f}.json`, import.meta.url), 'utf8').then(JSON.parse).catch(() => null);
  const [prev, rosters] = await Promise.all([read('milan'), read('rosters')]);
  const squad = rosters?.milan?.players ?? [];
  const status = {}, at = new Date(now).toISOString();
  // Each part keeps its own date: an old list says how old it is
  const step = async (k, fn) => { try { const v = await fn(); status[k] = 'ok'; return { at, ...v }; } catch (err) { status[k] = `failed: ${String(err.message).slice(0, 80)}`; return prev?.[k] ?? null; } };
  const [absences, mkt, rumours] = await Promise.all([
    step('absences', async () => { const l = parseAbsences(await get(FANTA, { browser: true }), now); return { out: l.out.map(p => link(p, squad)), suspended: l.suspended.map(p => link(p, squad)), warned: l.warned.map(p => link(p, squad)), url: FANTA }; }),
    step('market', () => market(now)),
    step('talk', async () => ({ items: await talk() })),
  ]);
  if (!absences && !mkt) throw new Error(JSON.stringify(status));
  return { updated: at, status, absences, market: mkt, talk: rumours };
}
