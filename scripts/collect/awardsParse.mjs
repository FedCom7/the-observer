// Parsing of Wikipedia awards pages: the "winners and nominees" tables used by the
// Oscars, Globes, BAFTA, guild and critics pages, and the "Award: Film" lists of
// festivals and critics groups.

const unlink = s => s.replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1');
export const clean = s => unlink(
  s.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '')
    .replace(/<small>[\s\S]*?<\/small>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{(?:sort|sortname)\|([^|}]+)\|([^|}]+)[^}]*\}\}/gi, '$1 $2')
    .replace(/\{\{(?:abbr|nowrap|lang\|[a-z-]+|nobold)\|([^|}]+)[^}]*\}\}/gi, '$1')
    .replace(/\{\{(?:flagicon|flag)[^}]*\}\}/gi, '')
    .replace(/\{\{[^{}]*\}\}/g, ''),
).replace(/<[^>]+>/g, '').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&ndash;/g, '–').replace(/'''?/g, '').replace(/[‡†§*]/g, '').replace(/\s+/g, ' ').trim();

/** "[[Person]] – ''[[Film]]'' as Role" or "''[[Film]]'' – Producers" -> { film, people, role } */
export function entry(line) {
  // "Runner-up: …" (LAFCA) is a label, not part of the name
  const raw = line.replace(/^\*+\s*/, '').replace(/^'*Runner[- ]?up'*\s*:'*\s*/i, '').trim();
  const winner = /^'''/.test(raw) || raw.includes('‡');
  // Drop the bold markers first, so bold-italic titles keep their italics
  const plain = raw.replace(/'''/g, '');
  const ital = plain.match(/''((?:\[\[[^\]]*\]\]|[^'])+?)''/);
  const film = ital ? clean(ital[1]) : null;
  const txt = clean(plain);
  let people = null, role = null, song = null;
  if (film) {
    // "People – Film" may carry the title inside the name ("The Behemoth! Collective – Behemoth!")
    const dashed = ['– ', '— ', '- '].map(d => txt.lastIndexOf(d + film)).find(i => i >= 0);
    const at = txt.startsWith(film) || dashed === undefined ? txt.indexOf(film) : dashed + 2;
    const b = txt.slice(0, Math.max(0, at)).replace(/[–—-]\s*$/, '').trim();
    const a = txt.slice(at + film.length).replace(/^\s*[–—-]\s*/, '').trim();
    if (/\bfrom$/.test(b)) { song = b.replace(/\s*from$/, '').replace(/^"|"$/g, ''); people = a.replace(/^music (?:and lyrics )?by\s*/i, '') || null; }
    else if (b && !b.startsWith('(')) { people = b; const r = a.match(/^as (.+)$/); role = r ? r[1] : null; }
    else people = (b.match(/^\(([^)]+)\)/)?.[1] ?? a.replace(/,?\s*(producers?|directors?)$/i, '')) || null;
  } else people = txt;
  return { film, people: people ? people.replace(/(\s*,)+/g, ',').replace(/,\s*and/g, ' and') : null, role, song, winner, text: txt };
}

const isTv = s => /televised|stunt|television|\bTV\b|series|episode|limited|anthology|commercial|music video|variety|talk show|game show|reality|podcast|stand-up|video game|broadcast|streaming series|short form/i.test(s);

/** Pages that cover cinema and television (CCA, Globes, Spirit…): the film part only. */
export function filmSection(w) {
  const m = w.match(/\n(={2,4})[ \t]*Film[ \t]*\1[ \t]*\n/);
  if (!m) return w;
  const rest = w.slice(m.index);
  const tv = rest.search(/\n={2,4}[ \t]*Television[ \t]*={2,4}/);
  return tv < 0 ? rest : rest.slice(0, tv);
}

/** Category blocks from every wikitable of a page section: [{ category, nominees: entry[] }] */
export function nomineeTables(w) {
  const out = [];
  for (const table of w.split(/\n\{\|/).slice(1).map(t => t.split(/\n\|\}/)[0])) {
    if (!/\n\*/.test(table)) continue;
    let heads = [];
    for (const row of table.split(/\n\|-[^\n]*/)) {
      const cells = [];
      for (const part of row.split(/\n(?=[|!])/)) {
        const m = part.match(/^([|!])(.*)$/s);
        if (!m || part.startsWith('|+')) continue;
        // "| style=... | content" or "! a !! b"
        for (const c of m[2].split(/\s*(?:!!|\|\|)\s*/)) {
          const body = c.replace(/^\s*(?:(?:style|valign|width|align|class|colspan|rowspan|scope)\s*=\s*"[^"]*"\s*)+\|/i, '').replace(/^\s*(?:valign|style|width)=[^|\n]*\|/i, '');
          cells.push({ head: m[1] === '!', body });
        }
      }
      if (cells.length && cells.every(c => c.head)) { heads = cells.map(c => clean(c.body)); continue; }
      cells.forEach((c, i) => {
        const lines = c.body.split('\n');
        const first = lines.findIndex(l => /^\*/.test(l));
        if (first < 0) return;
        const pre = lines.slice(0, first).join(' ').trim();
        // DGA style: the winner sits in bold above the bullets, under a header row
        const preIsWinner = Boolean(heads[i]) && /^'''/.test(pre) && /''[^']/.test(pre.replace(/^'''/, ''));
        // Older CCA style: "{{Award category|…|Best Picture}}", then the winner in bold above the bullets
        const boldAbove = pre.match(/^\{\{Award ?category\|[^|]*\|((?:\[\[[^\]]*\]\]|[^}])*)\}\}\s*(?:<br\s*\/?>)?\s*('''[\s\S]+)$/i);
        const inCell = preIsWinner ? '' : clean(boldAbove ? boldAbove[1] : pre.replace(/\{\{Award ?category\|[^|]*\|([^}]*)\}\}/i, '$1'));
        const category = inCell || heads[i] || null;
        if (!category || isTv(category)) return;
        const nominees = lines.slice(first).filter(l => /^\*/.test(l)).map(entry).filter(e => e.film || e.people);
        if (preIsWinner) nominees.unshift({ ...entry(`* ${pre}`), winner: true });
        // Ties are two winners split by a line break
        else if (boldAbove) nominees.unshift(...boldAbove[2].split(/<br\s*\/?>/).filter(x => x.includes("''")).map(x => ({ ...entry(`* ${x}`), winner: true })).filter(e => e.film || e.people));
        // Before the ceremony every nominee is a first-level bullet and nobody is in bold
        if (nominees.length) out.push({ category, nominees });
      });
    }
  }
  return out;
}

/** "=== Best Picture ===" headings, each followed by a ranked list, the winner in bold (National Society of Film Critics). */
export function headingLists(w) {
  const out = [];
  for (const part of w.split(/\n(?====[^=])/).slice(1)) {
    const category = clean(part.match(/^===\s*(.+?)\s*===/)?.[1] ?? '');
    const nominees = part.split('\n').filter(l => /^(?:#|\d+\.\s)/.test(l))
      // Older pages number the lines by hand; a tie puts two names on one line
      .map(l => l.replace(/^(?:#+|\d+\.)\s*/, '# ').replace(/<br\s*\/?>\s*$/i, ''))
      .flatMap(l => (/\(TIE\)/.test(l) ? l.replace(/\s*'*\(TIE\)'*/, '').split(/\s\/\s/).map((x, i) => (i ? `# ${/^# '''/.test(l) && !/^'''/.test(x) ? `'''${x}` : x}` : x)) : [l]))
      // "(57)" is the count of the votes
      .map(l => { const e = entry(l.replace(/^#+\s*/, '* ').replace(/\s*\(\d+\)\s*(?=<ref|\{\{|$)/, '')); return { ...e, people: e.people?.replace(/\s*\(\d+\)$/, '') || null }; }).filter(e => e.film || e.people);
    if (category && nominees.some(n => n.winner)) out.push({ category, nominees });
  }
  return out;
}

/** "* Golden Lion: ''Film'' by Director" lines (festivals, critics groups). */
export function colonList(w, loose = false) {
  const out = [];
  const lines = w.split('\n');
  for (const [i, line] of lines.entries()) {
    // Shared festival prizes: "* Best Director:" followed by one "**" line per winner
    const head = loose && line.replace(/'''/g, '').match(/^\*(?!\*)\s*((?:\[\[[^\]]*\]\]|[^:\n]){3,90}?)\s*:\s*(?:<ref.*)?$/);
    if (head && !isTv(clean(head[1]))) {
      const shared = [];
      for (let j = i + 1; /^\*\*(?!\*)/.test(lines[j] ?? ''); j++) {
        if (/special mention/i.test(lines[j])) continue;
        const e = entry(lines[j]);
        if (e.film || e.people) shared.push({ ...e, people: e.people?.replace(/^by\s+|\s+for$/g, '') ?? null, winner: true });
      }
      if (shared.length) out.push({ category: clean(head[1]), nominees: shared });
      continue;
    }
    const m = line.replace(/'''/g, '').match(/^\*+\s*((?:\[\[[^\]]*\]\]|[^:\n]){3,90}?)\s*:\s*(.+)$/);
    if (!m) continue;
    const category = clean(m[1]);
    if ((!loose && !/award|best|prize|lion|palme|golden|silver|grand|jury|special|people's choice|film|director|actor|actress|screenplay|cinematograph|score|performance|ensemble|picture/i.test(category)) || isTv(category)) continue;
    const e = entry(`* ${m[2]}`);
    if (!e.film && !e.people) continue;
    out.push({ category, nominees: [{ ...e, people: e.people?.replace(/^by\s+|\s+for$/g, '') ?? null, winner: true }] });
  }
  return out;
}

// ---------- canonical Oscar categories ----------
export const OSCAR_CATS = [
  ['picture', 'Best Picture'], ['director', 'Director'], ['actor', 'Actor'], ['actress', 'Actress'], ['supActor', 'Supporting Actor'], ['supActress', 'Supporting Actress'],
  ['origScreenplay', 'Original Screenplay'], ['adaptScreenplay', 'Adapted Screenplay'], ['animated', 'Animated Feature'], ['international', 'International Feature'], ['documentary', 'Documentary Feature'],
  ['cinematography', 'Cinematography'], ['editing', 'Film Editing'], ['production', 'Production Design'], ['costume', 'Costume Design'], ['makeup', 'Makeup and Hairstyling'],
  ['score', 'Original Score'], ['song', 'Original Song'], ['sound', 'Sound'], ['vfx', 'Visual Effects'], ['casting', 'Casting'],
  ['docShort', 'Documentary Short'], ['liveShort', 'Live Action Short'], ['animShort', 'Animated Short'],
];

/** Which Oscar category a precursor's category speaks to (null = not tracked). */
export function oscarCat(name, award) {
  const n = name.toLowerCase();
  // Craft guilds name their categories after the kind of film ("Period Film"): the guild decides the Oscar category
  const skip = /television|series|episode|commercial|short|student|documentar|music video|game|live performance|special/;
  // The documentary awards have their own Director, Editing, Score…: they say nothing about the fiction Oscars
  // …and of its documentary prizes only the main one and the short (not "Best Music Documentary")
  if (award === 'ccda' && !/^best documentary(?: feature)?$|short documentary|documentary short/.test(n)) return null;
  // Critics Choice: the genre prizes and the ensemble are not the main categories
  if (award === 'cca' && (/comedy|action|horror|sci-?fi|thriller/.test(n) || (/ensemble/.test(n) && !/casting/.test(n)))) return null;
  // Older Globes pages head the two Best Picture columns just "Drama" and "Musical or Comedy"
  if (award === 'globes' && /^(drama|musical or comedy)$/.test(n)) return 'picture';
  if (award === 'adg') return skip.test(n) || /animat/.test(n) ? null : 'production';
  if (award === 'cdg') return skip.test(n) ? null : 'costume';
  if (award === 'asc') return skip.test(n) || /spotlight|documentar/.test(n) ? null : 'cinematography';
  if (award === 'cas') return skip.test(n) || /animat/.test(n) ? null : 'sound';
  if (award === 'mpse') return skip.test(n) || /animat|music|foreign|international|non-english/.test(n) ? null : 'sound';
  if (award === 'muahs') return skip.test(n) || /special make-?up/.test(n) && false ? null : /make-?up|hair/.test(n) ? 'makeup' : null;
  // The DGA's categories are named after the kind of film ("Feature Film"): all of them are about directing
  if (award === 'dga') return /first[- ]time|documentar|television|series|commercial|children/.test(n) ? null : /feature|motion picture|theatrical/.test(n) ? 'director' : null;
  if (/short/.test(n)) return /documentar/.test(n) ? 'docShort' : /animat/.test(n) ? 'animShort' : /live/.test(n) ? 'liveShort' : null;
  if (/student|first[- ]time|first (?:documentary )?(?:feature|screenplay)|debut|breakthrough|lifetime|honorary|tribute|career|achievement award|humanitarian|vanguard|visionary|icon|spotlight|rising|newcomer|young|youth/.test(n) && !/outstanding achievement in|achievement in (?:sound|cinemato|direct)/.test(n)) return null;
  if (/animated|animation/.test(n)) return /feature|film|picture|^best animation$/.test(n) && !/(?:effects|character|storyboard|voice|music|editorial|writing|production design|direction)/.test(n) ? 'animated' : null;
  if (/documentar|non-?fiction/.test(n)) return /series|episod/.test(n) ? null : 'documentary';
  if (/foreign|international|non-english|not in the english|language other/.test(n)) return 'international';
  if (/supporting/.test(n)) return /actress|female/.test(n) ? 'supActress' : /actor|male/.test(n) ? 'supActor' : null;
  if (/actress|female actor|by a female/.test(n)) return 'actress';
  if (/\bactor\b|male actor|by a male/.test(n)) return 'actor';
  if (/cast in a motion picture|ensemble|casting/.test(n)) return /casting/.test(n) ? 'casting' : 'picture';
  if (/adapted/.test(n)) return 'adaptScreenplay';
  if (/original screenplay|original writing/.test(n)) return 'origScreenplay';
  if (/screenplay|writing|script/.test(n)) return award === 'scripter' ? 'adaptScreenplay' : 'origScreenplay';
  if (/direct/.test(n) && !/art direct/.test(n)) return 'director';
  if (/cinematograph|photograph/.test(n)) return 'cinematography';
  if (/edit/.test(n) && !/sound edit/.test(n)) return 'editing';
  if (/production design|art direction|set decoration/.test(n)) return 'production';
  if (/costume/.test(n)) return 'costume';
  if (/make-?up|hair/.test(n)) return 'makeup';
  if (/song/.test(n)) return 'song';
  if (/score|\bmusic\b/.test(n) && !/musical/.test(n)) return 'score';
  if (/sound|mixing/.test(n)) return 'sound';
  if (/visual effects|vfx/.test(n)) return award !== 'ves' || /photoreal feature/.test(n) ? 'vfx' : null;
  if (/picture|best film|best feature|feature film|motion picture|top ten|golden lion|palme|people's choice|golden bear/.test(n)) return 'picture';
  return null;
}

/** "Award | Film | Director" tables (TIFF and some critics pages). */
export function rowTables(w) {
  const out = [];
  for (const table of w.split(/\n\{\|/).slice(1).map(t => t.split(/\n\|\}/)[0])) {
    // Cells one per line ("| a\n| b") or on one line ("| a || b")
    const rows = table.split(/\n\|-[^\n]*/).map(r => r.split(/\n(?=[|!])/).flatMap(c => c.replace(/^[|!]\s*/, '').split(/\s*(?:\|\||!!)\s*/)).map(c => c.replace(/^\s*(?:style|scope|align|rowspan|colspan)="?[^|]*\|/, '').trim()).filter(c => c && !c.startsWith('class=') && !c.startsWith('+')));
    const head = rows.find(r => r.length >= 2 && /award|category|prize/i.test(r[0]) && /film|winner|recipient/i.test(r[1]));
    if (!head) continue;
    for (const r of rows) {
      if (r === head || r.length < 2 || isTv(r[0])) continue;
      const category = clean(r[0]);
      // The film is the italic cell; the people the first plain one
      const filmCell = r.slice(1).find(c => /''/.test(c.replace(/'{3}/g, ''))) ?? r[1];
      const e = entry(`* ${filmCell}`);
      const plainCell = r.slice(1).find(c => c !== filmCell && !/^\d+$/.test(clean(c)));
      const people = plainCell ? clean(plainCell) : e.people;
      if (category && (e.film || people)) out.push({ category, nominees: [{ ...e, people, winner: true }] });
    }
  }
  return out;
}

/** Festival prizes that speak to an Oscar category (the main competition only). */
export function festivalCat(name) {
  const n = name.toLowerCase();
  if (/runner|international people|midnight|documentary|platform|short|queer|fipresci|critics|orizzonti|future|classics|immersive|lifetime|tribute/.test(n)) return null;
  if (/palme d'or|golden lion|^people's choice award$/.test(n)) return 'picture';
  // Venice calls its directing prize just "Silver Lion"
  if (/best director|^silver lion$|silver lion.*direct|mise en sc/.test(n)) return 'director';
  if (/best actress|volpi cup for best actress|interpretation.*fem/.test(n)) return 'actress';
  if (/best actor|volpi cup for best actor|interpretation.*mas/.test(n)) return 'actor';
  if (/screenplay/.test(n)) return 'origScreenplay';
  return null;
}

/** USC Scripter: one list page, a block of rows per film year ("| rowspan=5 | 2025 || winner…"). */
export function scripterRows(w, year) {
  const film = w.slice(w.indexOf('==Film'), w.indexOf('==Television') > 0 ? w.indexOf('==Television') : undefined).replace(/<ref[\s\S]*?<\/ref>|<ref[^>]*\/>/g, '');
  const rows = film.split(/\n\|-[^\n]*/);
  const out = [];
  let inYear = false;
  for (const r of rows) {
    const y = r.match(/^\s*\|\s*rowspan="?\d+"?[^|]*\|\s*(\d{4})/m);
    if (y) inYear = Number(y[1]) === year;
    if (!inYear) continue;
    const cells = r.replace(/^\s*\|\s*rowspan[^|]*\|\s*\d{4}[^|]*\|\|/m, '|').replace(/^\s*\|/, '').split('||').map(c => c.replace(/style="[^"]*"\s*\|/, '').trim());
    if (cells.length < 2) continue;
    const e = entry(`* ${cells[0]}`);
    out.push({ film: e.film, people: clean(cells[1]), role: null, song: null, winner: /'''/.test(cells[0]) || /FAEB86/.test(r) });
  }
  return out.length ? [{ category: 'Film Adaptation', nominees: out }] : [];
}

/**
 * Older pages: a bold label ('''Best Film:''', ;Best Film, ==== Best Film ====) followed by
 * bullets. The bold first bullet (or each one, on winners-only critics lists) is the winner.
 */
export function labelBlocks(w) {
  const out = [];
  let cur = null;
  for (const raw of w.split('\n')) {
    const line = raw.trim();
    const label = line.match(/^\*?\s*'{3}\s*([^'*][^']*?)\s*:?\s*'{3}\s*:?\s*$/) ?? line.match(/^;\s*(.+?)\s*:?$/) ?? line.match(/^={3,4}\s*(.+?)\s*={3,4}$/);
    if (label) { cur = { category: clean(label[1]).replace(/:$/, ''), lines: [] }; out.push(cur); continue; }
    if (!cur) continue;
    if (/^\*/.test(line)) cur.lines.push(line);
    else if (line && !/^\[\[File:|^<!--|^\{\{/.test(line)) cur = null;
  }
  return out.filter(b => b.lines.length && !isTv(b.category)).map(b => {
    const nominees = b.lines.map(entry);
    // Winners-only lists (critics): the first-level entries, or every entry when they are all at the same level
    if (!nominees.some(n => n.winner)) {
      const top = b.lines.some(l => /^\*(?!\*)/.test(l));
      b.lines.forEach((l, i) => { if (!top || /^\*(?!\*)/.test(l)) nominees[i].winner = true; });
    }
    return { category: b.category, nominees: nominees.filter(e => e.film || e.people) };
  });
}
