import { BumpChart } from '../components/charts';
import { LeaguePast } from '../components/Archives';
import { Score, Tbc } from '../components/common';
import { ScreenTabs, useTab } from '../components/tabs';
import { Bowls, CfbHome, recordNow } from './CfbBlocks';
import { TexasPlayoff } from './TexasBlocks';
import { CFB_TABS, CfbLogo, ConferencesScreen, HeismanScreen, HistoryScreen, HowScreen, PowerScreen, RankingsScreen, SeasonScreen, useCfbSeason, type CfbFile } from './CfbScreens';
import { Hero } from '../components/sheet';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, hhmm, isNight, newsTime } from '../core/time';
import { TEXAS, type CfpRound, type PostGame, type RankRow } from '../sources/cfb';

const ROUNDS: CfpRound[] = ['First Round', 'Quarterfinal', 'Semifinal', 'National Championship'];

/** College football: Top 25 race now, the 12-team playoff and every bowl later. */
export function CfbPage() {
  const { cfb, events, news, now } = useData();
  const [tab, setTab] = useTab(CFB_TABS);
  const season = useCfbSeason();
  if (!cfb) return <Hero id="cfb" dek="Loading college football…" />;
  const ranked = new Set(cfb.ap.map(r => r.id));
  const matchups = events.filter(e => (e.passion === 'cfb' || e.passion === 'texas') && e.start > now - 4 * 3600e3 && e.start < now + 9 * DAY
    && (e.sub === 'Top 25 matchup' || (!!e.home?.id && !!e.away?.id && ranked.has(e.home.id) && ranked.has(e.away.id))));
  const cfpGames = cfb.post.filter(g => g.cfp);
  const texas = cfb.ap.find(r => r.id === TEXAS);
  const poll = cfb.cfp ?? cfb.ap;
  const nextCfp = cfpGames.find(g => g.state !== 'post');
  const top = poll.slice(0, 10).map(r => r.id);
  const ids = [...new Set([...top, TEXAS])];
  const weeks = cfb.history.map(h => h.week);
  const series = ids.map(id => ({
    id, name: cfb.names[id] ?? id, color: id === TEXAS ? 'var(--oc-usa)' : undefined,
    ranks: cfb.history.map(h => h.ranks[id] ?? null),
  }));
  const myNews = news.filter(n => n.passion === 'cfb' || n.passion === 'texas').slice(0, 16);

  const seeded = cfpGames.some(g => g.teams.some(t => t.id));
  const kickoff = nextCfp ? (
    <section className="ocard">
      <div className="lab">Next in the playoff</div>
      <h3 style={{ margin: '4px 0' }}>{nextCfp.teams.some(t => t.id) ? nextCfp.teams.map(t => (t.id ? t.name : 'TBD')).join(' v ') : nextCfp.cfp}</h3>
      <div className="when" style={{ fontSize: 13, color: 'var(--o-ink2)' }}>{[nextCfp.cfp, nextCfp.cfp === 'First Round' || nextCfp.bowl === nextCfp.cfp ? null : nextCfp.bowl, nextCfp.tv].filter(Boolean).join(' · ')}<br />{dayLong(nextCfp.start)} · {nextCfp.timeValid ? `${hhmm(nextCfp.start)} Rome` : 'time to come'}</div>
      {nextCfp.state === 'in' ? <Score as="div"><b style={{ fontSize: 28 }}>{nextCfp.teams.map(t => t.score).join('–')}</b></Score> : <div className="s-cd">{countdown(nextCfp.start - now)}<small>until kickoff</small></div>}
    </section>
  ) : <section className="ocard"><div className="lab">College Football Playoff</div><h3>Season complete</h3></section>;
  const bracket = cfpGames.length > 0 && (
    <section className="ocard" data-full>
      <h2>The 12-team playoff</h2>
      <p className="dek">First round on campus, quarterfinals and semifinals in the New Year's Six bowls, then the final.{seeded ? '' : ' Teams appear once the committee seeds the field on Selection Sunday.'} Times in Rome time.</p>
      <Bracket games={cfpGames} now={now} />
      <div className="osrc">Source: ESPN</div>
    </section>
  );

  return (
    <>
      <Hero id="cfb" dek={cfb.bowlTime ? `Bowl season ${cfb.season}. ${nextCfp ? `Next in the 12-team playoff: ${nextCfp.cfp}${nextCfp.cfp === 'First Round' ? '' : `, ${nextCfp.bowl}`}, ${dayLong(nextCfp.start)}.` : 'The playoff is over.'}` : `Week ${cfb.week ?? ''} of the ${cfb.season} season. ${cfb.cfp ? 'The playoff committee has released its rankings.' : 'The first playoff committee rankings arrive in November.'} The 12-team playoff starts ${cfb.firstGame ? dayLong(cfb.firstGame) : 'in December'}.`} />
      <ScreenTabs tabs={CFB_TABS} tab={tab} set={setTab} label="College football screens" />
      {tab === 'home' ? <CfbHome d={season} cfb={cfb} news={myNews} now={now} go={setTab} next={kickoff} />
        : tab !== 'now' ? (!season ? <section className="ocard"><p className="dek">Loading the season…</p></section>
        : tab === 'power' ? <PowerScreen d={season} />
        : tab === 'rankings' ? <RankingsScreen d={season} />
        : tab === 'conferences' ? <ConferencesScreen d={season} />
        : tab === 'heisman' ? <HeismanScreen d={season} />
        : tab === 'history' ? <><HistoryScreen d={season} /><LeaguePast id="cfb" /></>
        : <HowScreen d={season} />) : <>
      {seeded && bracket}

      {kickoff}
      <section className="ocard">
        <div className="lab">Texas Longhorns</div>
        <div className="kpis">
          <div className="kpi"><Score as="b">{texas ? `#${texas.rank}` : 'NR'}</Score><span>AP poll</span></div>
          <div className="kpi"><Score as="b">{recordNow(season, TEXAS) ?? texas?.record ?? '–'}</Score><span>Record</span></div>
          <div className="kpi"><b>{texas?.prev ? (texas.prev > texas.rank ? `▲${texas.prev - texas.rank}` : texas.prev < texas.rank ? `▼${texas.rank - texas.prev}` : '=') : '–'}</b><span>Since last week</span></div>
        </div>
      </section>
      {(!cfb.bowlTime || matchups.length > 0) && <section className="ocard">
        <h2>Top 25 matchups</h2>
        <div className="olist">
          {matchups.map((e, i) => (
            <div key={e.id} className="r" data-more={i >= 4 || undefined}>
              <time>{dayShort(e.start)}<small>{hhmm(e.start)}{isNight(e.start) ? ' · night' : ''}</small></time>
              <div><b>{e.title}</b>{e.state !== 'pre' && <Score as="div"><small>{e.away?.score}–{e.home?.score} · {e.state === 'in' ? e.clock : 'Final'}</small></Score>}</div>
            </div>
          ))}
          {!matchups.length && <div style={{ color: 'var(--o-ink3)' }}>No ranked-vs-ranked games this week.</div>}
        </div>
      </section>}
      <TexasPlayoff d={season} post={cfb.post} />

      {weeks.length > 1 && (
        <section className="ocard" data-wide>
          <h2>How the top of the poll moved</h2>
          <p className="dek">AP rank each week for today's top ten, plus Texas in orange. Hover a line to follow one team.</p>
          <BumpChart weeks={weeks} series={series} maxRank={Math.min(25, Math.max(10, Math.ceil(Math.max(...series.flatMap(x => x.ranks.filter((r): r is number => r != null))) / 5) * 5))} />
          <div className="osrc">Source: AP poll via ESPN</div>
        </section>
      )}
      <Poll title={cfb.cfp ? 'Playoff committee ranking' : 'AP Top 25'} rows={poll} d={season} />
      {cfb.cfp && <Poll title="AP Top 25" rows={cfb.ap} d={season} />}
      <section className="ocard">
        <h2>From the wire</h2>
        <div className="onews">{myNews.map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>

      {!seeded && bracket}
      <Bowls post={cfb.post} now={now} />
      {season && <SeasonScreen d={season} />}
      </>}
    </>
  );
}

/** Where a game sits in the bracket, top to bottom, from the seeds in it: every winner then moves straight across. */
const SLOTS = [[1, 8, 9], [4, 5, 12], [2, 7, 10], [3, 6, 11]];
const slot = (g: PostGame) => { const at = g.teams.map(t => SLOTS.findIndex(x => t.id && x.includes(t.seed ?? 0))).filter(i => i >= 0); return at.length ? Math.min(...at) : 1.5; };

function Bracket({ games, now }: { games: PostGame[]; now: number }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ROUNDS.length}, minmax(180px, 1fr))`, gap: 16, minWidth: 760 }}>
        {ROUNDS.map(round => (
          <div key={round} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="lab" style={{ marginBottom: 0 }}>{round}</div>
            <div style={{ display: 'grid', gap: 10, alignContent: 'space-around', flex: 1 }}>
            {games.filter(g => g.cfp === round).sort((a, b) => slot(a) - slot(b) || a.start - b.start).map(g => <GameBox key={g.id} g={g} now={now} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function GameBox({ g, now }: { g: PostGame; now: number }) {
  return (
    <div style={{ border: '1px solid var(--o-line)', borderRadius: 10, padding: '8px 10px', fontFamily: 'var(--f-chart)', display: 'grid', gap: 4 }}>
      <div style={{ fontSize: 11, color: 'var(--o-ink3)' }}>
        {g.cfp === 'First Round' ? 'On campus' : g.bowl} · {dayShort(g.start)} {g.timeValid ? hhmm(g.start) : ''}{!g.timeValid && <Tbc e={{ tbc: true }} />}
      </div>
      {g.teams.map((t, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, opacity: g.state === 'post' && !t.winner ? 0.45 : 1 }}>
          <span style={{ width: 16, color: 'var(--o-ink3)', fontSize: 11 }}>{t.seed ?? ''}</span>
          <b style={{ flex: 1, color: t.id === TEXAS ? 'var(--oc-usa)' : t.id ? 'var(--o-ink)' : 'var(--o-ink3)', fontWeight: t.id ? 600 : 400 }}>{t.id ? t.name : 'TBD'}</b>
          {g.state !== 'pre' && <Score>{t.score}</Score>}
        </div>
      ))}
      {g.state === 'pre' && <div style={{ fontSize: 11, color: 'var(--o-ink3)' }}>{[g.tv, `in ${countdown(g.start - now)}`].filter(Boolean).join(' · ')}</div>}
    </div>
  );
}

function Poll({ title, rows, d }: { title: string; rows: RankRow[]; d: CfbFile | null }) {
  return (
    <div className="ocard">
      <h2>{title}</h2>
      <table className="otable">
        <thead><tr><th>#</th><th>Team</th><th className="n">W–L</th><th className="n">Move</th></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const mv = r.prev ? r.prev - r.rank : 0;
            return (
              <tr key={r.id} data-more={i >= 10 || undefined} className={r.id === TEXAS ? 'me' : ''}>
                <td>{r.rank}</td><td><CfbLogo t={d?.teams.find(t => t.id === r.id)} />{r.name}</td><td className="n">{recordNow(d, r.id) ?? r.record}</td>
                <td className="n" style={{ color: mv > 0 ? 'var(--oc-out)' : mv < 0 ? 'var(--oc-mil)' : 'var(--o-ink3)' }}>{r.prev ? (mv > 0 ? `▲${mv}` : mv < 0 ? `▼${-mv}` : '–') : 'new'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="osrc">Source: ESPN; records up to today</div>
    </div>
  );
}
