// The royal family tree from Alfred the Great to today (royal-tree.json, collector royalTree.mjs).
// One row per generation. Sovereigns and whoever carries the line have a box of their own, the other
// children share one under their parent. The line that leads to the present runs straight down the middle.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Rank, Src, ink3 } from '../components/cards';
import { getJSON } from '../core/fetcher';
import { HOUSE_INK } from './royalHouses';

interface Spouse { id?: string; name: string; born?: string | null; died?: string | null; page?: string | null; from: number | null }
interface Person { name: string; born: string | null; died: string | null; page: string | null; img?: string; reign?: string; house?: string; outside?: boolean; line?: number; spouses?: Spouse[] }
interface TreeFile { updated: string; roots: string[]; carriers: string[]; people: Record<string, Person>; kids: Record<string, string[]> }

const W = 184, GAPX = 16, GAPY = 38, STEP = W + GAPX;
/** The four families that met in 1066: their row, so that husbands and wives stand on the same line. */
const ROOT_ROW: Record<string, number> = { 'Alfred the Great': 0, 'Sweyn Forkbeard': 3, 'Harold Godwinson': 5, 'William I': 7 };
const NOTE: Record<string, string> = {
  'Alfred the Great': 'King of the Anglo-Saxons', Æthelstan: 'First king of all England, 927',
  'Harold Godwinson': 'Brother-in-law of Edward the Confessor; killed at Hastings', 'William I': 'The Conqueror; great-nephew of Emma of Normandy',
  'Edward, the Black Prince': 'Heir who died before his father', 'Empress Matilda': 'Claimed the crown against Stephen', 'Lady Jane Grey': 'Nine days; not always counted',
  'Mary, Queen of Scots': 'Beheaded in 1587', 'Sophia of Hanover': 'Heir by the Act of Settlement, 1701', 'Edward VIII': 'Abdicated', 'Charles I': 'Executed; republic until 1660', 'James II': 'Deposed in 1688',
};
const lived = (p: { born?: string | null; died?: string | null }) => (p.born && p.died ? `${p.born}–${p.died}` : p.born ? `b. ${p.born}` : p.died ? `d. ${p.died}` : '');
const portrait = (img: string) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(img)}?width=120`;
const wiki = (page: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, '_'))}`;

interface Box { key: string; id?: string; group?: string[]; row: number; x: number; h: number; parent?: string }
interface Branch { boxes: Box[]; left: number[]; right: number[] }

