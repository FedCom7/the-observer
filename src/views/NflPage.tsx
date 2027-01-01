import { GameTile } from '../components/GameTile';
import { useHub } from '../core/look';
import { LiveOcard, LiveWidget } from '../components/LiveWidget';
import { matchAttrs } from '../components/matchAttrs';
import { evenGrid } from '../components/evenGrid';
import { useEffect, useState } from 'react';
import { LeaguePast } from '../components/Archives';
import { useGrow, useWidth } from '../components/charts';
import { NflLogo, Score } from '../components/common';
import { Hero } from '../components/sheet';
import { ScreenTabs, useTab } from '../components/tabs';
import { usePhone } from '../components/usePhone';
import { useData } from '../core/store';
import { countdown, dayLong, fmt, hhmm, newsTime } from '../core/time';
import { NflHome, Seeds } from './NflBlocks';
import { useNflSeason } from '../sources/nflData';
import { nflLeaders, nflStandings, nflWeek, type NflGame, type NflLeader, type NflStandingRow, type NflWeek } from '../sources/nflLeague';
import { HistoryScreen, HowScreen, LeadersScreen, NFL_TABS, PowerScreen, RaceScreen, SeasonScreen, TeamsScreen } from './NflScreens';

const DIVS = ['East', 'North', 'South', 'West'];

