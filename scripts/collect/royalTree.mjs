// The family tree of the sovereigns of England, Great Britain and the United Kingdom from Alfred the Great:
// every sovereign, their marriages and children, and whoever carries the line from one house to the next.
// Parents, marriages and dates from Wikidata (CC0); reigns and houses are fixed facts, written here.
import { readFile } from 'node:fs/promises';
import { get } from './lib.mjs';

const FILE = new URL('../../public/data/royal-tree.json', import.meta.url);
const FRESH = 7 * 86400e3;

/** Wikidata id, name, reign, house. Edward the Elder and Alfred ruled the Anglo-Saxons; Æthelstan was the first king of all England. */
const SOVEREIGNS = [
  ['Q83476', 'Alfred the Great', '871–899', 'Wessex'], ['Q187114', 'Edward the Elder', '899–924', 'Wessex'], ['Q170017', 'Æthelstan', '924–939', 'Wessex'], ['Q190166', 'Edmund I', '939–946', 'Wessex'],
  ['Q191767', 'Eadred', '946–955', 'Wessex'], ['Q191203', 'Eadwig', '955–959', 'Wessex'], ['Q192925', 'Edgar the Peaceful', '959–975', 'Wessex'], ['Q192920', 'Edward the Martyr', '975–978', 'Wessex'],
  ['Q183499', 'Æthelred the Unready', '978–1013, 1014–1016', 'Wessex'], ['Q188684', 'Edmund Ironside', '1016', 'Wessex'], ['Q130005', 'Edward the Confessor', '1042–1066', 'Wessex'],
  ['Q181896', 'Sweyn Forkbeard', '1013–1014', 'Denmark'], ['Q134128', 'Cnut the Great', '1016–1035', 'Denmark'], ['Q188627', 'Harold Harefoot', '1035–1040', 'Denmark'], ['Q190091', 'Harthacnut', '1040–1042', 'Denmark'],
  ['Q159597', 'Harold Godwinson', '1066', 'Godwin'],
  ['Q37594', 'William I', '1066–1087', 'Normandy'], ['Q102005', 'William II', '1087–1100', 'Normandy'], ['Q101384', 'Henry I', '1100–1135', 'Normandy'], ['Q60849', 'Stephen', '1135–1154', 'Blois'],
  ['Q102140', 'Henry II', '1154–1189', 'Plantagenet'], ['Q42305', 'Richard I', '1189–1199', 'Plantagenet'], ['Q129308', 'John', '1199–1216', 'Plantagenet'], ['Q160311', 'Henry III', '1216–1272', 'Plantagenet'],
  ['Q57798', 'Edward I', '1272–1307', 'Plantagenet'], ['Q5236', 'Edward II', '1307–1327', 'Plantagenet'], ['Q129247', 'Edward III', '1327–1377', 'Plantagenet'], ['Q81000', 'Richard II', '1377–1399', 'Plantagenet'],
  ['Q161866', 'Henry IV', '1399–1413', 'Lancaster'], ['Q131581', 'Henry V', '1413–1422', 'Lancaster'], ['Q160337', 'Henry VI', '1422–1461, 1470–1471', 'Lancaster'],
  ['Q160341', 'Edward IV', '1461–1470, 1471–1483', 'York'], ['Q170470', 'Edward V', '1483', 'York'], ['Q133028', 'Richard III', '1483–1485', 'York'],
  ['Q675493', 'Henry VII', '1485–1509', 'Tudor'], ['Q38370', 'Henry VIII', '1509–1547', 'Tudor'], ['Q83229', 'Edward VI', '1547–1553', 'Tudor'], ['Q162356', 'Lady Jane Grey', '1553', 'Tudor'], ['Q82674', 'Mary I', '1553–1558', 'Tudor'], ['Q7207', 'Elizabeth I', '1558–1603', 'Tudor'],
  ['Q79972', 'James I', '1603–1625', 'Stuart'], ['Q81506', 'Charles I', '1625–1649', 'Stuart'], ['Q122553', 'Charles II', '1660–1685', 'Stuart'], ['Q126188', 'James II', '1685–1688', 'Stuart'], ['Q130812', 'Mary II', '1689–1694', 'Stuart'], ['Q129987', 'William III', '1689–1702', 'Stuart'], ['Q119702', 'Anne', '1702–1714', 'Stuart'],
  ['Q130805', 'George I', '1714–1727', 'Hanover'], ['Q131981', 'George II', '1727–1760', 'Hanover'], ['Q127318', 'George III', '1760–1820', 'Hanover'], ['Q130586', 'George IV', '1820–1830', 'Hanover'], ['Q130822', 'William IV', '1830–1837', 'Hanover'], ['Q9439', 'Victoria', '1837–1901', 'Hanover'],
  ['Q20875', 'Edward VII', '1901–1910', 'Saxe-Coburg and Gotha'], ['Q269412', 'George V', '1910–1936', 'Windsor'], ['Q590227', 'Edward VIII', '1936', 'Windsor'], ['Q280856', 'George VI', '1936–1952', 'Windsor'], ['Q9682', 'Elizabeth II', '1952–2022', 'Windsor'], ['Q43274', 'Charles III', '2022–', 'Windsor'],
];
const REIGN = new Map(SOVEREIGNS.map(([id, name, reign, house]) => [id, { name, reign, house }]));
/** Not sovereigns, but the tree needs them: the wife who joined the old English line to the Normans, and the late Queen's husband. */
const ALSO = ['Matilda of Scotland', 'Prince Philip, Duke of Edinburgh'];
/** Two parents both descend from a sovereign: the one the claim came through. */
const THROUGH = { Q79972: 'P25' };
/** Wikidata lists as husbands and wives some mistresses and doubtful or void marriages. */
const NOT_MARRIED = /^(Hannah Lightfoot|Frances Villiers|Elizabeth Lamb|Dorothea Jordan|Maria Fitzherbert|Eleanor Talbot|Sigrid the Haughty|Świętosława|Christine Barclay)/;
/** Children claimed for a sovereign without good evidence, or filed under the wrong parent. */
const NOT_CHILD = /^(Haakon the Good|Jacob Kettler|Catherine Carey|Ethelreda Malte|Richard Edwardes|Thomas Stukley|Henry Carey|Morgan$|Hugh of Wells|Matilda of Barking|Nicholas Lytlington|James de la Cloche|Cecelia FitzRoy|Richard Maudelyn|Richard Plantagenet$|Edward de Wigmore|Roland de Velville|George Lamb|Georgiana Augusta|George Seymour Crole|Emma Anne Finucane|François-Louis|William Henry Courtnay|Mary Crofts|Richard of Wallingford|Isabella la Blanche|Euphemia of England|Mabel of England|Alberta$|Charles Darnley|James Darnley|Edith of Polesworth|Gundred|William, Constable|Ælfwine Haroldsson)/;
const WRONG = { Q131981: /^Princess Augusta/, Q127318: /^Princess Charlotte Augusta/ };
/** Born outside marriage, which Wikidata does not say because a parent is missing. */
const OUTSIDE = /^(John of Gloucester|Sibyl of Falaise|Adam FitzRoy)/;
const UNNAMED = /\(\?\)|unknown|unnamed|stillborn|miscarried|^child|^(?:second|third) |daughter /i;

