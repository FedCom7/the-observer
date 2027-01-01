// A team's season from the results alone (ESPN), so these charts are always up to date; then Milan's own cards.
import { useEffect, useState } from 'react';
import { Spaghetti } from '../components/power';
import { ocol } from '../components/sheet';
import type { Standing } from '../core/types';
import type { Season } from '../sources/teams';
import { loadResults, type Result, type ResultTeam } from '../sources/results';

const TEAM: ResultTeam = { sport: 'soccer', league: 'ita.1', id: '103' };
const ROSSO = '#fb090b';
const WIN = 'var(--o-s3)', DRAW = 'var(--o-other)', LOSS = 'var(--o-s2)';

export interface FormTeam { team: ResultTeam; color: string; league: RegExp; official: (g: Result) => boolean; points: (gf: number, ga: number) => number; title: string; dek: (n: number) => string; label: (season: number) => string; goals: string; all: string }
export const FORM: Record<'milan' | 'pats' | 'texas' | 'dodgers', FormTeam> = {
  milan: { team: TEAM, color: ROSSO, league: /serie a/i, official: g => !/friendly/i.test(g.comp), points: (a, b) => (a > b ? 3 : a === b ? 1 : 0), title: 'Points, against the last seasons', dek: n => `Serie A points after each match. After ${n} matches:`, label: y => `${y}–${String(y + 1).slice(2)}`, goals: 'Goals', all: 'Every competition, friendlies left out.' },
  pats: { team: { sport: 'football', league: 'nfl', id: '17' }, color: 'var(--o-s1)', league: /regular/i, official: () => true, points: (a, b) => (a > b ? 1 : 0), title: 'Wins, against the last seasons', dek: n => `Regular-season wins after each game. After ${n} games:`, label: String, goals: 'Points', all: 'Regular season and playoffs.' },
  texas: { team: { sport: 'football', league: 'college-football', id: '251' }, color: '#bf5700', league: /regular/i, official: () => true, points: (a, b) => (a > b ? 1 : 0), title: 'Wins, against the last seasons', dek: n => `Wins after each game, SEC final included, bowls left out. After ${n} games:`, label: String, goals: 'Points', all: 'Regular season, bowls and playoff.' },
  dodgers: { team: { sport: 'baseball', league: 'mlb', id: '19' }, color: ocol('dodgers'), league: /regular/i, official: () => true, points: (a, b) => (a > b ? 1 : 0), title: 'Wins, against the last seasons', dek: n => `Regular-season wins after each game. After ${n} games:`, label: String, goals: 'Runs', all: 'Regular season and postseason.' },
};

const mine = (g: Result, id = TEAM.id) => { const home = g.home.id === id; const [a, b] = home ? [g.home, g.away] : [g.away, g.home]; return { home, gf: a.score ?? 0, ga: b.score ?? 0 }; };
const league = (g: Result) => /serie a/i.test(g.comp);