function plan(t: TreeFile) {
  const { people: P, kids: K } = t;
  const parent: Record<string, string> = {};
  for (const [p, list] of Object.entries(K)) for (const k of list) parent[k] = p;
  // Brought up in one branch and married into another: they need their own box, for the dashed line
  const couples: [string, string][] = [];
  for (const [id, p] of Object.entries(P)) for (const s of p.spouses ?? []) if (s.id && P[s.id] && !couples.some(c => c.includes(id) && c.includes(s.id!))) couples.push([id, s.id]);
  const own = new Set([...t.roots, ...t.carriers, ...Object.keys(K), ...couples.flat(), ...Object.keys(P).filter(k => P[k].reign || P[k].line === 1 || P[k].line === 2)]);
  const heir = Object.keys(P).find(k => P[k].line === 2) ?? Object.keys(P).find(k => P[k].reign?.endsWith('–'));
  const main = new Set<string>();
  const climb = (x?: string) => { for (let at = x; at; at = parent[at]) main.add(at); };
  climb(heir);
  climb(Object.keys(P).find(k => P[k].name === 'Matilda of Scotland'));

  const height = (id: string) => { const p = P[id], note = NOTE[p.name]; return (p.reign ? 17 : 15) + 18 + (p.reign ? 15 : 0) + 15 + (p.spouses?.length ?? 0) * 15 + (note ? Math.ceil(note.length / 30) * 14 : 0); };
  const groupHeight = (g: string[]) => 15 + g.length * 15 + (g.some(k => P[k].outside) ? 17 : 0) + (g.some(k => !P[k].outside) ? 17 : 0);

  const shift = (b: Branch, dx: number): Branch => ({ boxes: b.boxes.map(x => ({ ...x, x: x.x + dx })), left: b.left.map(v => v + dx), right: b.right.map(v => v + dx) });
  const merge = (a: Branch, b: Branch): Branch => {
    // slice, not spread: rows without boxes must stay holes
    const left = a.left.slice(), right = a.right.slice();
    b.left.forEach((v, r) => { left[r] = Math.min(left[r] ?? Infinity, v); }); b.right.forEach((v, r) => { right[r] = Math.max(right[r] ?? -Infinity, v); });
    return { boxes: [...a.boxes, ...b.boxes], left, right };
  };
  /** As close as the rows they share allow, to the right (or the left) of what is already there */
  const beside = (a: Branch, b: Branch, side: 1 | -1) => {
    let d = -Infinity;
    b.left.forEach((_, r) => { if (a.left[r] === undefined) return; d = Math.max(d, side > 0 ? a.right[r] - b.left[r] + STEP : b.right[r] - a.left[r] + STEP); });
    return merge(a, shift(b, side * (d === -Infinity ? 0 : d)));
  };
  const one = (box: Box): Branch => { const left: number[] = [], right: number[] = []; left[box.row] = right[box.row] = box.x; return { boxes: [box], left, right }; };
  const xOf = (b: Branch, key: string) => b.boxes.find(x => x.key === key)!.x;

  const grow = (id: string, row: number): Branch => {
    const list = K[id] ?? [], nodes = list.filter(k => own.has(k)), rest = list.filter(k => !own.has(k));
    const me: Box = { key: id, id, row, x: 0, h: height(id), parent: parent[id] };
    const group = rest.length ? one({ key: `${id}+`, group: [...rest.filter(k => !P[k].outside), ...rest.filter(k => P[k].outside)], row: row + 1, x: 0, h: groupHeight(rest), parent: id }) : null;
    const at = nodes.findIndex(k => main.has(k));
    if (at >= 0) {
      // The main line goes straight down, the older on its left and the younger on its right,
      // unless the other side keeps them closer to it
      let b = shift(grow(nodes[at], row + 1), 0);
      b = shift(b, -xOf(b, nodes[at]));
      const before = nodes.slice(0, at).reverse(), after = nodes.slice(at + 1);
      if (group && before.length <= after.length) b = beside(b, group, -1);
      const reach = (x: Branch) => Math.max(...x.boxes.map(y => Math.abs(y.x)));
      const put = (k: string, side: 1 | -1) => { const g = grow(k, row + 1), here = beside(b, g, side), there = beside(b, g, side > 0 ? -1 : 1); b = reach(there) <= reach(here) - STEP ? there : here; };
      before.forEach(k => put(k, -1));
      if (group && before.length > after.length) b = beside(b, group, 1);
      after.forEach(k => put(k, 1));
      return merge(b, one(me));
    }
    const parts = [...nodes.map(k => grow(k, row + 1)), ...(group ? [group] : [])];
    if (!parts.length) return one(me);
    const b = parts.slice(1).reduce((a, x) => beside(a, x, 1), parts[0]);
    const xs = (nodes.length ? nodes : [`${id}+`]).map(k => xOf(b, k));
    return merge(b, one({ ...me, x: (Math.min(...xs) + Math.max(...xs)) / 2 }));
  };
  const root = (n: string) => t.roots.find(r => P[r].name === n)!;
  let all = grow(root('William I'), ROOT_ROW['William I']);
  all = beside(all, grow(root('Alfred the Great'), 0), -1);
  all = beside(all, grow(root('Harold Godwinson'), ROOT_ROW['Harold Godwinson']), 1);
  all = beside(all, grow(root('Sweyn Forkbeard'), ROOT_ROW['Sweyn Forkbeard']), -1);

  const min = Math.min(...all.boxes.map(b => b.x)), rows = Math.max(...all.boxes.map(b => b.row)) + 1;
  const tall = Array.from({ length: rows }, (_, r) => Math.max(0, ...all.boxes.filter(b => b.row === r).map(b => b.h)));
  const top = tall.reduce<number[]>((a, h, r) => [...a, a[r] + h + GAPY], [10]);
  const boxes = all.boxes.map(b => ({ ...b, x: b.x - min + 10, y: top[b.row] }));
  return { boxes, byKey: new Map(boxes.map(b => [b.key, b])), couples, parent, main, width: Math.max(...boxes.map(b => b.x)) + W + 10, height: top[rows] - GAPY + 10 };
}

