import { BumpChart } from '../components/charts';
import { LeaguePast } from '../components/Archives';
import { Score } from '../components/common';
import { ScreenTabs, useTab } from '../components/tabs';
import { LiveOcard } from '../components/LiveWidget';
import { Bowls, CfbHome, Coming, recordNow } from './CfbBlocks';
import { BowlBadge, CfpBracket, PlayoffBowls } from './CfpBracket';
import { TexasPlayoff } from './TexasBlocks';
import { CFB_TABS, CfbLogo, ConferencesScreen, HeismanScreen, HistoryScreen, HowScreen, PowerScreen, RankingsScreen, SeasonScreen, useCfbSeason, type CfbFile } from './CfbScreens';
import { Hero } from '../components/sheet';
import { usePhase } from '../core/focus';
import { useData } from '../core/store';
import { DAY, countdown, dayLong, dayShort, hhmm, isNight, newsTime } from '../core/time';
import { TEXAS, type RankRow } from '../sources/cfb';

/** College football: Top 25 race now, the 12-team playoff and every bowl later. */
export function CfbPage() {
  const { cfb, events, news, now } = useData(), phase = usePhase('cfb');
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
  const onNow = nextCfp?.state === 'in' ? events.find(e => e.espn?.id === nextCfp.id) : undefined;
  const kickoff = onNow ? <LiveOcard e={onNow} /> : nextCfp ? (
    <section className="ocard">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}><div className="lab">Next in the playoff</div><BowlBadge g={nextCfp} size={44} /></div>
      <h3 style={{ margin: '4px 0' }}>{nextCfp.teams.some(t => t.id) ? nextCfp.teams.map(t => (t.id ? t.name : 'TBD')).join(' v ') : nextCfp.cfp}</h3>
      <div className="when" style={{ fontSize: 13, color: 'var(--o-ink2)' }}>{[nextCfp.cfp, nextCfp.cfp === 'First Round' || nextCfp.bowl === nextCfp.cfp ? null : nextCfp.bowl, nextCfp.tv].filter(Boolean).join(' · ')}<br />{nextCfp.venue && <>{nextCfp.venue}, {nextCfp.city}<br /></>}{dayLong(nextCfp.start)} · {nextCfp.timeValid ? `${hhmm(nextCfp.start)} Rome` : 'time to come'}</div>
      <div className="s-cd">{countdown(nextCfp.start - now)}<small>until kickoff</small></div>
    </section>
  ) : <section className="ocard"><div className="lab">College Football Playoff</div><h3>Season complete</h3></section>;
  const bracket = cfpGames.length > 0 && (
    <section className="ocard cfp" data-full>
      <CfpBracket games={cfpGames} now={now} />
      <div className="osrc">{seeded ? '' : 'Teams appear once the committee seeds the field on Selection Sunday. '}Times in Rome time. Source: ESPN</div>
    </section>
  );

  return (
    <>
      <Hero id="cfb" dek={cfb.bowlTime ? `Bowl season ${cfb.season}. ${nextCfp ? `Next in the 12-team playoff: ${nextCfp.cfp}${nextCfp.cfp === 'First Round' ? '' : `, ${nextCfp.bowl}`}, ${dayLong(nextCfp.start)}.` : 'The playoff is over.'}` : `Week ${cfb.week ?? ''} of the ${cfb.season} season. ${cfb.cfp ? 'The playoff committee has released its rankings.' : 'The first playoff committee rankings arrive in November.'} The 12-team playoff starts ${cfb.firstGame ? dayLong(cfb.firstGame) : 'in December'}.`} />
      <ScreenTabs tabs={CFB_TABS} tab={tab} set={setTab} label="College football screens" />
      {tab === 'home' ? <CfbHome d={season} cfb={cfb} news={myNews} now={now} go={setTab} next={kickoff} bracket={seeded && phase.kind === 'peak' ? bracket : null} />
        : tab === 'playoff' ? <>
          {bracket || <section className="ocard"><p className="dek">The bracket appears in December.</p></section>}
          {kickoff}
          <TexasPlayoff d={season} post={cfb.post} />
          <Coming post={cfb.post.filter(g => g.cfp)} now={now} head={<h2>Still to play</h2>} shown={6} />
          <PlayoffBowls games={cfpGames} />
        </>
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
              <div><b>{e.title}</b>{e.place && <small>{e.place}</small>}{e.state !== 'pre' && <Score as="div"><small>{e.away?.score}–{e.home?.score} · {e.state === 'in' ? e.clock : 'Final'}</small></Score>}</div>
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