/** This week's games refresh every 30 s while any is live (2 minutes otherwise); standings and leaders every 15 minutes. */
function useNfl() {
  const [week, setWeek] = useState<NflWeek | null>(null);
  const [lastWeek, setLastWeek] = useState<NflWeek | null>(null);
  const [table, setTable] = useState<NflStandingRow[] | null>(null);
  const [leaders, setLeaders] = useState<NflLeader[] | null>(null);
  useEffect(() => {
    let on = true, timer = 0;
    const tick = async () => {
      const w = await nflWeek().catch(() => null);
      if (!on) return;
      if (w) setWeek(w);
      const live = w?.games.some(g => g.state === 'in' || (g.state === 'pre' && g.start - Date.now() < 10 * 60e3));
      timer = window.setTimeout(tick, live ? 30e3 : 120e3);
    };
    tick();
    return () => { on = false; clearTimeout(timer); };
  }, []);
  useEffect(() => {
    const load = () => { nflStandings().then(setTable).catch(() => {}); nflLeaders().then(setLeaders).catch(() => {}); };
    load();
    const t = setInterval(load, 15 * 60e3);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { if (week && week.week > 1 && !lastWeek) nflWeek(week.week - 1).then(setLastWeek).catch(() => {}); }, [week, lastWeek]);
  return { week, lastWeek, table, leaders };
}

/** The NFL: the weekend's games live, the season so far (standings, playoff picture, point differential, leaders). */
export function NflPage() {
  const { now, news } = useData();
  const { week, lastWeek, table, leaders } = useNfl();
  const live = week?.games.filter(g => g.state === 'in') ?? [];
  const next = week?.games.find(g => g.state === 'pre');
  const best = table ? [...table].sort((a, b) => b.pct - a.pct || b.diff - a.diff)[0] : null;
  const unbeaten = table?.filter(r => r.l === 0 && r.w > 0).map(r => r.abbr) ?? [];
  const winless = table?.filter(r => r.w === 0 && r.l > 0).map(r => r.abbr) ?? [];
  const [tab, setTab] = useTab(NFL_TABS);
  const season = useNflSeason();
  const phone = usePhone();
  const mine = news.filter(n => n.passion === 'nfl');
  const kickoff = live[0] ? <LiveOcard e={live[0].ev} className="s-next" /> : (
        <div className="ocard s-next">
          <div className="lab">Next kickoff</div>
          {next ? <>
            <h3><NflLogo abbr={next.away.abbr} />{next.away.short} @ <NflLogo abbr={next.home.abbr} />{next.home.short}</h3>
            <div className="when">{dayLong(next.start)} · {hhmm(next.start)} Rome{next.tv ? ` · ${next.tv}` : ''}{next.ev.place ? ` · ${next.ev.place}` : ''}</div>
            <div className="s-cd">{countdown(next.start - now)}<small>T-minus</small></div>
          </> : <div>No game scheduled this week.</div>}
        </div>
  );
  return (
    <>
      <Hero id="nfl" dek={<>
        {week ? `${week.label}. ` : 'Loading the NFL… '}
        {live.length ? `${live.length} game${live.length > 1 ? 's' : ''} live now. ` : next ? `Next kickoff: ${next.away.short} at ${next.home.short}, ${dayLong(next.start)} ${hhmm(next.start)}. ` : ''}
        {unbeaten.length ? `Still unbeaten: ${unbeaten.join(', ')}. ` : ''}{winless.length ? `Still winless: ${winless.join(', ')}.` : ''}
      </>} />
      <ScreenTabs tabs={NFL_TABS} tab={tab} set={setTab} label="NFL screens" />

      {tab === 'home' ? <NflHome d={season} week={week} table={table} leaders={leaders} news={mine} now={now} go={setTab} next={kickoff} /> : tab !== 'now' ? (!season ? <section className="ocard"><p className="dek">Loading the season…</p></section>
        : tab === 'power' ? <PowerScreen d={season} />
        : tab === 'teams' ? <TeamsScreen d={season} />
        : tab === 'leaders' ? <LeadersScreen d={season} />
        : tab === 'race' ? <RaceScreen d={season} now={now} />
        : tab === 'history' ? <><HistoryScreen d={season} /><LeaguePast id="nfl" /></>
        : <HowScreen d={season} />) : <>
      {phone && kickoff}
      {week && (
        <section className="ocard" data-full>
          <h2>{week.label}: every game</h2>
          <p className="dek">Kickoffs in Rome time. Live games refresh every 30 seconds with the score by quarter, possession, down and distance.</p>
          <div style={evenGrid(week.games.length, [6, 5, 4], 210)}>
            {week.games.map(g => <GameCard key={g.id} g={g} />)}
          </div>
          <div className="osrc">Source: ESPN</div>
        </section>
      )}

      <section className="s-top">
        {!phone && kickoff}
        <div className="ocard">
          <div className="lab">The best record</div>
          {best && <><h3 style={{ margin: 0 }}><NflLogo abbr={best.abbr} />{best.name}</h3><div className="kpis" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: 8 }}>
            <div className="kpi"><Score as="b">{best.w}-{best.l}{best.t ? `-${best.t}` : ''}</Score><span>Record</span></div>
            <div className="kpi"><Score as="b">{best.diff > 0 ? '+' : ''}{best.diff}</Score><span>Point diff.</span></div>
            <div className="kpi"><Score as="b">{best.streak || '–'}</Score><span>Streak</span></div>
          </div></>}
        </div>
        <div className="ocard">
          <div className="lab">This week</div>
          {week && <div className="kpis">
            <div className="kpi"><b>{week.games.length}</b><span>Games</span></div>
            <div className="kpi"><b>{week.games.filter(g => g.state === 'post').length}</b><span>Played</span></div>
            <div className="kpi"><b>{week.byes.length}</b><span>On bye{week.byes.length ? `: ${week.byes.join(', ')}` : ''}</span></div>
          </div>}
        </div>
      </section>

      {table && (['AFC', 'NFC'] as const).map(c => <Seeds key={c} conf={c} table={table} detail />)}

      {table && (
        <section className="ocard" data-wide>
          <h2>Point differential, all 32 teams</h2>
          <p className="dek">Points scored minus points allowed so far, the best single measure of how good a team has been. Grouped by division; bars in each team's conference colour.</p>
          <DiffChart table={table} />
          <div className="osrc">Source: ESPN standings</div>
        </section>
      )}

      <section className="s-two">
        {leaders && (
          <div className="ocard">
            <h2>Statistical leaders</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14 }}>
              {leaders.map(c => (
                <div key={c.cat}>
                  <div className="lab">{c.label}</div>
                  {c.rows.map((r, i) => <div key={r.name} style={{ display: 'grid', gridTemplateColumns: '14px 1fr auto', gap: 6, fontSize: 12.5, padding: '2px 0' }}><span style={{ color: 'var(--o-ink3)' }}>{i + 1}</span><span>{r.name} <small style={{ color: 'var(--o-ink3)' }}><NflLogo abbr={r.team} />{r.team}</small></span><Score><b>{r.value}</b></Score></div>)}
                </div>
              ))}
            </div>
          </div>
        )}
        {lastWeek && (
          <div className="ocard">
            <h2>{lastWeek.label} results</h2>
            <div style={{ display: 'grid', gap: 6 }}>{lastWeek.games.map((g, i) => <div key={g.id} data-more={i >= 5 || undefined}><LastGame g={g} /></div>)}</div>
          </div>
        )}
      </section>
      {mine.length > 0 && <section className="ocard">
        <h2>From the wire</h2>
        <div className="onews">{mine.slice(0, 14).map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>}
      {table && <Divisions table={table} />}
      {season && <SeasonScreen d={season} />}
      </>}
    </>
  );
}

