// A Wikipedia article read by the browser (the API allows it) and reduced to its result
// tables, section by section: the record of past editions for the sports with no free results API.
import { DAY } from '../core/time';
import { memJSON } from './gamecast';

export interface WikiCell { text: string; head: boolean; cs: number; rs: number; link: string | null; links: string[] }
export interface WikiSection { title: string; tables: { caption: string; rows: WikiCell[][] }[] }
export interface WikiPage { title: string; sections: WikiSection[] }

const clean = (s: string) => s.replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const SKIP = /^(references|see also|external links|notes|footnotes|further reading|bibliography)$/i;

function cellOf(c: HTMLTableCellElement): WikiCell {
  // A flag alone still says which nation: take its name
  const text = clean(c.textContent ?? '') || clean([...c.querySelectorAll('img[alt], a[title]')].map(x => x.getAttribute('alt') || x.getAttribute('title') || '').find(Boolean) ?? '');
  // Links worth following are those to an edition of something (their title carries a year)
  const links = [...c.querySelectorAll('a[href^="/wiki/"]')].map(a => a.getAttribute('title') ?? '').filter(t => t && !t.startsWith('File:'));
  const link = links.find(t => /\b(19|20)\d\d\b/.test(t)) ?? null;
  return { text, head: c.tagName === 'TH', cs: c.colSpan, rs: c.rowSpan, link, links };
}

export async function loadWikiPage(title: string): Promise<WikiPage | null> {
  const params = new URLSearchParams({ action: 'parse', page: title, prop: 'text', redirects: '1', format: 'json', formatversion: '2', origin: '*' });
  const j = await memJSON<{ parse?: { title: string; text: string }; error?: unknown }>(`https://en.wikipedia.org/w/api.php?${params}`, DAY);
  if (!j.parse) return null;
  const doc = new DOMParser().parseFromString(j.parse.text, 'text/html');
  doc.querySelectorAll('style, sup, .navbar, .mw-editsection, .sortkey, [style*="display:none"], [style*="display: none"]').forEach(x => x.remove());
  doc.querySelectorAll('br').forEach(x => x.replaceWith('\n'));
  const sections: WikiSection[] = [];
  let h2 = 'Summary', h3 = '';
  for (const el of doc.querySelectorAll('h2, h3, table.wikitable')) {
    if (el.tagName === 'H2') { h2 = clean(el.textContent ?? ''); h3 = ''; continue; }
    if (el.tagName === 'H3') { h3 = clean(el.textContent ?? ''); continue; }
    if (SKIP.test(h2) || el.parentElement?.closest('table.wikitable')) continue;
    const table = el as HTMLTableElement;
    const rows = [...table.rows].map(r => [...r.cells].map(cellOf)).filter(r => r.length);
    if (rows.length < 2) continue;
    const name = h3 ? `${h2} · ${h3}` : h2;
    let s = sections.find(x => x.title === name);
    if (!s) sections.push((s = { title: name, tables: [] }));
    s.tables.push({ caption: clean(table.caption?.textContent ?? ''), rows });
  }
  return { title: j.parse.title, sections };
}
