// One game on a page of its own (/game/sport/league/id): the scoreboard with what is happening now,
// then everything ESPN knows about it, refreshed every 15 seconds while the game is on.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Score } from '../components/common';
import { Bases, FieldBar, WidgetCrest, teamsGradient } from '../components/LiveWidget';
import { BoxTables, ChanceBar, Duo, Form, Leaders, Lineup, Linescore, Plays, Stats, sideKeys } from '../components/GameCast';
import { Pitch, PlayerNumbers, sideOf, useGame, type Match } from '../components/MatchSheet';
import { useLanes, type LanePlan } from '../components/lanes';
import { WinProb } from '../components/power';
import { chartInk, clockText, widgetInk } from '../core/gameLook';
import { useData } from '../core/store';
import { countdown, dayLong, hhmm, isNight, newsTime } from '../core/time';
import type { ObsEvent } from '../core/types';
import { tidy } from '../sources/play';
import type { Cast } from '../sources/gamecast';

const PLAN: LanePlan = { when: '.never', pins: [], tracks: {} };
const Src = ({ children = 'Source: ESPN' }: { children?: ReactNode }) => <div className="osrc">{children}</div>;

export function GamePage({ path }: { path: string }) {
  const nav = useNavigate();
  const { now } = useData();
  const m = useGame(path);
  const body = useLanes(true, PLAN);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [path]);
  useEffect(() => {
    const before = document.title;
    if (m) { const { away, home } = m.cast.teams; document.title = `${away.abbr} ${home.abbr} · The Observer`; }
    return () => { document.title = before; };
  }, [m?.cast.teams.away.abbr, m?.cast.teams.home.abbr]);
  return (
    <div className="term">
      <div className="obs term-body lanes gp" ref={body}>
        <nav className="ocard gp-nav"><button className="btn" onClick={() => (window.history.state?.idx > 0 ? nav(-1) : nav('/live'))}>‹ Back</button>{m && <span>{m.cast.state === 'in' ? <><i className="live-dot" /> Live · updated {hhmm(m.cast.updated)}</> : m.cast.state === 'post' ? 'Final' : 'Coming up'}</span>}</nav>
        {m === undefined ? <section className="ocard" data-full><p className="dek">Loading the game…</p></section>
          : m === null ? <section className="ocard" data-full><p className="dek">ESPN has no summary for this game.</p></section>
          : <Game m={m} now={now} />}
      </div>
    </div>
  );
}

