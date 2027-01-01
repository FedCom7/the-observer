// "Live now · Monza–Milan", "Tomorrow 20:45 · Monza–Milan", "Sat 9 Jan · Prologue": one event in a few words.
import { inOrder } from './common';
import { DAY, dayShort, hhmm } from '../core/time';
import { useData } from '../core/store';
import type { ObsEvent } from '../core/types';

export const eventName = (e: ObsEvent) => { const t = inOrder(e); return t ? `${t[0].name}–${t[1].name}` : e.title; };
export function whenLine(e: ObsEvent, now: number): string {
  if (e.state === 'in') return 'Live now';
  const day = dayShort(e.start) === dayShort(now) ? 'Today' : e.start - now < 2 * DAY && dayShort(e.start) === dayShort(now + DAY) ? 'Tomorrow' : dayShort(e.start);
  return e.tbc ? `${day}, to be confirmed` : e.start - now < 7 * DAY ? `${day} ${e.approx ? '≈' : ''}${hhmm(e.start)}` : day;
}
export function useFocusLine() {
  const { now } = useData();
  return (e: ObsEvent) => `${whenLine(e, now)} · ${eventName(e)}`;
}
