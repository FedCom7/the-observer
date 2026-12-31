// Charts of the elections pages: two poll lines over time, and several candidates month by month.
import { useState } from 'react';
import { useWidth } from './charts';
import type { PollAverage } from '../core/elections';
import { dayShort } from '../core/time';

/** End-of-line labels pushed apart so they never overlap. */
export function labels<T extends { yy: number }>(xs: T[]): T[] {
  const out = [...xs].sort((a, b) => a.yy - b.yy).map(x => ({ ...x }));
  for (let k = 1; k < out.length; k++) if (out[k].yy - out[k - 1].yy < 13) out[k].yy = out[k - 1].yy + 13;
  return out;
}

/** Two lines over time: approve and disapprove, or the two parties. */
export function PollChart({ avg, colors }: { avg: PollAverage; colors: [string, string] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 230, l = 30, r = 96, t = 10, b = 22;
  const s = avg.series;
  const t0 = Date.parse(s[0].d), t1 = Date.parse(s[s.length - 1].d);
  const vals = [...s.flatMap(p => [p.a, p.b])];
  const lo = Math.floor(Math.min(...vals) / 5) * 5, hi = Math.ceil(Math.max(...vals) / 5) * 5;
  const x = (d: string) => l + ((Date.parse(d) - t0) / (t1 - t0)) * (W - l - r);
  const y = (v: number) => t + ((hi - v) / (hi - lo)) * (H - t - b);
  const line = (pts: { d: string; v: number }[]) => pts.filter(p => Date.parse(p.d) >= t0).map((p, i) => `${i ? 'L' : 'M'}${x(p.d)},${y(p.v)}`).join(' ');
  const years = [...new Set(s.map(p => p.d.slice(0, 4)))];
  const last = s[s.length - 1];
  const hp = hover != null ? s[hover] : null;
  return (
    <div ref={ref} className="ochart" style={{ position: 'relative' }}
      onPointerMove={ev => { const bx = ev.currentTarget.getBoundingClientRect(); const tt = t0 + ((ev.clientX - bx.left - l) / (W - l - r)) * (t1 - t0); let k = 0; s.forEach((p, i) => { if (Math.abs(Date.parse(p.d) - tt) < Math.abs(Date.parse(s[k].d) - tt)) k = i; }); setHover(k); }}
      onPointerLeave={() => setHover(null)}>
      <div className="olegend"><span><i style={{ background: colors[0] }} />{avg.a.label}</span><span><i style={{ background: colors[1] }} />{avg.b.label}</span></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={avg.title}>
        {Array.from({ length: (hi - lo) / 5 + 1 }, (_, k) => lo + k * 5).map(v => <g key={v}><line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke="var(--o-grid)" /><text x={l - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {years.map(yr => { const d = `${yr}-01-01`; return Date.parse(d) > t0 ? <text key={yr} x={x(d)} y={H - 4} textAnchor="middle">{yr}</text> : null; })}
        <path d={line(s.map(p => ({ d: p.d, v: p.a })))} fill="none" stroke={colors[0]} strokeWidth={2} />
        <path d={line(s.map(p => ({ d: p.d, v: p.b })))} fill="none" stroke={colors[1]} strokeWidth={2} />
        <text x={W - r + 6} y={y(last.a) + 4} style={{ fill: 'var(--o-ink2)', fontSize: 11 }}>{avg.a.label} {last.a}</text>
        <text x={W - r + 6} y={y(last.b) + 4} style={{ fill: 'var(--o-ink2)', fontSize: 11 }}>{avg.b.label} {last.b}</text>
        {hp && <line x1={x(hp.d)} x2={x(hp.d)} y1={t} y2={H - b} stroke="var(--o-ink3)" />}
      </svg>
      {hp && <div className="tip obs" style={{ position: 'absolute', left: Math.min(x(hp.d) + 10, W - 180), top: 24 }}><b>{dayShort(Date.parse(hp.d))} {hp.d.slice(0, 4)}</b><div>{avg.a.label} {hp.a} · {avg.b.label} {hp.b}</div></div>}
    </div>
  );
}

const MONTH = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short' });

/** The share of a few candidates month by month, each line named at its end. */
export function MonthLines({ rows, names, colors }: { rows: { m: string; n: number; v: Record<string, number | null> }[]; names: string[]; colors: string[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const vals = rows.flatMap(r => names.map(n => r.v[n])).filter((v): v is number => v != null);
  if (rows.length < 2 || !vals.length) return null;
  const H = 260, l = 30, r = 104, t = 10, b = 22, hi = Math.ceil(Math.max(...vals) / 10) * 10;
  const at = (m: string) => { const [y, k] = m.split('-').map(Number); return y * 12 + k; };
  const m0 = at(rows[0].m), m1 = at(rows[rows.length - 1].m);
  const x = (m: string) => l + ((at(m) - m0) / (m1 - m0 || 1)) * (W - l - r), y = (v: number) => t + ((hi - v) / hi) * (H - t - b);
  const lines = names.map((name, i) => ({ name, color: colors[i % colors.length], pts: rows.filter(q => q.v[name] != null).map(q => ({ m: q.m, v: q.v[name]! })) })).filter(s => s.pts.length);
  const ends = labels(lines.map(s => ({ s, yy: y(s.pts[s.pts.length - 1].v) })));
  const step = Math.max(1, Math.ceil(rows.length / Math.max(3, Math.floor((W - l - r) / 60))));
  const hot = hover != null ? rows[hover] : null;
  return (
    <div ref={ref} className="ochart" style={{ position: 'relative' }} onPointerLeave={() => setHover(null)}
      onPointerMove={ev => { const px = ev.clientX - ev.currentTarget.getBoundingClientRect().left; let k = 0; rows.forEach((q, i) => { if (Math.abs(x(q.m) - px) < Math.abs(x(rows[k].m) - px)) k = i; }); setHover(k); }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Monthly average of the polls, by candidate">
        {Array.from({ length: hi / 10 + 1 }, (_, i) => i * 10).map(v => <g key={v}><line x1={l} x2={W - r} y1={y(v)} y2={y(v)} stroke="var(--o-grid)" /><text x={l - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {rows.map((q, i) => (rows.length - 1 - i) % step === 0 && <text key={q.m} x={x(q.m)} y={H - 4} textAnchor="middle">{MONTH(q.m)}{q.m.endsWith('-01') ? ` ${q.m.slice(2, 4)}` : ''}</text>)}
        {hot && <line x1={x(hot.m)} x2={x(hot.m)} y1={t} y2={H - b} stroke="var(--o-ink3)" />}
        {lines.map(s => <g key={s.name}><path d={s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.m)},${y(p.v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" /><circle cx={x(s.pts[s.pts.length - 1].m)} cy={y(s.pts[s.pts.length - 1].v)} r={3.5} fill={s.color} /></g>)}
        {ends.map(({ s, yy }) => <text key={s.name} x={W - r + 8} y={yy + 4} style={{ fill: 'var(--o-ink2)', fontSize: 11 }}>{s.name.replace(/ Jr\.$/, '').split(' ').slice(-1)[0]} {Math.round(s.pts[s.pts.length - 1].v)}%</text>)}
      </svg>
      {hot && <div className="tip obs" style={{ position: 'absolute', left: Math.max(0, Math.min(x(hot.m) + 10, W - 190)), top: 12, pointerEvents: 'none' }}><b>{MONTH(hot.m)} {hot.m.slice(0, 4)}</b><div className="k">{hot.n} polls</div>{lines.filter(s => hot.v[s.name] != null).sort((p, q) => hot.v[q.name]! - hot.v[p.name]!).map(s => <div key={s.name}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: s.color, marginRight: 5 }} />{s.name} {hot.v[s.name]}%</div>)}</div>}
    </div>
  );
}