function Game({ m, now }: { m: Match; now: number }) {
  const { cast, raw } = m, comp = raw.header.competitions[0], start = Date.parse(comp.date);
  const league: string = raw.header.league?.name ?? '';
  const e = { home: sideOf(cast.teams.home), away: sideOf(cast.teams.away), state: cast.state, start, clock: cast.clock, play: cast.play, espn: { sport: cast.sport, league: '', id: '' } } as ObsEvent;
  const keys = sideKeys(cast.sport), ink = widgetInk(e[keys[0]], e[keys[1]]), flag = { [keys[0]]: ink[0], [keys[1]]: ink[1] } as Record<'home' | 'away', string>;
  // Bars and lines use the same two colours, light enough to be seen
  const tint = { home: chartInk(flag.home), away: chartInk(flag.away) };
  const t = { home: { ...cast.teams.home, color: tint.home }, away: { ...cast.teams.away, color: tint.away } }, c: Cast = { ...cast, teams: t };
  const pre = c.state === 'pre';
  const wpRaw: any[] = raw.winprobability ?? [];
  const wp = wpRaw.length > 2 ? wpRaw.map((w, i) => ({ t: i / (wpRaw.length - 1), p: Number(w.homeWinPercentage) })) : null;
  const drives: any[] = [...(raw.drives?.previous ?? []), ...(raw.drives?.current && !(raw.drives.previous ?? []).some((d: any) => d.id === raw.drives.current.id) ? [raw.drives.current] : [])];
  const current = c.state === 'in' ? raw.drives?.current : null;
  const box = c.box && (c.box.away.length > 0 || c.box.home.length > 0);
  return (
    <>
      <Hero e={e} c={c} start={start} now={now} league={league} tint={flag} />

      {current?.plays?.length > 0 && (
        <section className="ocard">
          <h2>{current.team?.abbreviation} drive</h2>
          <p className="dek">{current.description}</p>
          <PlayRows rows={[...current.plays].reverse().map(playRow)} shown={4} />
          <Src />
        </section>
      )}

      {c.state === 'in' && c.winProb !== undefined && !wp && <section className="ocard"><h2>Win probability</h2><ChanceBar away={100 - c.winProb} home={c.winProb} teams={t} sport={c.sport} label="ESPN" /></section>}
      {wp && !pre && (
        <section className="ocard" data-wide>
          <h2>Win probability, play by play</h2>
          {c.state === 'in' && c.winProb !== undefined && <Score as="div"><ChanceBar away={100 - c.winProb} home={c.winProb} teams={t} sport={c.sport} label="Right now" /></Score>}
          <Score as="div"><WinProb points={wp} home={t.home.abbr} away={t.away.abbr} homeColor={tint.home} awayColor={tint.away} periods={c.state === 'in' ? 1 : Math.max(c.sport === 'baseball' ? 9 : 4, ...comp.competitors.map((x: any) => x.linescores?.length ?? 0))} prefix={c.sport === 'baseball' ? '' : 'Q'} /></Score>
          <Src>{c.state === 'in' ? 'From the first play to the latest one. Source: ESPN' : 'Source: ESPN'}</Src>
        </section>
      )}
      {pre && c.predictor && <section className="ocard"><h2>Who ESPN expects to win</h2><ChanceBar away={c.predictor.away} home={c.predictor.home} teams={t} sport={c.sport} label="Matchup Predictor" /><Src /></section>}

      {c.linescore && <section className="ocard"><h2>Score by {c.sport === 'baseball' ? 'inning' : c.sport === 'soccer' ? 'half' : 'quarter'}</h2><Linescore c={c} />{c.decisions && <Score as="div" className="lw-dim lw-dec">{c.decisions}</Score>}</section>}
      {c.scoring.length > 0 && <section className="ocard"><h2>{c.sport === 'soccer' ? 'Goals' : 'Scoring plays'}</h2><Score as="div"><Plays plays={c.scoring} sport={c.sport} /></Score></section>}
      {!pre && c.events.length > 0 && <section className="ocard"><h2>Cards and changes</h2><Score as="div"><Plays plays={c.events} sport={c.sport} /></Score></section>}
      {c.probables && pre && (c.probables.away || c.probables.home) && (
        <section className="ocard"><h2>Probable pitchers</h2><Duo pair={c.probables} teams={t} sport={c.sport} render={p => (p ? <div className="lw-pitcher">{p.photo && <img src={p.photo} alt="" />}<div><b>{p.name}</b>{p.hand && <small> {p.hand}HP</small>}<div className="lw-dim">{p.line}</div></div></div> : <em className="lw-dim">TBD</em>)} /></section>
      )}
      {!pre && c.stats.length > 0 && <section className="ocard"><h2>Team stats</h2><Stats c={c} /><Src /></section>}
      {c.leaders && (c.leaders.away.length > 0 || c.leaders.home.length > 0) && <section className="ocard"><h2>{pre ? 'Season leaders' : 'Game leaders'}</h2><Duo pair={c.leaders} teams={t} sport={c.sport} render={l => <Score as="div"><Leaders list={l} /></Score>} empty={l => !l.length} /></section>}
      {drives.length > 0 && <Drives drives={drives} c={c} tint={tint} />}
      {c.sport === 'soccer' && c.lineups && <Pitch c={c} card="ocard" />}
      {c.lineups && <section className="ocard"><h2>{c.sport === 'baseball' ? 'Batting order' : 'Line-ups'}</h2><Duo pair={c.lineups} teams={t} sport={c.sport} render={l => <Lineup l={l} sport={c.sport} />} /></section>}
      {c.injuries && (c.injuries.away.length > 0 || c.injuries.home.length > 0) && (
        <section className="ocard"><h2>Injury report</h2><Duo pair={c.injuries} teams={t} sport={c.sport} render={l => (l.length ? <ul className="lw-inj">{l.map((i, k) => <li key={i.name} data-more={k >= 8 || undefined}><b className={/out|injured/i.test(i.status) ? 'out' : ''}>{i.status.replace('Injured Reserve', 'IR')}</b> {i.name} <small>{i.pos}{i.detail ? ` · ${i.detail}` : ''}</small></li>)}</ul> : <em className="lw-dim">No one listed</em>)} /></section>
      )}
      {c.form && <section className="ocard"><h2>Last five games</h2><Duo pair={c.form} teams={t} sport={c.sport} render={f => <Form games={f} />} />{c.series && <p className="dek" style={{ margin: '8px 0 0' }}>{c.series}</p>}</section>}
      <Place c={c} raw={raw} start={start} />
      <Betting c={c} raw={raw} />
      <Tables raw={raw} ids={[t.away.id, t.home.id]} />
      {c.preview && <section className="ocard"><h2>{pre ? 'Preview' : c.state === 'post' ? 'Recap' : 'The story'}</h2><a className="lw-story" href={c.preview.url} target="_blank" rel="noreferrer"><Score as="b">{c.preview.headline}</Score>{c.preview.text && <Score as="div" className="lw-p">{c.preview.text.replace(/^—\s*/, '')}</Score>}</a></section>}
      <Videos raw={raw} />
      {raw.news?.articles?.length > 0 && <section className="ocard"><h2>Around the game</h2><div className="onews">{raw.news.articles.filter((a: any) => a.headline).slice(0, 10).map((a: any, i: number) => <a key={a.headline} data-more={i >= 4 || undefined} className="r" href={a.links?.web?.href} target="_blank" rel="noreferrer"><time>{a.published ? `${newsTime(Date.parse(a.published), now)} · ` : ''}ESPN</time><p>{a.headline}</p></a>)}</div></section>}

      {box && (
        <section className="ocard" data-full>
          <h2>Every player's numbers</h2>
          <Score as="div" className="gp-box"><Duo pair={c.box!} teams={t} sport={c.sport} render={b => <BoxTables boxes={b} />} /></Score>
          <Src />
        </section>
      )}
      {c.sport === 'soccer' && !pre && <PlayerNumbers raw={raw} c={c} card="ocard" open />}
      <Everything c={c} raw={raw} drives={drives} />
    </>
  );
}