export function TeamForm({ cfg }: { cfg: FormTeam }) {
  const { team, color, label } = cfg;
  const [over, setOver] = useState(false);
  const [years, setYears] = useState<{ season: number; games: Result[] }[] | null>(null);
  useEffect(() => {
    let on = true;
    (async () => {
      let now = await loadResults(team);
      // Between two seasons the new one is still empty: start from the last one played
      const empty = !now.games.length;
      if (empty) now = await loadResults(team, now.season - 1);
      const old = await Promise.allSettled([1, 2].map(k => loadResults(team, now.season - k)));
      if (on) setOver(empty);
      if (on) setYears([now, ...old.flatMap((r, i) => (r.status === 'fulfilled' ? [{ season: now.season - i - 1, games: r.value.games }] : []))]);
    })().catch(() => {});
    return () => { on = false; };
  }, [team]);
  if (!years) return null;

  const pace = years.map(y => { let p = 0; return { season: y.season, pts: [...y.games].filter(g => cfg.league.test(g.comp)).sort((a, b) => a.date - b.date).map(g => { const m = mine(g, team.id); return (p += cfg.points(m.gf, m.ga)); }) }; }).filter(y => y.pts.length);
  const n = Math.max(0, ...pace.map(y => y.pts.length)), played = pace[0]?.season === years[0].season ? pace[0].pts.length : 0;
  const same = pace.slice(1).filter(y => y.pts.length >= played).map(y => `${y.pts[played - 1]} in ${label(y.season)}`);

  const games = years[0].games.filter(cfg.official).map(g => ({ ...mine(g, team.id), date: g.date }));
  const venue = [true, false].map(home => { const l = games.filter(g => g.home === home); return { name: home ? 'Home' : 'Away', n: l.length, w: l.filter(g => g.gf > g.ga).length, d: l.filter(g => g.gf === g.ga).length, l: l.filter(g => g.gf < g.ga).length, gf: l.reduce((a, g) => a + g.gf, 0), ga: l.reduce((a, g) => a + g.ga, 0) }; }).filter(v => v.n);
  const months = [...games].sort((a, b) => a.date - b.date).reduce<{ key: string; n: number; gf: number; ga: number }[]>((a, g) => {
    const key = new Date(g.date).toLocaleDateString('en-GB', { month: 'short', timeZone: 'Europe/Rome' });
    let m = a.find(x => x.key === key); if (!m) a.push(m = { key, n: 0, gf: 0, ga: 0 });
    m.n++; m.gf += g.gf; m.ga += g.ga; return a;
  }, []);
  const top = Math.max(1, ...months.flatMap(m => [m.gf, m.ga]));

  return (
    <>
      {played > 1 && <section className="ocard" data-wide>
        <h2>{cfg.title}</h2>
        <p className="dek">{cfg.dek(played)} <b>{pace[0].pts[played - 1]} {over ? `in ${label(years[0].season)}` : 'now'}</b>{same.length ? `, ${same.join(', ')}` : ''}.</p>
        <Spaghetti height={230} zero fmt={v => String(Math.round(v))} steps={Array.from({ length: n }, (_, i) => `${i + 1}`)}
          series={pace.map((y, i) => ({ id: String(y.season), label: label(y.season), values: Array.from({ length: n }, (_, k) => y.pts[k] ?? null), color: [color, team.sport === 'soccer' ? 'var(--o-s1)' : 'var(--o-s3)', team.sport === 'baseball' ? 'var(--o-s1)' : 'var(--o-s4)'][i] }))} />
        <div className="osrc">Source: ESPN</div>
      </section>}
      {venue.length > 0 && <section className="ocard">
        <h2>Home and away</h2>
        <p className="dek">{cfg.all}</p>
        {venue.map(v => (
          <div key={v.name} style={{ padding: '6px 0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}><b style={{ fontWeight: 600 }}>{v.name}</b><span style={{ color: 'var(--o-ink2)' }}>{cfg.goals.toLowerCase()} {v.gf}–{v.ga}</span></div>
            <div style={{ display: 'flex', gap: 2, flex: '1 0 20px' }}>
              {([[v.w, WIN, 'W'], [v.d, DRAW, 'D'], [v.l, LOSS, 'L']] as const).filter(([k]) => k).map(([k, c, t]) => <span key={t} style={{ flex: k, background: c, borderRadius: 3, display: 'grid', placeItems: 'center', color: '#fff', fontSize: 11, fontWeight: 700 }}>{k}{t}</span>)}
            </div>
          </div>
        ))}
        <div className="osrc">Source: ESPN</div>
      </section>}
      {months.length > 1 && <section className="ocard">
        <h2>{cfg.goals}, month by month</h2>
        <p className="dek">Scored (in colour) and conceded (grey), every game; on the right, scored per game.</p>
        {months.map(m => (
          <div key={m.key} style={{ display: 'grid', gridTemplateColumns: '32px 1fr 30px', gap: 8, alignItems: 'center', padding: '4px 0' }}>
            <span style={{ color: 'var(--o-ink2)' }}>{m.key}</span>
            <span style={{ display: 'grid', gap: 2 }}>
              {([[m.gf, color], [m.ga, DRAW]] as const).map(([v, c], i) => <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10.5, lineHeight: '10px' }}><i style={{ width: `${(v / top) * 86}%`, height: 8, borderRadius: 2, background: c }} />{v}</span>)}
            </span>
            <b style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{(m.gf / m.n).toFixed(1)}</b>
          </div>
        ))}
        <div className="osrc">Source: ESPN</div>
      </section>}
    </>
  );
}

const Bar = ({ v, max, color }: { v: number; max: number; color: string }) => <span style={{ height: 10, borderRadius: 2, width: `${(v / max) * 100}%`, minWidth: v ? 3 : 0, background: color }} />;
const line = { display: 'grid', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 13 } as const;
const num = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } as const;
const GOLD = '#c9a227';

