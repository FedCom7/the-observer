// The Home of a section, in the order of the moment: the same cards all year, but the ones that count
// in this phase open the page and the ones that can wait go down. Nothing is ever taken away.
import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { useFocusLine } from './focusLine';
import { SeasonStrip } from './charts';
import { HomeTop } from './cards';
import { PASSION } from '../core/passions';
import { usePhase } from '../core/focus';
import type { PhaseNow } from '../core/phases';
import { useData } from '../core/store';
import type { PassionId } from '../core/types';

type Props = { children?: ReactNode; head?: ReactNode; to?: string; label?: string; className?: string; 'data-full'?: unknown };
type El = ReactElement<Props>;
interface Card { el: El; key: string; tab: string; title: string }

const text = (n: ReactNode): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(text).join('') : isValidElement<Props>(n) ? text(n.props.children) : '');
/** The title of a card: the element with the tab it opens */
function headOf(n: ReactNode): El | null {
  if (Array.isArray(n)) { for (const x of n) { const h = headOf(x); if (h) return h; } return null; }
  if (!isValidElement<Props>(n)) return null;
  return n.props.to && n.props.label ? n : headOf(n.props.head) ?? headOf(n.props.children);
}

/** Every card of the page, out of the fragments; a fragment's key names the cards in it. */
function cards(children: ReactNode, path = '', name = ''): Card[] {
  return Children.toArray(children).flatMap(c => {
    if (!isValidElement<Props>(c)) return [];
    const el = c as El, k = String(el.key ?? ''), own = /^\.\$(.+)$/.exec(k)?.[1] ?? '', id = `${path}${k}`;
    if (el.type === Fragment) return cards(el.props.children, id, name || own);
    const h = headOf(el);
    return [{ el: cloneElement(el, { key: id }), key: name || own, tab: h?.props.to ?? '', title: h ? text(h.props.children) : '' }];
  });
}

/** Does a card answer to this name? Its key, then the tab it opens, then a piece of its title. */
const is = (c: Card, want: string) => c.key === want || want !== 'next' && ( (want === 'news' ? /^headlines$/i.test(c.title) : c.tab === want && c.title !== 'Headlines') || (want.length > 2 && c.title.toLowerCase().includes(want.toLowerCase())));

export function Phased({ id, children }: { id: PassionId; children: ReactNode }) {
  const phase = usePhase(id), all = cards(children);
  // The identity of the section stays where it is, with whatever comes before it
  const lead = all.findIndex(c => c.el.type === HomeTop || c.el.props['data-full']) + 1;
  const rest = all.slice(lead), picked: Card[] = [];
  const wanted = phase.event && !phase.top.slice(0, 2).includes('next') ? ['next', ...phase.top.filter(x => x !== 'next')] : phase.top;
  const missing = wanted.filter(w => { const found = rest.filter(c => !picked.includes(c) && is(c, w)); picked.push(...found); return !found.length && !picked.some(c => is(c, w)); });
  const left = rest.filter(c => !picked.includes(c));
  const last = left.filter(c => phase.low?.some(w => is(c, w))), old = left.filter(c => !last.includes(c) && c.tab === 'history' || !last.includes(c) && c.tab === 'club');
  const order = [...picked, ...left.filter(c => !last.includes(c) && !old.includes(c)), ...last, ...old];
  return <>
    {all.slice(0, lead).map(c => c.el)}
    <PhaseCard id={id} phase={phase} opening={picked.length} keep={order.length - last.length - old.length} order={order.map(c => c.el.key).join()} missing={missing.join('|')} />
    {order.map(c => c.el)}
  </>;
}

/** Where we are in the year of this passion, what counts now and what comes after. */
function PhaseCard({ id, phase, opening, keep, order, missing }: { id: PassionId; phase: PhaseNow; opening: number; keep: number; order: string; missing: string }) {
  const { now } = useData(), line = useFocusLine();
  return (
    <section className={`ocard ph-card k-${phase.kind}`} data-full data-phased={opening} data-order={order} data-missing={missing || undefined} data-keep={keep}>
      <div className="ph-in"><div className="ph-now">
        <div className="lab">Where we are in the year</div>
        <h2>{phase.name}</h2>
        <p className="dek">{phase.say}</p>
        {(phase.event || phase.then.length > 0) && <div className="ph-then">
          {phase.event && <span className="hot">{line(phase.event)}</span>}
          {phase.then.map(t => <span key={t.name + t.when}>{t.name} <small>from {t.when}</small></span>)}
        </div>}
      </div>
      <div className="ph-year"><div className="lab">The season ahead</div><SeasonStrip heat={PASSION[id].heat} now={now} /></div></div>
    </section>
  );
}