/* ───────────────────────────── Scoreboard ───────────────────────────── */

function Hero({ e, c, start, now, league, tint }: { e: ObsEvent; c: Cast; start: number; now: number; league: string; tint: Record<'home' | 'away', string> }) {
  const p = c.play, keys = sideKeys(c.sport), rank = (k: 'home' | 'away') => c.teams[k].rank;
  const team = (k: 'home' | 'away', right: boolean) => (
    <div className={`gp-side${right ? ' r' : ''}${c.state === 'post' && c.teams[k].winner === false ? ' lose' : ''}`}>
      <WidgetCrest s={e[k]!} />
      <div className="gp-name"><b>{rank(k) ? <small>{rank(k)} </small> : null}{c.teams[k].name}</b><span>{c.teams[k].record}</span></div>
      {c.state !== 'pre' && <div className="gp-score"><Score as="b">{c.teams[k].score ?? '0'}</Score>
        <span>{p?.poss === k && c.sport === 'football' ? '🏈 ' : ''}{p?.timeouts ? `${p.timeouts[k]} timeout${p.timeouts[k] === 1 ? '' : 's'}` : ''}</span></div>}
    </div>
  );
  return (
    <section className="ocard gp-hero" data-full style={teamsGradient(e)}>
      <div className="gp-eyebrow">{c.note ?? league}</div>
      <div className="gp-main">
        {team(keys[0], false)}
        <div className="gp-mid">
          {c.state === 'pre' ? <><b className="wg-clock">{start > now ? countdown(start - now) : 'About to start'}</b><small>{dayLong(start)} · {hhmm(start)} Rome{isNight(start) ? ' · night' : ''}</small></>
            : <><b className="wg-clock">{c.state === 'in' && <i className="live-dot" />}{clockText(c.clock) || 'Live'}</b>{p?.situation && <small>{p.red ? 'Red zone · ' : ''}{p.situation}</small>}{p && <Bases p={p} />}{p?.batter && <small>{p.batter} v {p.pitcher}</small>}</>}
        </div>
        {team(keys[1], true)}
      </div>
      {p?.ball !== undefined && <div className="gp-field"><span>{c.teams[keys[0]].abbr}</span><FieldBar p={p} color={p.poss && tint[p.poss]} /><span>{c.teams[keys[1]].abbr}</span></div>}
      {c.lastPlay && <Score as="div" className="wg-play"><i style={{ background: p?.poss ? tint[p.poss] : 'rgba(255,255,255,.4)' }} /><span>{c.lastPlay}</span></Score>}
      <div className="gp-facts">{[c.venue, c.weather, c.tv, c.state !== 'pre' ? `${dayLong(start)}, ${hhmm(start)} Rome` : null].filter(Boolean).map(x => <span key={x}>{x}</span>)}</div>
    </section>
  );
}