/** The league games so far, by where the opponent stands today. */
export function MilanByLevel({ table }: { table?: Standing }) {
  const [games, setGames] = useState<Result[] | null>(null);
  useEffect(() => { let on = true; loadResults(TEAM).then(r => on && setGames(r.games.filter(league))).catch(() => {}); return () => { on = false; }; }, []);
  if (!table?.rows.length || !games?.length) return null;
  const rank = new Map(table.rows.map(r => [r.name, Number(r.rank)]));
  const list = games.map(g => { const m = mine(g), o = m.home ? g.away : g.home; return { ...m, opp: o.name, r: rank.get(o.name) ?? 0 }; }).filter(g => g.r > 0);
  const groups = ([['Top six', 1, 6], ['7th to 13th', 7, 13], ['14th to 20th', 14, 20]] as const).map(([name, a, b]) => {
    const l = list.filter(g => g.r >= a && g.r <= b).sort((x, y) => x.r - y.r);
    const w = l.filter(g => g.gf > g.ga).length, d = l.filter(g => g.gf === g.ga).length;
    return { name, l, ppg: l.length ? (3 * w + d) / l.length : 0 };
  }).filter(g => g.l.length);
  return (
    <section className="ocard">
      <h2>Against strong and weak teams</h2>
      <p className="dek">Serie A results by where the opponent stands today, the highest first; on the right, points per game.</p>
      {groups.map(g => (
        <div key={g.name} style={{ padding: '8px 0', borderTop: '1px solid var(--o-line)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}><b style={{ fontWeight: 600 }}>{g.name}</b><b style={num}>{g.ppg.toFixed(2)}</b></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {g.l.map((x, i) => <span key={i} title={`${x.home ? 'vs' : 'at'} ${x.opp} (${x.r})`} style={{ fontSize: 11.5, padding: '2px 7px', borderRadius: 4, color: '#fff', background: x.gf > x.ga ? WIN : x.gf < x.ga ? LOSS : DRAW }}>{x.home ? '' : '@'}{x.opp} {x.gf}–{x.ga}</span>)}
          </div>
        </div>
      ))}
      <div className="osrc">Source: ESPN</div>
    </section>
  );
}

/** What 127 seasons add up to: by decade, by final place, the waits between titles, the scorers. */
export function MilanLegacy({ seasons, now }: { seasons: Season[]; now: number }) {
  const top = seasons.filter(s => s.division === 'Serie A' && s.pos != null);
  const decades = [...new Set(top.map(s => Math.floor(s.start / 10) * 10))].map(d => {
    const l = top.filter(s => Math.floor(s.start / 10) * 10 === d);
    return { d, avg: l.reduce((a, s) => a + s.pos!, 0) / l.length, titles: l.filter(s => s.champion).length };
  });
  const worst = Math.max(...decades.map(d => d.avg), 1);
  const places = ([['1st', 1, 1], ['2nd', 2, 2], ['3rd', 3, 3], ['4th', 4, 4], ['5th–7th', 5, 7], ['8th–10th', 8, 10], ['11th or lower', 11, 99]] as const).map(([name, a, b]) => ({ name, n: top.filter(s => s.pos! >= a && s.pos! <= b).length }));
  const most = Math.max(...places.map(p => p.n), 1);
  // A season starting in 2021 is won in 2022
  const won = seasons.filter(s => s.champion).map(s => s.start + 1), year = new Date(now).getMonth() >= 6 ? new Date(now).getFullYear() : new Date(now).getFullYear() - 1;
  const waits = won.slice(1).map((y, i) => ({ from: won[i], to: y as number | null, n: y - won[i] }));
  if (won.length) waits.push({ from: won[won.length - 1], to: null, n: year - won[won.length - 1] });
  const longest = [...waits].sort((a, b) => b.n - a.n).filter((w, i) => i < 5 || w.to == null);
  const scorers = Object.entries(seasons.reduce<Record<string, number[]>>((a, s) => { if (s.scorer) (a[s.scorer] ??= []).push(s.start); return a; }, {})).sort((a, b) => b[1].length - a[1].length || b[1][0] - a[1][0]).slice(0, 8);
  return (
    <>
      <section className="ocard">
        <h2>Decade by decade</h2>
        <p className="dek">Average place in Serie A since 1929: the shorter the bar, the better. In gold, the titles won.</p>
        {decades.map(x => <div key={x.d} style={{ ...line, gridTemplateColumns: '48px 1fr 34px 30px' }}><span style={{ color: 'var(--o-ink2)' }}>{x.d}s</span><Bar v={x.avg} max={worst} color={x.titles ? ROSSO : 'var(--o-other)'} /><b style={num}>{x.avg.toFixed(1)}</b><b style={{ ...num, color: 'var(--o-gold)' }}>{x.titles ? `★${x.titles}` : ''}</b></div>)}
        <div className="osrc">Source: Wikipedia season lists</div>
      </section>
      <section className="ocard">
        <h2>Where Milan finish</h2>
        <p className="dek">{top.length} Serie A seasons since 1929, by final place.</p>
        {places.map(p => <div key={p.name} style={{ ...line, gridTemplateColumns: '92px 1fr 28px' }}><span style={{ color: 'var(--o-ink2)' }}>{p.name}</span><Bar v={p.n} max={most} color={p.name === '1st' ? GOLD : 'var(--o-other)'} /><b style={num}>{p.n}</b></div>)}
      </section>
      <section className="ocard">
        <h2>The longest waits for the scudetto</h2>
        {longest.map(w => <div key={w.from} style={{ ...line, gridTemplateColumns: '92px 1fr 62px' }}><span style={{ color: w.to ? 'var(--o-ink2)' : 'var(--o-ink)' }}>{w.from}–{w.to ?? 'now'}</span><Bar v={w.n} max={longest[0].n} color={w.to ? 'var(--o-other)' : ROSSO} /><b style={num}>{w.n} {w.n === 1 ? 'year' : 'years'}</b></div>)}
      </section>
      <section className="ocard">
        <h2>Top scorer, season after season</h2>
        <p className="dek">How many seasons each player finished as Milan's top scorer.</p>
        {scorers.map(([name, l], i) => <div key={name} data-more={i >= 5 || undefined} style={{ ...line, gridTemplateColumns: 'minmax(0, 1fr) auto 24px' }}><span>{name}</span><small style={{ color: 'var(--o-ink3)' }}>{l[0]}–{String(l[l.length - 1] + 1)}</small><b style={num}>{l.length}</b></div>)}
        <div className="osrc">Source: Wikipedia season lists</div>
      </section>
    </>
  );
}