function GameLine({ g, big }: { g: NflGame; big?: boolean }) {
  const row = (t: NflGame['home'], other: NflGame['home']) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: t.winner || (g.state === 'in' && (t.score ?? 0) > (other.score ?? 0)) ? 700 : 400, color: g.state === 'post' && !t.winner ? 'var(--o-ink3)' : 'var(--o-ink)' }}>
      <span><NflLogo abbr={t.abbr} />{g.possession === t.abbr ? '🏈 ' : ''}{big ? t.name : t.short} <small style={{ color: 'var(--o-ink3)' }}>{t.record}</small></span><Score><b>{g.state === 'pre' ? '' : t.score ?? ''}</b></Score>
    </div>
  );
  return (
    <div style={{ fontSize: big ? 16 : 13 }}>
      {row(g.away, g.home)}{row(g.home, g.away)}
      <div style={{ fontSize: 11, color: g.state === 'in' ? '#ff453a' : 'var(--o-ink3)' }}>{g.state === 'pre' ? `${big ? '' : `${fmt(g.start, { weekday: 'short', day: 'numeric' })} · `}${hhmm(g.start)} Rome${g.tv ? ` · ${g.tv}` : ''}` : g.shortDetail}{g.downDistance ? ` · ${g.downDistance}` : ''}</div>
    </div>
  );
}

/** A game already played, in the list of last week's. */
const LastGame = ({ g }: { g: NflGame }) => (useHub() ? <GameTile e={g.ev} /> : <GameLine g={g} />);

function GameCard({ g }: { g: NflGame }) {
  const hub = useHub();
  if (g.state === 'in') return <LiveWidget e={g.ev} title={g.note ?? 'NFL'} />;
  if (hub) return <GameTile e={{ ...g.ev, home: g.ev.home && { ...g.ev.home, record: g.ev.home.record ?? g.home.record ?? undefined }, away: g.ev.away && { ...g.ev.away, record: g.ev.away.record ?? g.away.record ?? undefined } }} foot={[g.ev.place, g.note].filter(Boolean).join(' · ')} extra={g.state === 'post' && g.leaders.length > 0 ? <Score>{g.leaders.map(l => `${l.who} ${l.line}`).join(' · ')}</Score> : undefined} />;
  return (
    <div {...matchAttrs(g.ev.espn)} style={{ border: '1px solid var(--o-line)', borderRadius: 10, padding: '10px 12px', background: 'var(--o-card)' }}>
      <GameLine g={g} />
      {g.state !== 'pre' && g.home.lines.length > 0 && (
        <table style={{ width: '100%', fontSize: 11, marginTop: 6, color: 'var(--o-ink2)', fontVariantNumeric: 'tabular-nums' }}>
          <tbody>{[g.away, g.home].map(t => <tr key={t.id}><td><NflLogo abbr={t.abbr} />{t.abbr}</td>{t.lines.map((v, i) => <td key={i} style={{ textAlign: 'right' }}>{v}</td>)}<td style={{ textAlign: 'right', fontWeight: 700 }}><Score>{t.score}</Score></td></tr>)}</tbody>
        </table>
      )}
      {g.state !== 'pre' && g.leaders.length > 0 && <div style={{ fontSize: 11, marginTop: 6, color: 'var(--o-ink3)' }}><Score>{g.leaders.map(l => `${l.who} ${l.line}`).join(' · ')}</Score></div>}
      <div style={{ fontSize: 11, marginTop: 4, color: 'var(--o-ink3)' }}>{[g.ev.place, g.note].filter(Boolean).join(' · ')}</div>
    </div>
  );
}