/* ───────────────────────────── Plays and drives ───────────────────────────── */

interface Row { k: string; when: string; who?: string; text: string; score?: string; hot?: boolean }
const playRow = (p: any): Row => ({
  k: String(p.id ?? p.sequenceNumber), when: p.clock?.displayValue ?? '', who: p.start?.shortDownDistanceText && p.start.down > 0 ? p.start.downDistanceText : undefined,
  text: tidy(p.text ?? p.type?.text) ?? '', score: p.scoringPlay ? `${p.awayScore}–${p.homeScore}` : undefined, hot: p.scoringPlay,
});

const RowLine = ({ r, more }: { r: Row; more?: boolean }) => <div className={`gp-play${r.hot ? ' hot' : ''}`} data-more={more || undefined}><time>{r.when}</time><div>{r.who && <small>{r.who}</small>}<Score as="div">{r.text}</Score></div>{r.score && <Score as="b">{r.score}</Score>}</div>;
const PlayRows = ({ rows, shown }: { rows: Row[]; shown: number }) => <div>{rows.map((r, i) => <RowLine key={r.k} r={r} more={i >= shown} />)}</div>;

const GOOD = /TD|FG|touchdown|field goal$/i;

/** Every drive on the field: where it started, where it ended and how. */
function Drives({ drives, c, tint }: { drives: any[]; c: Cast; tint: Record<'home' | 'away', string> }) {
  const x = (yl: number) => 100 - Math.min(100, Math.max(0, yl));
  return (
    <section className="ocard" data-wide>
      <h2>Every drive</h2>
      <p className="dek">From where it started to where it ended, {c.teams.away.abbr} goal line on the left, {c.teams.home.abbr} on the right. Latest first.</p>
      <Score as="div">
        {[...drives].reverse().map((d, i) => {
          const k = d.team?.abbreviation === c.teams.home.abbr ? 'home' : 'away';
          const a = x(d.start?.yardLine ?? 50), last = d.plays?.[d.plays.length - 1];
          // After a turnover or a kick the end is where the other side starts: yards gained say where the drive really stopped
          const b = Math.min(100, Math.max(0, a + (k === 'home' ? -1 : 1) * (d.yards ?? 0)));
          const res = d.displayResult ?? d.result ?? (i === 0 && c.state === 'in' ? 'In progress' : ''), good = GOOD.test(d.result ?? d.shortDisplayResult ?? '') && !/miss|block/i.test(res);
          return (
            <div key={d.id ?? i} className="gp-drive" data-more={i >= 12 || undefined}>
              <span><b>{d.team?.abbreviation}</b> <small>{d.start?.period?.number > 4 ? 'OT' : `Q${d.start?.period?.number ?? ''}`} {d.start?.clock?.displayValue}</small></span>
              <span className="gp-track">{[25, 50, 75].map(v => <i key={v} style={{ left: `${v}%` }} />)}<b style={{ left: `${Math.min(a, b)}%`, width: `${Math.max(1, Math.abs(b - a))}%`, background: tint[k], [k === 'home' ? 'borderLeft' : 'borderRight']: '3px solid var(--o-ink)' }} /></span>
              <span className={good ? 'good' : ''}>{res}{last?.scoringPlay ? ` ${last.awayScore}–${last.homeScore}` : ''}</span>
              <small>{d.offensivePlays ?? d.plays?.length ?? ''} plays, {d.yards ?? 0} yd</small>
            </div>
          );
        })}
      </Score>
      <Src />
    </section>
  );
}

