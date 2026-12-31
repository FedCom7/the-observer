// public/data/milan.json (scripts/collect/milan.mjs): who is unavailable and the transfer market.
import { useEffect, useState } from 'react';
import { getJSON } from '../core/fetcher';

interface When { text: string; date: string }
export interface Absent { name: string; espn: string | null; pos: string | null; what: string; surgery: boolean; since: When | null; back: When | null; over: boolean; doubt: boolean }
export interface Banned { name: string; espn: string | null; pos: string | null }
export type DealType = 'in' | 'loan-in' | 'return' | 'out' | 'loan-end' | 'loan-out';
export interface Deal { type: DealType; date: string | null; pos: string | null; player: string; club: string | null; fee: string; m: number | null; note: string | null }
export interface MilanFile {
  updated: string;
  absences: { at: string; out: Absent[]; suspended: Banned[]; warned: Banned[]; url: string } | null;
  market: { at: string; season: string; summer: Deal[]; winter: Deal[]; winterOpens: string | null; contracts: { player: string; until: number; pos: string | null }[]; url: string } | null;
  talk: { at: string; items: { title: string; source: string; time: string; url: string }[] } | null;
}

export function useMilan(enabled = true) {
  const [d, setD] = useState<MilanFile | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let on = true;
    getJSON<MilanFile>(`${import.meta.env.BASE_URL}data/milan.json`, 10 * 60e3).then(x => { if (on) setD(x); }).catch(() => {});
    return () => { on = false; };
  }, [enabled]);
  return d;
}
