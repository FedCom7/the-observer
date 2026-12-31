// History of the US elections (Wikipedia, read once a week): every presidential election since 1788,
// the two chambers Congress by Congress since the Democrats and Republicans face each other,
// and what each midterm cost the president's party.
import { readFile } from 'node:fs/promises';
import { wikitext } from './lib.mjs';

/** Notes, references and comments away, links to their text. */
const text = s => String(s ?? '').replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{(?:efn|notetag)[\s\S]*?\}\}/gi, '')
  .replace(/\{\{sortname\|([^|}]*)\|([^|}]*)[^}]*\}\}/gi, '$1 $2').replace(/\{\{nowrap\|([^}]*)\}\}/gi, '$1').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/<[^>]+>|'''?|\{\{[^}]*\}\}/g, '').replace(/\s+/g, ' ').trim();
const dec = s => { const m = text(s).replace(/[−–]/g, '-').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? Number(m[0]) : null; };
/** The rows of a table, one list of cells each: "|attributes | value" keeps both. */
const rowsOf = table => table.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/\{\{(?:efn|notetag)(?:[^{}]|\{\{[^{}]*\}\})*\}\}/gi, '').split(/\n\|-[^\n]*/).map(r => r.split('\n').filter(l => /^[|!](?![}+-])/.test(l)).map(l => {
  const v = l.slice(1), cut = v.match(/^((?:\s*(?:\{\{party shading[^}]*\}\}|[\w-]+\s*=\s*(?:"[^"]*"|[\w%]+)))*)\s*\|(?!\|)([\s\S]*)$/i);
  return cut ? { attr: cut[1], v: cut[2] } : { attr: '', v };
}));

/** Cells that span several rows (the same two men twice in a row) repeated in each. */
function spanned(rows) {
  const open = [];
  return rows.map(cells => {
    const out = [], left = [...cells];
    for (let k = 0; left.length || open[k]?.n > 0; k++) {
      if (open[k]?.n > 0) { open[k].n--; out.push(open[k].c); continue; }
      const c = left.shift(), n = Number(c.attr.match(/rowspan\s*=\s*"?(\d+)/i)?.[1] ?? 1), wide = Number(c.attr.match(/colspan\s*=\s*"?(\d+)/i)?.[1] ?? 1);
      for (let x = 0; x < wide; x++) { if (n > 1) open[k + x] = { c, n: n - 1 }; out.push(c); }
      k += wide - 1;
    }
    return out;
  });
}

function presidents(w) {
  return spanned(rowsOf(w).filter(c => /\[\[\d{4}(?:–\d+)? United States presidential election/.test(c[0]?.v))).map(c => {
    const year = +c[0].v.match(/\[\[(\d{4})/)[1], ev = text(c[3].v).match(/(\d+)\s*\/\s*(\d+)/), runner = text(c[9].v).replace(/^\w+,(?=\S)/, ''), solo = /No candidate/.test(runner);
    return { year, winner: text(c[1].v), party: text(c[2].v), ev: ev ? [+ev[1], +ev[2]] : null, pct: dec(c[5].v), margin: dec(c[6].v), votes: dec(c[7].v), runner: solo ? null : runner, runnerParty: solo ? null : text(c[10].v), turnout: dec(c[11]?.v) };
  });
}

const shade = a => a.match(/party shading\/([^}|]+)/i)?.[1].trim() ?? null;
const seats = s => { const t = text(s).replace(/,/g, ''); const range = t.match(/(\d+)\s*[–-]\s*(\d+)/); return range ? Math.max(+range[1], +range[2]) : Number(t.match(/\d+/)?.[0] ?? 0); };

function congresses(w) {
  const out = [];
  let president = null, left = 0;
  for (const c of rowsOf(w.slice(0, w.indexOf('==Partisan control')))) {
    const n = Number(c[0]?.v.match(/\[\[(\d+)\w\w United States Congress/)?.[1]);
    if (!n) continue;
    const years = text(c[1].v).match(/(\d{4})\D+(\d{4})/);
    const chamber = k => {
      const [total, d, r, o] = c.slice(k, k + 4), all = seats(total.v), other = seats(o.v);
      // Independents sit with the party whose colour they carry
      const withD = /^Democratic$/i.test(shade(o.attr) ?? '') ? other : 0, withR = /^Republican$/i.test(shade(o.attr) ?? '') ? other : 0;
      const D = seats(d.v) + withD, R = Math.min(seats(r.v) + withR, all - D);
      return { total: all, D, R, O: other - withD - withR, held: /^Democratic$/i.test(shade(total.attr) ?? '') ? 'D' : /^Republican$/i.test(shade(total.attr) ?? '') ? 'R' : null };
    };
    if (c[12] && left <= 0) { const p = c.find((x, i) => i > 11 && /party shading/i.test(x.attr)); if (p) { president = { name: text(p.v), party: shade(p.attr) }; left = Number(p.attr.match(/rowspan\s*=\s*"?(\d+)/)?.[1] ?? 1); } }
    left--;
    // The columns are "Democrats, Republicans, others" from the 35th Congress on
    if (n >= 35) out.push({ n, from: +years[1], to: +years[2], senate: chamber(2), house: chamber(7), president: president?.name ?? null, party: /^Democratic$/i.test(president?.party ?? '') ? 'D' : /^Republican$/i.test(president?.party ?? '') ? 'R' : null });
  }
  return out;
}

function midterms(w) {
  const out = [];
  let president = null, party = null;
  for (const c of rowsOf(w.slice(w.indexOf('==Historical record of midterm')))) {
    const year = c[0]?.v.match(/\[\[(\d{4}) United States elections/)?.[1];
    if (!year) continue;
    const cells = c.slice(1), change = cells.slice(-2).map(x => { const m = text(x.v).replace(/[−–]/g, '-').match(/([+-]?\d+)\s*:?\s*\((\d+)\D+(\d+)\)/); return m ? { change: +m[1], from: +m[2], to: +m[3] } : null; });
    const head = cells.slice(0, -2);
    for (const h of head) if (/^(?:Democratic|Republican|None|Federalist|Whig|Democratic-Republican|National Union)\b/i.test(text(h.v))) party = text(h.v); else president = text(h.v);
    if (change[0] || change[1]) out.push({ year: +year, president, party: party === 'Democratic' ? 'D' : party === 'Republican' ? 'R' : party, house: change[0], senate: change[1] });
  }
  return out;
}

export async function collectElectionsHistory() {
  const prev = await readFile(new URL('../../public/data/elections-history.json', import.meta.url), 'utf8').then(JSON.parse).catch(() => null);
  if (prev && Date.now() - Date.parse(prev.updated) < 6.5 * 86400e3) return prev;
  const [p, c, m] = await Promise.all(['List of United States presidential elections by popular vote margin', 'Party divisions of United States Congresses', 'United States midterm election'].map(t => wikitext(t)));
  const out = { updated: new Date().toISOString(), presidents: presidents(p), congresses: congresses(c), midterms: midterms(m) };
  if (out.presidents.length < 60 || out.congresses.length < 85 || out.midterms.length < 55) throw new Error(`tables changed: ${out.presidents.length} elections, ${out.congresses.length} congresses, ${out.midterms.length} midterms`);
  return out;
}