const API = 'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&languages=en&sitefilter=enwiki&props=labels%7Cclaims%7Csitelinks&ids=';
const claims = (e, p) => { const all = (e?.claims?.[p] ?? []).filter(c => c.rank !== 'deprecated' && c.mainsnak.datavalue); const best = all.filter(c => c.rank === 'preferred'); return p === 'P40' || p === 'P26' || !best.length ? all : best; };
const ids = (e, p) => claims(e, p).map(c => c.mainsnak.datavalue.value.id);
const yearOf = v => (v && v.precision >= 9 ? Number(v.time.slice(1, 5)) : null);
const label = e => e.labels?.en?.value ?? '';
/** "1066", "c. 1003", null when only the century or the decade is known */
function when(e, p) {
  const c = claims(e, p).find(x => yearOf(x.mainsnak.datavalue.value));
  if (!c) return null;
  const y = yearOf(c.mainsnak.datavalue.value);
  return c.qualifiers?.P1480?.some(q => q.datavalue?.value.id === 'Q5727902') ? `c. ${y}` : String(y);
}
/** "John of Gaunt" stays, "Elizabeth I of England" and "Princess Amelia of the United Kingdom" lose the country */
const tidy = n => n.replace(/ of (?:England|Great Britain|the United Kingdom)(?=$|,)/, '').replace(/, (?:son|wife) of .*$/, '');

