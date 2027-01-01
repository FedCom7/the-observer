// Men's World Cup and European Championship.
// - ESPN: the last World Cup in full (every match, group tables), for the archive
// - Wikipedia: the next Euro (dates, host stadiums), its qualifying campaign (draw,
//   matchday windows, groups once drawn) and the next World Cup (dates, hosts, how
//   each confederation qualifies). Italy's matches and the Nations League are read live
//   by the page from ESPN.
import { readFile } from 'node:fs/promises';
import { get, iso, parseDate, wikitext, zoned } from './lib.mjs';

const Y = new Date().getUTCFullYear();
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

const unwiki = s => (s ?? '').replace(/<ref[\s\S]*?(?:<\/ref>|\/>)/g, '').replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '$1').replace(/\{\{(?:fb|flag|flagcountry)\|([A-Z]{3})[^}]*\}\}/g, '$1')
  .replace(/\{\{[^{}]*\}\}/g, '').replace(/\{\{[^{}]*$/, '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/''+|&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// ---------- Last World Cup (ESPN) ----------
const ROUND = { 'group-stage': 'Group stage', 'round-of-32': 'Round of 32', 'round-of-16': 'Round of 16', quarterfinals: 'Quarter-finals', semifinals: 'Semi-finals', '3rd-place-match': 'Third place', final: 'Final' };

function side(c) {
  return { abbr: c.team?.abbreviation ?? '', name: c.team?.shortDisplayName ?? c.team?.displayName ?? '', logo: c.team?.logo ?? null, score: c.score != null ? Number(c.score) : null, pens: c.shootoutScore ?? null, winner: Boolean(c.winner) };
}

async function worldCup(year) {
  const [sb, st] = await Promise.all([
    get(`${ESPN}/fifa.world/scoreboard?dates=${year}&limit=300`, { json: true }),
    get(`https://site.api.espn.com/apis/v2/sports/soccer/fifa.world/standings?season=${year}`, { json: true }).catch(() => null),
  ]);
  const matches = (sb.events ?? []).map(e => {
    const c = e.competitions?.[0] ?? {};
    const h = c.competitors?.find(x => x.homeAway === 'home'), a = c.competitors?.find(x => x.homeAway === 'away');
    return {
      id: String(e.id), date: e.date, stage: e.season?.slug ?? '', round: ROUND[e.season?.slug] ?? e.season?.slug ?? '', group: c.group?.name ?? null,
      state: c.status?.type?.state ?? 'pre', detail: c.status?.type?.shortDetail ?? '', home: h ? side(h) : null, away: a ? side(a) : null,
      venue: c.venue?.fullName ?? '', city: c.venue?.address?.city ?? '', country: c.venue?.address?.country ?? '',
    };
  }).sort((x, y) => Date.parse(x.date) - Date.parse(y.date));
  if (!matches.length) return null;
  const stat = (e, n) => e.stats?.find(s => s.name === n)?.displayValue ?? '';
  const groups = (st?.children ?? []).map(g => ({
    name: g.name, rows: (g.standings?.entries ?? []).map(e => ({ rank: Number(stat(e, 'rank')) || 0, abbr: e.team?.abbreviation ?? '', name: e.team?.shortDisplayName ?? e.team?.displayName ?? '', logo: e.team?.logos?.[0]?.href ?? null, p: Number(stat(e, 'gamesPlayed')) || 0, w: Number(stat(e, 'wins')) || 0, d: Number(stat(e, 'ties')) || 0, l: Number(stat(e, 'losses')) || 0, gd: stat(e, 'pointDifferential'), pts: Number(stat(e, 'points')) || 0 })).sort((a, b) => a.rank - b.rank),
  }));
  const final = matches.find(m => m.stage === 'final');
  const winnerOf = m => (m?.state === 'post' ? [m.home, m.away].find(s => s?.winner) ?? null : null);
  const champion = winnerOf(final);
  const runnerUp = champion && final ? [final.home, final.away].find(s => s && s !== champion) : null;
  const goals = matches.filter(m => m.state === 'post').reduce((n, m) => n + (m.home?.score ?? 0) + (m.away?.score ?? 0), 0);
  return { year, champion, runnerUp, third: winnerOf(matches.find(m => m.stage === '3rd-place-match')), goals, matches, groups };
}

/** A group from the shared template: the teams, every match with its date or score, the standings the scores make. */
function groupTable(block, name, pairs, year) {
  const clean = block.replace(/<!--[\s\S]*?-->/g, '');
  const ids = (clean.match(/\|\s*(?:default_order|team_order)\s*=([^|\n]*)/)?.[1] ?? '').split(',').map(x => x.trim()).filter(Boolean);
  // "WQ1" and "LQ1" stand for the winner and the loser of a Nations League quarter-final not played yet
  const label = id => { const m = id.match(/^([WL])Q(\d)$/); return m ? { code: null, tbd: { win: m[1] === 'W', teams: pairs[m[2]] ?? [] } } : { code: clean.match(new RegExp(`\\|\\s*name_${id}\\s*=\\s*\\{\\{fb\\|([A-Z]{3})`))?.[1] ?? id }; };
  const t = Object.fromEntries(ids.map(id => [id, { ...label(id), w: 0, d: 0, l: 0, gf: 0, ga: 0, p: 0, pts: 0 }]));
  const matches = [...clean.matchAll(/\|\s*match_([A-Z0-9]+)_([A-Z0-9]+)\s*=([^\n]*)/g)].filter(m => t[m[1]] && t[m[2]]).map(([, h, a, raw]) => {
    const text = unwiki(raw.replace(/\{\{small\|([^{}]*)\}\}/g, '$1'));
    const score = text.match(/^(\d+)\s*[–-]\s*(\d+)/);
    if (score) {
      const [x, y] = [Number(score[1]), Number(score[2])];
      for (const [s, f, g] of [[t[h], x, y], [t[a], y, x]]) { s.p++; s.gf += f; s.ga += g; if (f > g) { s.w++; s.pts += 3; } else if (f === g) { s.d++; s.pts++; } else s.l++; }
    }
    const at = score ? NaN : Date.parse(`${text} ${year} UTC`); // "24 Sep"
    return { home: h, away: a, date: at ? iso(at) : null, score: score ? [Number(score[1]), Number(score[2])] : null };
  });
  const teams = ids.map(id => t[id]).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
  return { name, teams, matches: matches.map(m => ({ ...m, home: t[m.home].code ?? m.home, away: t[m.away].code ?? m.away })) };
}

/** Rows of a wikitable starting after `from`, as cell strings (rowspans are carried over by the reader). */
function tableRows(w, from) {
  const i = w.indexOf(from);
  if (i < 0) return [];
  const start = w.indexOf('{|', i), end = w.indexOf('\n|}', start);
  return w.slice(start, end).split(/\n\|-[^\n]*/).slice(1).map(r => r.split('\n').filter(l => /^[|!]/.test(l))
    .flatMap(l => l.replace(/^[|!]/, '').split(/\s*(?:\|\||!!)\s*/))
    .map(c => c.replace(/^\s*(?:style|align|rowspan|colspan|class)[^|[{]*\|(?!\|)/i, '').trim()));
}

/** "26–27 March 2027", "29 September – 2 October 2027", "8 June {{snd}} 21 July" → first and last day. */
function span(text, year) {
  const t = unwiki(text.replace(/\{\{(?:snd|ndash|endash|spaced ndash|–)\}\}/g, ' – '));
  const y = Number(t.match(/\b(20\d\d)\b/)?.[1]) || year;
  const [left, right] = t.replace(/\b20\d\d\b/g, '').split(/\s*[–-]\s*/).map(s => s.trim());
  const last = parseDate(`${right || left} ${y}`, y);
  if (!last) return null;
  const month = (right || left).match(/[A-Z][a-z]+/)?.[0] ?? '';
  const first = right ? parseDate(/[A-Z][a-z]+/.test(left) ? `${left} ${y}` : `${left} ${month} ${y}`, y) : last;
  return first ? { from: iso(Date.UTC(first.y, first.m - 1, first.d)), to: iso(Date.UTC(last.y, last.m - 1, last.d)) } : null;
}

// ---------- Next Euro and its qualifiers ----------
async function euro() {
  // The next edition: the first Euro page from this year on (every four years from 2028)
  const year = 2028 + Math.max(0, Math.ceil((Y - 2028) / 4)) * 4;
  const [w, q] = await Promise.all([wikitext(`UEFA Euro ${year}`), wikitext(`UEFA Euro ${year} qualifying`)]);
  if (!w) return null;
  const box = k => w.match(new RegExp(`\\|\\s*${k}\\s*=([^\\n]*)`))?.[1] ?? '';
  const dates = span(`${box('dates')} ${year}`, year);
  const hosts = ['', '2', '3', '4', '5'].map(n => unwiki(box(`host_country${n}`).trim() || box(`country${n}`))).filter(Boolean);
  // Host stadiums from the location map: label, coordinates, stadium
  const map = w.match(/\{\{OSM Location map[\s\S]*?\}\}\}\}/)?.[0] ?? w.match(/\{\{OSM Location map[\s\S]*?\n/)?.[0] ?? '';
  const venues = [...map.matchAll(/label(\d+)='''\[\[(?:[^\]|]+\|)?([^\]]+)\]\]'''\|mark-coord\1=\{\{coord\|([-\d.]+)\|([-\d.]+)\}\}/g)].map(m => {
    const stadium = map.match(new RegExp(`mark-description${m[1]}=\\[\\[(?:[^\\]|]+\\|)?([^\\]]+)\\]\\]`))?.[1] ?? '';
    return { city: m[2], stadium, loc: [Number(m[4]), Number(m[3])] };
  });
  const opening = w.match(/opening match[^.]*?at \[\[([^\]|]+)[^.]*?on (\d{1,2} \w+ \d{4})/);
  const finalM = w.match(/final (?:will be|is set to be|is scheduled to be) (?:played|held) at \[\[([^\]|]+)(?:\|[^\]]+)?\]\][^.]*?(?:on (\d{1,2} \w+ \d{4}))?/i);

  let qualifying = null;
  if (q) {
    const rows = tableRows(q, '==Schedule==');
    let stage = '';
    const schedule = rows.map(r => {
      const cells = r.map(unwiki).filter(Boolean);
      if (/qualifying group stage|play-offs/i.test(r.join(' '))) stage = /play/i.test(r.join(' ')) ? 'Play-offs' : 'Group stage';
      const dateCell = cells[cells.length - 1];
      const label = cells.find(c => /matchday|semi|final/i.test(c) && c !== dateCell) ?? '';
      const s = span(dateCell, year - 1);
      return s ? { stage, label, ...s } : null;
    }).filter(Boolean);
    const drawM = q.match(/draw (?:will take place|will be held|took place|was held|is scheduled) on (\d{1,2} \w+ \d{4}) in \[\[([^\]|]+)/);
    const draw = drawM ? (() => { const d = parseDate(drawM[1], year - 2); if (!d) return null; const at = zoned(d.y, d.m, d.d, 18, 0, 'Europe/Rome'); return { date: iso(at), approxTime: true, place: drawM[2], done: /took|was held/.test(drawM[0]) || at < Date.now() - 6 * 3600e3 }; })() : null;
    const seeding = q.slice(q.indexOf('==Draw=='), q.indexOf('==Groups=='));
    const pots = [...seeding.matchAll(/(?:\|\+|===)\s*(Pot \d+)[^\n]*\n([\s\S]*?)(?=\n\|\}|\n===|$)/g)]
      .map(m => ({ pot: m[1], teams: [...m[2].matchAll(/\{\{fb\|([A-Z]{3})\}\}\s*(\([^)]*\))?/g)].map(t => ({ code: t[1], note: t[2]?.replace(/[()]/g, '') ?? null })) })).filter(p => p.teams.length);
    // Nations League quarter-finals, numbered in the first pot
    const pairs = Object.fromEntries([...seeding.matchAll(/rowspan="2"\s*\|\s*(\d)\s*\n\|\s*\{\{fb\|([A-Z]{3})\}\}[\s\S]*?\{\{fb\|([A-Z]{3})\}\}/g)].map(m => [m[1], [m[2], m[3]]]));
    const tables = await wikitext(`Template:UEFA Euro ${year} qualifying group tables`).catch(() => null);
    const groups = [...(tables ?? '').matchAll(/\n\|\s*(Group [A-Z])\s*=\s*(\{\{#invoke:Sports table[\s\S]*?\n\}\})/g)].map(m => groupTable(m[2], m[1], pairs, year - 1));
    // Kick-off times of Italy's group
    const mine = groups.find(g => g.teams.some(t => t.code === 'ITA'));
    const page = mine && await wikitext(`UEFA Euro ${year} qualifying ${mine.name}`).catch(() => null);
    for (const [, box] of (page ?? '').matchAll(/\{\{Football box([\s\S]*?)\n\}\}/g)) {
      const d = box.match(/Start date\|(\d{4})\|(\d+)\|(\d+)/), at = box.match(/\|\s*time\s*=\s*(\d{1,2}):(\d\d)/);
      const team = n => box.match(new RegExp(`\\|\\s*team${n}\\s*=\\s*\\{\\{fb(?:-rt)?\\|([A-Z]{3})`))?.[1];
      const m = mine.matches.find(x => x.home === team(1) && x.away === team(2));
      if (m && d && at) { m.date = iso(zoned(+d[1], +d[2], +d[3], +at[1], +at[2], 'Europe/Rome')); m.timed = true; }
    }
    qualifying = { draw, schedule, groups: groups.filter(g => g.teams.some(t => t.code)), pots };
  }
  return {
    year, from: dates?.from ?? null, to: dates?.to ?? null, hosts, venues,
    opening: opening ? { venue: opening[1], date: (() => { const d = parseDate(opening[2], year); return d ? iso(zoned(d.y, d.m, d.d, 21, 0, 'Europe/Rome')) : null; })() } : null,
    final: finalM ? { venue: finalM[1] } : null,
    holder: unwiki(w.match(/\[\[([^\]|]+?) national football team\|[^\]]+\]\] are the defending champions/)?.[1] ?? ''),
    qualifying,
  };
}

// ---------- Next World Cup ----------
async function nextWorldCup() {
  const year = 2030 + Math.max(0, Math.ceil((Y - 2030) / 4)) * 4;
  const [w, q] = await Promise.all([wikitext(`${year} FIFA World Cup`), wikitext(`${year} FIFA World Cup qualification`).catch(() => null)]);
  if (!w) return null;
  const box = k => w.match(new RegExp(`\\|\\s*${k}\\s*=([^\\n]*)`))?.[1] ?? '';
  const dates = span(`${box('dates')} ${year}`, year);
  const hosts = ['', '2', '3', '4'].map(n => unwiki(box(`host_country${n}`).trim() || box(`country${n}`))).filter(Boolean);
  const centenary = [...(w.match(/centenary match co-host[\s\S]{0,0}/) ? w.matchAll(/\{\{fb\|([A-Z]{3})\}\} \(centenary match co-host\)/g) : [])].map(m => m[1]);
  // How each confederation qualifies, once announced: one section per confederation of the qualification page
  const plain = (q ?? '').replace(/<!--[\s\S]*?-->/g, '');
  const formats = [...plain.slice(plain.indexOf('== Confederation qualification')).matchAll(/\n===\s*([A-Z]+)\s*===\s*\n([\s\S]*?)(?=\n==)/g)].map(m => ({
    conf: m[1], text: unwiki(m[2].split('\n').filter(l => l.trim() && !/^\{\{|^\[\[File/.test(l)).map(l => l.replace(/^\*+\s*/, '')).join(' ')).replace(/ :/g, ':').replace(/^(.{0,2600}\.)\s.*$/s, '$1'),
  })).filter(f => f.text);
  // Places of each confederation: "14+2 (hosts)" direct, then the play-off tournament
  const slots = [...plain.matchAll(/\n\|\s*\[\[[^\]|]*\|([A-Z]+)\]\]\s*\|\|\s*(\d+)(?:\+(\d+)[^|]*)?\s*\|\|\s*(\d+)/g)].map(m => ({ conf: m[1], direct: Number(m[2]), hosts: Number(m[3]) || 0, playoff: Number(m[4]) }));
  const qualified = [...w.slice(w.indexOf('===Qualification==='), w.indexOf('====Format changes====')).replace(/<!--[\s\S]*?-->/g, '').matchAll(/\{\{fb\|([A-Z]{3})\}\}\s*(\([^)]*\))?/g)].map(m => ({ code: m[1], note: m[2]?.replace(/[()]/g, '') ?? null }));
  return { year, from: dates?.from ?? null, to: dates?.to ?? null, hosts, centenary, qualified, formats, slots };
}

// ---------- Every final, and how Italy did (Wikipedia): the page adds the editions after its own list ----------
const PENS = s => s.match(/\{\{pso\|(\d+)[–-](\d+)\}\}|\{\{penalties\|(\d+)[–-](\d+)\}\}|(\d+)[–-](\d+) on penalties|\((\d+)[–-](\d+) \{?\{?p/i)?.slice(1).filter(Boolean);
const COUNTRY_NAME = { 'United States': 'the United States', Netherlands: 'the Netherlands', Turkey: 'Türkiye' };
const join = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '');
function finalsOf(w) {
  const at = w.search(/\n==\s*Results\s*==/), from = w.indexOf('{|', at), table = w.slice(from, w.indexOf('\n|}', from)).replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '');
  return table.split(/\n\|-[^\n]*/).map(row => {
    const cells = row.split('\n').filter(l => /^\|/.test(l)).map(l => l.slice(1));
    const k = cells.findIndex(c => /\|(\d{4})\]\]/.test(c)), year = Number(cells[k]?.match(/\|(\d{4})\]\]/)?.[1]);
    const code = c => c?.match(/\{\{fb-big\|([^|}]+)/)?.[1] ?? null;
    const score = cells[k + 3]?.match(/(\d+)\s*[–-]\s*(\d+)/), winner = code(cells[k + 2]), second = code(cells[k + 4]);
    if (!year || !winner || !second || !score) return null;
    const pens = PENS(cells[k + 3]);
    const hosts = [...cells[k + 1].matchAll(/\{\{flag\|([^|}]+)/g)].map(m => COUNTRY_NAME[m[1]] ?? m[1]);
    return { year, host: join(hosts), winner, second, score: `${score[1]}–${score[2]}${pens ? ` (${pens[0]}–${pens[1]} p)` : /\{\{aet\}\}|a\.e\.t/i.test(cells[k + 3]) ? ' a.e.t.' : ''}` };
  }).filter(Boolean);
}
/** "Group stage", "Did not qualify" … by year; a cell may cover several editions. */
function italyAt(w) {
  const out = {};
  let held = null, left = 0;
  for (const row of w.replace(/<!--[\s\S]*?-->/g, '').split(/\n\|-[^\n]*/)) {
    const cells = row.split('\n').filter(l => /^\|/.test(l)).map(l => l.slice(1));
    const year = cells[0]?.match(/\{\{flagicon[\s\S]*\|(\d{4})\]\]/)?.[1];
    if (!year || out[year]) continue;
    if (left > 0) { left--; out[year] = held; continue; }
    const c = cells[1] ?? '', text = unwiki(c.replace(/^(?:\s*(?:col|row)span\s*=\s*"?\d+"?)+\s*\|/, '')).replace(/'+/g, '').trim();
    held = text === 'Champions' ? 'Winners' : text.replace(/^(Quarter|Semi)-finals$/, '$1-final');
    left = Number(c.match(/rowspan\s*=\s*"?(\d+)/)?.[1] ?? 1) - 1;
    out[year] = held;
  }
  return out;
}
export async function finals() {
  const [wc, eu, iwc, ieu] = await Promise.all(['FIFA World Cup', 'UEFA European Championship', 'Italy at the FIFA World Cup', 'Italy at the UEFA European Championship'].map(t => wikitext(t)));
  const withItaly = (list, it) => list.map(f => ({ ...f, italy: it[f.year] ?? '–' }));
  const out = { worldCup: withItaly(finalsOf(wc), italyAt(iwc)), euro: withItaly(finalsOf(eu), italyAt(ieu)) };
  if (out.worldCup.length < 23 || out.euro.length < 17) throw new Error(`finals tables changed: ${out.worldCup.length} and ${out.euro.length}`);
  return out;
}

export async function collectFootball() {
  const lastWc = 2026 + Math.floor((Y - 2026) / 4) * 4;
  const prev = await readFile(new URL('../../public/data/football.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => null);
  const [wc, eu, next, fin] = await Promise.all([worldCup(lastWc), euro(), nextWorldCup(), finals().catch(() => prev?.finals ?? null)]);
  return { updated: new Date().toISOString(), worldCup: wc, euro: eu, nextWorldCup: next, finals: fin };
}
