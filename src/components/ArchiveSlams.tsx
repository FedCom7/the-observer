// Past Grand Slams, round by round with the set scores (ESPN), men and women.
import { useEffect, useState } from 'react';
import { liveDraw, ROUNDS, type DrawMatch } from '../sources/tennis';
import { Score } from './common';
import { Chips } from './tabs';

// A day inside each tournament, which is how ESPN is asked for it; 2020 moved two and lost Wimbledon
const SLAMS = [
  { k: 'AO', label: 'Australian Open', day: '01-25' }, { k: 'RG', label: 'Roland Garros', day: '06-01' },
  { k: 'W', label: 'Wimbledon', day: '07-06' }, { k: 'USO', label: 'US Open', day: '09-03' },
];
const NOW = new Date().getFullYear();

export function SlamArchive() {
  const [year, setYear] = useState(NOW - 1);
  const [slam, setSlam] = useState('RG');
  const [event, setEvent] = useState<'Men' | 'Women'>('Men');
  const [round, setRound] = useState(ROUNDS.length - 1);
  const [data, setData] = useState<{ key: string; matches?: DrawMatch[]; failed?: boolean } | null>(null);
  const day = year === 2020 && slam === 'RG' ? '10-01' : SLAMS.find(s => s.k === slam)!.day;
  const key = `${year}-${day}-${event}`;
  const cancelled = year === 2020 && slam === 'W';
  useEffect(() => {
    let on = true;
    liveDraw(`${year}-${day}`, event).then(matches => on && setData({ key, matches })).catch(() => on && setData({ key, failed: true }));
    return () => { on = false; };
  }, [key]);
  const now = data?.key === key ? data : null;
  const rounds = [...new Set(now?.matches?.map(m => m.r) ?? [])].sort((a, b) => b - a);
  const r = rounds.includes(round) ? round : rounds[0];
  return (
    <section className="ocard arc" data-full>
      <h2>Past Slams, match by match</h2>
      <p className="dek">Men's and women's singles, every round with the set scores.</p>
      <Chips label="Year" items={Array.from({ length: NOW - 2009 }, (_, i) => ({ k: NOW - i, label: String(NOW - i) }))} value={year} set={setYear} />
      <Chips label="Slam" items={SLAMS} value={slam} set={setSlam} />
      <Chips label="Event" items={(['Men', 'Women'] as const).map(k => ({ k, label: `${k}'s singles` }))} value={event} set={setEvent} />
      {cancelled ? <p className="dek">Wimbledon was not played in 2020.</p> : !now ? <p className="dek">Loading the draw…</p> : now.failed ? <p className="dek">ESPN did not answer: try again in a moment.</p> : !rounds.length ? <p className="dek">ESPN has no draw for this edition.</p> : <>
        <Chips label="Round" items={rounds.map(k => ({ k, label: ROUNDS[k] }))} value={r} set={setRound} />
        <div className="rs-grid">
          {now.matches!.filter(m => m.r === r).map(m => (
            <div key={m.id} className="rs-game">
              {m.players.map(p => (
                <span key={p.id} className="rs-set" style={{ fontWeight: p.winner ? 700 : 400, color: p.winner ? 'var(--o-ink)' : 'var(--o-ink2)' }}>
                  <span>{p.seed ? <i style={{ color: 'var(--o-ink3)', fontWeight: 400 }}>[{p.seed}] </i> : null}{p.name}{p.country ? <i style={{ color: 'var(--o-ink3)', fontWeight: 400 }}> {p.country}</i> : null}</span>
                  {year === NOW ? <Score as="b">{p.sets.map((s, i) => <i key={i}>{s.g}{s.tb != null && !s.won ? <sup>{s.tb}</sup> : null}</i>)}</Score> : <b>{p.sets.map((s, i) => <i key={i}>{s.g}{s.tb != null && !s.won ? <sup>{s.tb}</sup> : null}</i>)}</b>}
                </span>
              ))}
            </div>
          ))}
        </div>
      </>}
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}