/** The whole story of the game, latest first. */
function Everything({ c, raw, drives }: { c: Cast; raw: any; drives: any[] }) {
  const [all, setAll] = useState(false);
  const rows: (Row & { head?: string })[] = c.sport === 'soccer'
    ? (raw.commentary ?? []).filter((x: any) => x.text).map((x: any, i: number) => ({ k: `c${x.sequence ?? i}`, when: x.time?.displayValue ?? '', text: x.text, hot: /^goal!/i.test(x.text) }))
    : c.sport === 'football' ? drives.flatMap(d => (d.plays ?? []).map((p: any, i: number) => ({ ...playRow(p), head: i === d.plays.length - 1 ? `${d.team?.abbreviation} · ${d.description ?? ''}${d.displayResult ? ` · ${d.displayResult}` : ''}` : undefined })))
    : (raw.plays ?? []).filter((p: any) => p.text && !/^Pitch \d/.test(p.text)).map((p: any) => ({ ...playRow(p), when: `${String(p.period?.displayValue ?? p.period?.number ?? '').replace(/ (Inning|Quarter)$/, '')} ${p.clock?.displayValue ?? ''}`.trim(), score: p.scoringPlay ? `${p.awayScore}–${p.homeScore}` : undefined }));
  if (!rows.length) return null;
  const list = [...rows].reverse(), shown = all ? list : list.slice(0, 24);
  return (
    <section className="ocard" data-full>
      <h2>{c.sport === 'soccer' ? 'Minute by minute' : 'Play by play'}</h2>
      <div className="gp-all">{shown.map((r, i) => <div key={r.k + i}>{r.head && <Score as="div" className="gp-dh">{r.head}</Score>}<RowLine r={r} /></div>)}</div>
      {list.length > 24 && <button className="btn rs-more" onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `All ${list.length}`}</button>}
      <Src />
    </section>
  );
}

/* ───────────────────────────── Around the game ───────────────────────────── */

const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="gp-dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

function Place({ c, raw, start }: { c: Cast; raw: any; start: number }) {
  const v = raw.gameInfo?.venue, img = v?.images?.[0]?.href;
  const city = [v?.address?.city, v?.address?.state ?? v?.address?.country].filter(Boolean).join(', ');
  const officials: string[] = (raw.gameInfo?.officials ?? []).map((o: any) => `${o.displayName}${o.position?.displayName ? `, ${o.position.displayName}` : ''}`);
  const rows = ([['City', city], [c.sport === 'baseball' || c.sport === 'basketball' ? 'Start' : 'Kick-off', `${dayLong(start)}, ${hhmm(start)} Rome`], ['On TV', c.tv], ['Weather', c.weather], ['Surface', v?.grass === undefined ? null : v.grass ? 'Grass' : 'Artificial turf'], ['Attendance', c.attendance?.toLocaleString('en-US')], ['Officials', officials.length ? officials.slice(0, 8).join(' · ') : null]] as [string, ReactNode][]).filter(([, x]) => x);
  return <section className="ocard"><h2>{v?.fullName ?? 'The venue'}</h2>{img && <img className="gp-venue" src={img} alt={v.fullName} loading="lazy" onError={x => { x.currentTarget.style.display = 'none'; }} />}<Facts rows={rows} /></section>;
}

