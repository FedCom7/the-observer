// Cycling's roll of honour: every winner of the Grand Tours, the Monuments and the men's world
// road race (Wikipedia's year-by-year tables); read once a week.
import { readFile } from 'node:fs/promises';
import { wikitext } from './lib.mjs';

/** Cells of a table row: "|" at the start of a line or "||"; attributes ("rowspan=6 |") split off. */
function cells(row) {
  // Pipes inside links and templates are not cell borders
  const safe = row.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g, '').replace(/\{\{[^{}]*\}\}|\[\[[^\]]*\]\]/g, m => m.replace(/\|/g, '¦'));
  return safe.split(/\n\s*[|!]|\|\||!!/).slice(1).map(c => {
    const at = c.indexOf('|'), attr = at >= 0 ? c.slice(0, at) : '';
    return { span: Number(attr.match(/rowspan\s*=\s*"?(\d+)/i)?.[1] ?? 1), text: (at >= 0 ? c.slice(at + 1) : c).replace(/¦/g, '|').trim() };
  });
}
/** Rows of a wikitable with the rowspans written out. */
function grid(table) {
  const open = [];
  const cols = (table.split(/\n\|-/).find(r => (r.match(/\n!/g) ?? []).length > 1)?.match(/\n!/g) ?? []).length || 99;
  return table.split(/\n\|-[^\n]*/).slice(1).map(raw => {
    const own = cells(raw), out = [];
    // A row with every cell of its own: a span written too long ends here
    if (own.length >= cols) open.length = 0;
    for (let i = 0; own.length || open[i]?.left; i++) {
      if (open[i]?.left) { open[i].left--; out.push(open[i].text); continue; }
      const c = own.shift();
      if (!c) break;
      open[i] = { left: c.span - 1, text: c.text };
      out.push(c.text);
    }
    return out;
  });
}
const person = s => {
  // A win taken away is struck out or explained in a note: the first name left standing is the winner
  const t = (s ?? '').replace(/<s>[\s\S]*?<\/s>|<del>[\s\S]*?<\/del>|\{\{s(?:trike)?\|[^{}]*\}\}/g, '');
  const name = t.match(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/)?.[1];
  const nat = t.match(/\{\{flagicon\|([A-Z]{3})/)?.[1] ?? t.match(/\{\{flagathlete\|\[\[[^\]]*\]\]\|([A-Z]{3})/)?.[1] ?? null;
  return name && nat ? { name, nat: { FRG: 'GER', GDR: 'GER', SPA: 'ESP' }[nat] ?? nat } : null;
};
const tableAt = (w, marker) => { const i = w.indexOf(marker); if (i < 0) return ''; const a = w.lastIndexOf('{|', i); return w.slice(a, w.indexOf('\n|}', i)); };

export async function collectCyclingHistory() {
  let prev = null;
  try { prev = JSON.parse(await readFile(new URL('../../public/data/cycling-history.json', import.meta.url), 'utf8')); } catch { /* first run */ }
  if (prev?.rows?.length && Date.now() - Date.parse(prev.updated) < 7 * 86400e3) return prev;
  const [gt, mo, wc] = [await wikitext('Grand Tour (cycling)'), await wikitext('Cycling monument'), await wikitext("UCI Road World Championships – Men's road race")];
  const years = new Map();
  const put = (y, k, p) => { if (y && p) years.set(y, { ...years.get(y), [k]: p }); };
  const yearOf = s => Number(s?.match(/\b(1[89]\d\d|20\d\d)\b/)?.[1]) || null;
  for (const r of grid(tableAt(gt, "!{{cjersey|pink}} [[Giro d'Italia]]"))) ['giro', 'tour', 'vuelta'].forEach((k, i) => put(yearOf(r[0]), k, person(r[i + 1])));
  for (const r of grid(tableAt(mo, '! [[Milan–San Remo]]'))) ['sanremo', 'flanders', 'roubaix', 'liege', 'lombardia'].forEach((k, i) => put(yearOf(r[0]), k, person(r[i + 1])));
  const i = wc.indexOf('== Medalists ==');
  for (const r of grid(wc.slice(wc.indexOf('{|', i), wc.indexOf('\n|}', i)))) put(yearOf(r[0]), 'worlds', person(r[1]));
  const rows = [...years].map(([year, w]) => ({ year, ...w })).sort((a, b) => a.year - b.year);
  const count = xs => xs.reduce((a, r) => a + Object.keys(r).length - 1, 0);
  // A page read badly never replaces a fuller list
  return count(rows) >= count(prev?.rows ?? []) ? { updated: new Date().toISOString(), rows } : { ...prev, updated: new Date().toISOString() };
}