export async function collectRoyalTree() {
  let prev = null;
  try { prev = JSON.parse(await readFile(FILE, 'utf8')); } catch { /* first run */ }
  if (prev && Date.now() - Date.parse(prev.updated) < FRESH && !process.env.ROYAL_FORCE) return prev;

  const E = new Map();
  const load = async list => {
    const want = [...new Set(list)].filter(x => x && !E.has(x));
    for (let i = 0; i < want.length; i += 50) for (const [k, e] of Object.entries((await get(API + want.slice(i, i + 50).join('%7C'), { json: true })).entities)) E.set(k, e);
  };
  await load(SOVEREIGNS.map(s => s[0]));
  const kings = SOVEREIGNS.map(s => E.get(s[0]));
  await load(kings.flatMap(e => [...ids(e, 'P26'), ...ids(e, 'P40'), ...ids(e, 'P22'), ...ids(e, 'P25')]));
  const also = ALSO.map(n => [...E].find(([, e]) => label(e) === n || e.sitelinks?.enwiki?.title === n)?.[0]).filter(Boolean);

  // From each sovereign up to the nearest ancestor who reigned: who carried the line
  const parent = {};
  for (const id of [...REIGN.keys(), ...also]) {
    let paths = [[id]];
    for (let step = 0; step < 6 && paths.length && !parent[id]; step++) {
      await load(paths.flatMap(p => ['P22', 'P25'].flatMap(x => ids(E.get(p.at(-1)), x))));
      const next = [];
      for (const p of paths) {
        const at = p.at(-1), sides = p.length === 1 && THROUGH[id] ? [THROUGH[id]] : ['P22', 'P25'];
        for (const up of sides.flatMap(x => ids(E.get(at), x))) next.push([...p, up]);
      }
      const hit = next.find(p => REIGN.has(p.at(-1)) && p.at(-1) !== id);
      if (hit) for (let i = 0; i < hit.length - 1; i++) parent[hit[i]] ??= hit[i + 1];
      paths = next;
    }
  }

  // Everybody's household: marriages, children, children outside marriage
  const people = {}, kids = {};
  const add = id => {
    const e = E.get(id);
    if (people[id] || !e) return;
    const r = REIGN.get(id), img = claims(e, 'P18')[0]?.mainsnak.datavalue.value;
    people[id] = { name: r?.name ?? tidy(label(e).replace(/ \(.*\)$/, '')), born: when(e, 'P569'), died: when(e, 'P570'), page: e.sitelinks?.enwiki?.title ?? null, ...(r ? { reign: r.reign, house: r.house } : {}), ...(img ? { img } : {}) };
  };
  const wed = e => claims(e, 'P26').filter(c => !NOT_MARRIED.test(label(E.get(c.mainsnak.datavalue.value.id) ?? {}))).map(c => {
    const id = c.mainsnak.datavalue.value.id, q = k => yearOf(c.qualifiers?.[k]?.[0]?.datavalue?.value), s = E.get(id);
    const page = s.sitelinks?.enwiki?.title;
    // The article's title tells apart "Henry V" the emperor from the king
    return { id, name: REIGN.get(id)?.name ?? tidy((page ?? label(s)).replace(/ \(.*\)$/, '')), born: when(s, 'P569'), died: when(s, 'P570'), page: s.sitelinks?.enwiki?.title ?? null, from: q('P580') };
  }).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i).sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
  const house = async (id, { all = true } = {}) => {
    const e = E.get(id);
    await load([...ids(e, 'P26'), ...ids(e, 'P40')]);
    add(id);
    const spouses = wed(e), mine = new Set(spouses.map(s => s.id));
    people[id].spouses = spouses;
    if (!all) return [];
    const out = [];
    for (const k of new Set(ids(e, 'P40'))) {
      const c = E.get(k), n = label(c);
      if (!n || UNNAMED.test(n) || NOT_CHILD.test(n) || WRONG[id]?.test(n)) continue;
      const page = Boolean(c.sitelinks?.enwiki), dated = when(c, 'P569') || when(c, 'P570');
      const other = [...ids(c, 'P22'), ...ids(c, 'P25')].filter(x => x !== id);
      const inside = other.some(x => mine.has(x)) || (!other.length && !/Fitz/i.test(n) && mine.size > 0 && page);
      if (!page && (!inside || !dated)) continue;
      add(k);
      if ((!inside && REIGN.get(id)?.house !== 'Denmark') || OUTSIDE.test(n)) people[k].outside = true;
      out.push(k);
    }
    return out;
  };
  const carriers = new Set(Object.keys(parent));
  for (const id of new Set([...REIGN.keys(), ...carriers])) kids[id] = await house(id, { all: REIGN.has(id) });
  for (const [k, p] of Object.entries(parent)) { add(k); delete people[k].outside; if (!kids[p].includes(k)) kids[p].push(k); }

  // The Windsors down to today: the grandchildren of George V, and every descendant of George VI
  const walk = async (id, depth) => { if (!depth) return; for (const k of kids[id] ??= await house(id)) await walk(k, depth - 1); };
  await walk('Q269412', 2);
  await walk('Q280856', 5);
  // The newest babies may be missing there: The Observer's own list of the family has them
  try {
    const family = JSON.parse(await readFile(new URL('../../public/data/royal.json', import.meta.url), 'utf8')).family ?? [], path = [];
    const known = x => Object.keys(people).find(k => x.page && people[k].page === x.page) ?? Object.keys(people).find(k => people[k].name === x.name && people[k].born === x.years.match(/\d{4}/)?.[0]);
    for (const x of family) {
      let id = x.depth ? known(x) : 'Q9682';
      const up = path[x.depth - 1];
      if (!id) { id = `family:${x.name}`; people[id] = { name: x.name, born: x.years.match(/\d{4}/)?.[0] ?? null, died: null, page: x.page }; }
      if (up && !(kids[up] ??= []).includes(id)) kids[up].push(id);
      if (x.depth && !REIGN.has(id)) people[id].name = x.name;
      if (x.spouses) people[id].spouses = x.spouses.map(m => { const s = people[id].spouses?.find(y => y.from === m.from); return { ...s, name: m.name, from: m.from }; });
      if (x.line) people[id].line = x.line;
      path[x.depth] = id;
    }
  } catch { /* without it the tree stops where Wikidata does */ }

  // A child belongs to one place in the tree; cousins who married are joined by a line
  for (const [k, p] of Object.entries(parent)) for (const q of Object.keys(kids)) if (q !== p) kids[q] = kids[q].filter(x => x !== k);
  const order = id => Number(people[id].born?.match(/\d+/)?.[0] ?? people[id].died?.match(/\d+/)?.[0] ?? 9999);
  for (const k of Object.keys(kids)) { kids[k] = [...new Set(kids[k])].sort((a, b) => order(a) - order(b)); if (!kids[k].length) delete kids[k]; }
  const n = Object.keys(people).length;
  if (n < 250 || SOVEREIGNS.some(([id]) => !people[id])) throw new Error(`royal tree: only ${n} people`);
  return { updated: new Date().toISOString(), roots: [...REIGN.keys()].filter(id => !parent[id]), carriers: Object.keys(parent).filter(id => !REIGN.has(id)), people, kids };
}