function DiffChart({ table }: { table: NflStandingRow[] }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const grow = useGrow(ref);
  const order = (['AFC', 'NFC'] as const).flatMap(c => DIVS.flatMap(d => table.filter(r => r.div === `${c} ${d}`).sort((a, b) => b.diff - a.diff)));
  const max = Math.max(10, ...order.map(r => Math.abs(r.diff)));
  const H = 260 + grow, l = 34, b = 46, t = 10;
  const band = (W - l) / order.length, bw = Math.min(18, band * 0.7);
  const y = (v: number) => t + ((max - v) / (2 * max)) * (H - t - b);
  return (
    <div ref={ref} className="ochart" data-grow={grow}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Point differential by team">
        {[-max, 0, max].map(v => <g key={v}><line x1={l} x2={W} y1={y(v)} y2={y(v)} stroke={v === 0 ? 'var(--o-ink3)' : 'var(--o-grid)'} /><text x={l - 6} y={y(v) + 4} textAnchor="end">{v > 0 ? `+${Math.round(v)}` : Math.round(v)}</text></g>)}
        {order.map((r, i) => {
          const cx = l + band * i + band / 2;
          const divStart = i === 0 || order[i - 1].div !== r.div;
          return (
            <g key={r.id}>
              {divStart && <><line x1={l + band * i} x2={l + band * i} y1={t} y2={H - 14} stroke="var(--o-grid)" /><text x={l + band * i + 3} y={H - 4} style={{ fontSize: 10 }}>{r.div}</text></>}
              <rect x={cx - bw / 2} y={Math.min(y(r.diff), y(0))} width={bw} height={Math.abs(y(r.diff) - y(0))} rx={2} fill={r.conf === 'AFC' ? 'var(--o-rep)' : 'var(--o-dem)'}><title>{`${r.name} ${r.w}-${r.l} · ${r.pf}–${r.pa} (${r.diff > 0 ? '+' : ''}${r.diff})`}</title></rect>
              <text x={cx} y={H - 22} textAnchor="middle" style={{ fontSize: 9.5, fill: 'var(--o-ink2)' }} transform={`rotate(-90 ${cx} ${H - 22})`}>{r.abbr}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Divisions({ table }: { table: NflStandingRow[] }) {
  return (
    <section className="ocard" data-full>
      <h2>The eight divisions</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 16 }}>
        {(['AFC', 'NFC'] as const).flatMap(c => DIVS.map(d => `${c} ${d}`)).map(div => (
          <div key={div}>
            <div className="lab">{div}</div>
            <table className="otable">
              <thead><tr><th>Team</th><th className="n">W-L</th><th className="n">PF</th><th className="n">PA</th><th className="n">Strk</th></tr></thead>
              <tbody>{table.filter(r => r.div === div).sort((a, b) => b.pct - a.pct || b.diff - a.diff).map(r => (
                <tr key={r.id} className={r.abbr === 'NE' ? 'me' : ''}><td><NflLogo abbr={r.abbr} />{r.name.split(' ').slice(-1)[0]}{r.seed && r.seed <= 7 ? <small style={{ color: 'var(--o-ink3)' }}> ({r.seed})</small> : null}</td><td className="n"><Score>{r.w}-{r.l}{r.t ? `-${r.t}` : ''}</Score></td><td className="n">{r.pf}</td><td className="n">{r.pa}</td><td className="n">{r.streak}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ))}
      </div>
    </section>
  );
}