function Betting({ c, raw }: { c: Cast; raw: any }) {
  const o = raw.pickcenter?.[0];
  if (!o?.details) return null;
  const ml = (v: any) => (v == null ? '–' : v > 0 ? `+${v}` : String(v));
  const rows: [string, ReactNode][] = [['Spread', o.details], ...(o.overUnder ? [['Over/under', o.overUnder] as [string, ReactNode]] : []), ...(o.awayTeamOdds?.moneyLine ? [['To win', `${c.teams.away.abbr} ${ml(o.awayTeamOdds.moneyLine)} · ${c.teams.home.abbr} ${ml(o.homeTeamOdds?.moneyLine)}`] as [string, ReactNode]] : [])];
  return <section className="ocard"><h2>The odds</h2><Facts rows={rows} /><Src>{o.provider?.name ? `${o.provider.name}, via ESPN` : 'Source: ESPN'}</Src></section>;
}

/** The tables the two teams play in, with both marked. */
function Tables({ raw, ids }: { raw: any; ids: string[] }) {
  const groups: any[] = (raw.standings?.groups ?? []).filter((g: any) => g.standings?.entries?.length);
  const COLS: [string, string][] = [['overall', 'All'], ['gamesPlayed', 'P'], ['wins', 'W'], ['ties', 'D'], ['losses', 'L'], ['vs. Conf.', 'Conf'], ['gamesBehind', 'GB'], ['pointDifferential', 'Diff'], ['points', 'Pts'], ['streak', 'Strk']];
  return (
    <>{groups.slice(0, 2).map((g, n) => {
      const es: any[] = g.standings.entries, has = (k: string) => es.some(e => e.stats?.some((s: any) => s.name === k));
      const cols = COLS.filter(([k]) => has(k) && !(k === 'ties' && raw.header.league?.slug === 'nfl' && es.every(e => e.stats.find((s: any) => s.name === 'ties')?.displayValue === '0')) && !(has('overall') && ['wins', 'losses', 'ties'].includes(k))).slice(0, 5);
      const me = (e: any) => ids.includes(String(e.id)), at = es.findIndex(me);
      return (
        <section key={n} className="ocard">
          <h2>{g.header ?? g.divisionHeader ?? 'Standings'}</h2>
          <table className="otable"><thead><tr><th>Team</th>{cols.map(([k, l]) => <th key={k} className="n">{l}</th>)}</tr></thead>
            <tbody>{es.map((e, i) => <tr key={e.id} data-more={(!me(e) && i >= 8 && Math.abs(i - at) > 1) || undefined} className={me(e) ? 'me' : ''}><td>{i + 1}. {e.team}</td>{cols.map(([k]) => <td key={k} className="n"><Score>{e.stats.find((s: any) => s.name === k)?.displayValue ?? '–'}</Score></td>)}</tr>)}</tbody></table>
        </section>
      );
    })}</>
  );
}

function Videos({ raw }: { raw: any }) {
  const list: any[] = (raw.videos ?? []).filter((v: any) => v.links?.web?.href && v.thumbnail);
  if (!list.length) return null;
  return (
    <section className="ocard"><h2>Highlights</h2>
      <div className="gp-vids">{list.slice(0, 8).map((v, i) => <a key={v.id ?? i} data-more={i >= 4 || undefined} href={v.links.web.href} target="_blank" rel="noreferrer"><img src={v.thumbnail} alt="" loading="lazy" /><Score as="div">{v.headline}</Score></a>)}</div>
      <Src />
    </section>
  );
}