export function RoyalTreeScreen() {
  const [t, setT] = useState<TreeFile | null>(null), [failed, setFailed] = useState(false);
  const [sel, setSel] = useState<string | null>(null), [scale, setScale] = useState(1), [find, setFind] = useState('');
  const view = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  useEffect(() => { let on = true; getJSON<TreeFile>(`${import.meta.env.BASE_URL}data/royal-tree.json`, 6 * 60 * 60e3).then(x => on && setT(x)).catch(() => on && setFailed(true)); return () => { on = false; }; }, []);
  const L = useMemo(() => (t ? plan(t) : null), [t]);
  const boxOf = (id: string) => L?.byKey.get(id) ?? L?.boxes.find(b => b.group?.includes(id));
  const centre = (x: number, s = scale, smooth = false) => view.current?.scrollTo({ left: x * s - view.current.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' });
  // It opens on Alfred; where there is room, on him and on the Normans further down
  const xOf = (name: string) => (L && t ? L.byKey.get(t.roots.find(k => t.people[k].name === name)!)!.x + W / 2 : 0);
  useEffect(() => { if (L && view.current) centre(view.current.clientWidth < 900 ? xOf('Alfred the Great') : (xOf('Alfred the Great') + xOf('William I')) / 2, 1); }, [L]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t || !L) return <section className="ocard" data-full><p className="dek">{failed ? 'The family tree could not be loaded.' : 'Loading…'}</p></section>;
  const P = t.people;

  const zoom = (s: number) => { const v = view.current!, mid = (v.scrollLeft + v.clientWidth / 2) / scale; setScale(s); requestAnimationFrame(() => centre(mid, s)); };
  const go = (id: string, open = true) => {
    const b = boxOf(id);
    if (open) setSel(id);
    if (!b || !view.current) return;
    centre(b.x + W / 2, scale, true);
    // On a phone the card covers the lower half: the box goes to the top
    document.getElementById(`rt-${b.key}`)?.scrollIntoView({ block: window.innerWidth < 690 ? 'start' : 'center', inline: 'center', behavior: 'smooth' });
  };
  const sovereigns = Object.entries(P).filter(([, p]) => p.reign).sort((a, b) => parseInt(a[1].reign!) - parseInt(b[1].reign!));
  const houses = [...new Set(sovereigns.map(([, p]) => p.house!))];
  const names = Object.entries(P).map(([id, p]) => ({ id, text: `${p.name}${lived(p) ? ` (${lived(p)})` : ''}` }));
  const search = (v: string) => { setFind(v); const hit = names.find(n => n.text === v); if (hit) { go(hit.id); setFind(''); } };
  const ink = (p: Person) => (p.house ? HOUSE_INK[p.house] : 'var(--o-line)');
  const line = (p: Person) => p.line ? <small className="rt-line" title="Place in the line of succession">{p.line}</small> : null;
  const one = sel ? P[sel] : null;
  const Name = ({ id, name }: { id?: string; name: string }) => id && P[id] ? <button className="rt-link" onClick={() => go(id)}>{name}</button> : <>{name}</>;
  const perHouse = houses.map(h => ({ h, n: sovereigns.filter(([, p]) => p.house === h).length }));
  const most = Object.entries(t.kids).filter(([id]) => P[id].reign).map(([id, k]) => ({ id, all: k.length, out: k.filter(x => P[x].outside).length })).sort((a, b) => b.all - a.all).slice(0, 10);

  return (
    <>
      <section className="ocard rt" data-full>
        <h2>The royal family tree</h2>
        <p className="dek">From Alfred the Great to Prince George: {sovereigns.length} sovereigns, {Object.keys(P).length} people, every marriage and every child known by name. One row is one generation; the thicker line is the descent of today’s King, a dashed line joins two cousins, or two families, who married. Choose a person for the details.</p>
        <div className="rt-bar">
          <div role="group" aria-label="Go to a house">{houses.map(h => <button key={h} className="btn" onClick={() => go(sovereigns.find(([, p]) => p.house === h)![0], false)}><i style={{ background: HOUSE_INK[h] }} />{h}</button>)}</div>
          <div className="rt-tools">
            <input type="search" list="rt-names" placeholder="Find a person" aria-label="Find a person" value={find} onChange={e => search(e.target.value)} />
            <datalist id="rt-names">{names.map(n => <option key={n.id} value={n.text} />)}</datalist>
            <button className="btn" aria-label="Smaller" onClick={() => zoom(Math.max(0.3, scale - 0.15))}>−</button>
            <button className="btn" aria-label="Larger" onClick={() => zoom(Math.min(1.45, scale + 0.15))}>+</button>
            <button className="btn" onClick={() => zoom(Math.max(0.2, Math.min(1, view.current!.clientWidth / L.width)))}>Whole width</button>
          </div>
        </div>
        <div className="rt-view" ref={view}
          onPointerDown={e => { if (e.pointerType === 'mouse' && e.button === 0) drag.current = { x: e.clientX, y: e.clientY, moved: false }; }}
          onPointerMove={e => { const d = drag.current; if (!d || !view.current) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.abs(dx) + Math.abs(dy) < 6) return; d.moved = true; view.current.scrollLeft -= dx; d.x = e.clientX; d.y = e.clientY; }}
          onPointerUp={() => { const d = drag.current; drag.current = d?.moved ? d : null; setTimeout(() => { drag.current = null; }); }} onPointerLeave={() => { drag.current = null; }}
          onClickCapture={e => { if (drag.current?.moved) { e.stopPropagation(); e.preventDefault(); } }}>
          <div style={{ width: L.width * scale, height: L.height * scale, margin: '0 auto' }}>
            <div style={{ position: 'relative', width: L.width, height: L.height, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
              <svg width={L.width} height={L.height} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
                {[...L.boxes].sort((a, b) => Number(L.main.has(a.key)) - Number(L.main.has(b.key))).map(b => {
                  const up = b.parent && L.byKey.get(b.parent); if (!up) return null;
                  const x1 = up.x + W / 2, x2 = b.x + W / 2, mid = b.y - GAPY / 2, strong = L.main.has(b.key);
                  return <path key={b.key} d={`M${x1} ${up.y + up.h}V${mid}H${x2}V${b.y}`} fill="none" stroke={strong ? HOUSE_INK.Windsor : 'var(--o-ink3)'} strokeWidth={strong ? 3 : 1.2} opacity={strong ? 1 : 0.65} />;
                })}
                {L.couples.map(([a, b]) => { const p = L.byKey.get(a), q = L.byKey.get(b); if (!p || !q) return null; const [l, r] = p.x < q.x ? [p, q] : [q, p], y1 = l.y + 16, y2 = r.y + 16; return <path key={a + b} d={`M${l.x + W} ${y1}C${l.x + W + 30} ${y1} ${r.x - 30} ${y2} ${r.x} ${y2}`} fill="none" stroke="var(--o-s2)" strokeWidth={2} strokeDasharray="5 4" />; })}
              </svg>
              {L.boxes.map(b => b.id ? (() => { const p = P[b.id]; return (
                <button key={b.key} id={`rt-${b.key}`} className="rt-box" aria-pressed={sel === b.id} onClick={() => (window.innerWidth < 690 ? go(b.id!) : setSel(b.id!))} style={{ left: b.x, top: b.y, width: W, height: b.h, borderColor: ink(p), borderWidth: p.reign ? 2 : 1, background: p.reign ? `color-mix(in srgb, ${ink(p)} 14%, var(--o-card))` : 'var(--o-card)' }}>
                  {p.reign && p.img && <img src={portrait(p.img)} alt="" loading="lazy" draggable={false} />}
                  <b title={p.name}>{p.name}{line(p)}</b>
                  {p.reign && <span className="rt-reign">Reigned {p.reign.replace(/–$/, '–today')}</span>}
                  <span>{lived(p)}</span>
                  {p.spouses?.map(s => <span key={s.name} title={s.name}>∞ {s.name}{s.from ? `, ${s.from}` : ''}</span>)}
                  {NOTE[p.name] && <em>{NOTE[p.name]}</em>}
                </button>); })() : (
                <div key={b.key} id={`rt-${b.key}`} className="rt-box rt-group" style={{ left: b.x, top: b.y, width: W, height: b.h }}>
                  {b.group!.map((k, i) => { const p = P[k], first = i === 0 || Boolean(P[b.group![i - 1]].outside) !== Boolean(p.outside); return <div key={k}>
                    {first && <small className="rt-head">{p.outside ? 'Outside marriage' : (t.kids[b.parent!]?.length === b.group!.length ? 'Children' : 'Other children')}</small>}
                    <button className="rt-row" aria-pressed={sel === k} title={`${p.name} ${lived(p)}`} onClick={() => setSel(k)}><span>{p.name}{line(p)}</span><small>{p.born && p.died ? `${p.born.replace('c. ', '')}–${p.died.replace('c. ', '').slice(p.died.replace('c. ', '').slice(0, 2) === p.born.replace('c. ', '').slice(0, 2) ? 2 : 0)}` : lived(p)}</small></button>
                  </div>; })}
                </div>))}
            </div>
          </div>
        </div>
        {one && sel && <aside className="rt-card" aria-label={one.name}>
          <button className="rt-close" aria-label="Close" onClick={() => setSel(null)}>×</button>
          {one.img && <img src={portrait(one.img)} alt="" />}
          <div>
            <b style={{ fontSize: 16 }}>{one.name}</b>
            <div style={ink3}>{[lived(one), one.reign && `reigned ${one.reign.replace(/–$/, '–today')}`, one.house && `House of ${one.house}`, one.line && `number ${one.line} in the line of succession`, one.outside && 'born outside marriage'].filter(Boolean).join(' · ')}</div>
            {L.parent[sel] && <div>Child of <Name id={L.parent[sel]} name={P[L.parent[sel]].name} /></div>}
            {one.spouses && one.spouses.length > 0 && <div>Married {one.spouses.map((s, i) => <span key={s.name}>{i ? '; ' : ''}<Name id={s.id} name={s.name} />{s.from ? ` in ${s.from}` : ''}{lived(s) ? <small style={{ ...ink3, whiteSpace: 'nowrap' }}> ({lived(s)})</small> : ''}</span>)}</div>}
            {t.kids[sel] && <div>{t.kids[sel].length === 1 ? 'Child' : `${t.kids[sel].length} children`}: {t.kids[sel].map((k, i) => <span key={k}>{i ? ', ' : ''}<Name id={k} name={P[k].name} /></span>)}</div>}
            {one.page && <a href={wiki(one.page)} target="_blank" rel="noreferrer">Wikipedia →</a>}
          </div>
        </aside>}
        <Src>Parents, marriages, dates and portraits: Wikidata and Wikimedia Commons, read again every week. “c.” marks uncertain years. Children who died unnamed are left out, and so are those only attributed to a king. Of whoever links two sovereigns without reigning, only the child in the line is shown.</Src>
      </section>
      <section className="ocard"><h2>Sovereigns by house</h2><Rank first="160px" rows={perHouse.map(x => ({ k: x.h, label: x.h, v: x.n, color: HOUSE_INK[x.h] }))} /></section>
      <section className="ocard"><h2>The largest families</h2><Rank first="160px" last="96px" rows={most.map(x => ({ k: x.id, label: P[x.id].name, v: x.all, color: HOUSE_INK[P[x.id].house!], text: <>{x.all}{x.out > 0 && <small style={{ ...ink3, fontWeight: 400 }}> {x.out} outside</small>}</> }))} /><Src>Children known by name; “outside” means born outside marriage</Src></section>
    </>
  );
}
