import { LeMansPast, WecPast } from '../components/Archives';
import { Score, Tbc } from '../components/common';
import { Hero } from '../components/sheet';
import { Theatre } from '../components/Theatre';
import { ScreenTabs, useTab } from '../components/tabs';
import { useData } from '../core/store';
import { CrewPoints, EveryResult, Gt3Points, LeMansCards, LeMansNext, MakePoints, SeasonTally, SeasonWinners, WecHome, WecTitles } from './WecBlocks';
import { CarsScreen, HowScreen, PowerScreen, SeasonScreen, WEC_TABS, useWecSeason } from './WecScreens';
import { countdown, dayLong, dayShort, hhmm, newsTime } from '../core/time';
import { crew as shortNames, roundOf, type WecRace, type WecResult, type WecRow } from '../sources/wec';

/** FIA WEC and Le Mans: weekend schedule by session, official results, both championships. */
export function WecPage() {
  const { wec, news, now } = useData();
  const [tab, setTab] = useTab(WEC_TABS);
  const wecSeason = useWecSeason();
  if (!wec) return <Hero id="wec" dek="Loading the World Endurance Championship…" />;
  const season = wec.races.filter(r => r.year === wec.season);
  const raceStart = (r: WecRace) => Date.parse(r.sessions.find(s => s.kind === 'race')?.start ?? r.end ?? r.start ?? '');
  // Current weekend: from first session until 8 hours after the race start (24 h races: 26 h)
  const weekend = wec.races.find(r => {
    const first = Date.parse(r.sessions[0]?.start ?? ''), race = raceStart(r);
    return now >= first - 2 * 86400e3 && now <= race + (/24 Hours/.test(r.name) ? 26 : 8) * 3600e3;
  });
  const next = weekend ?? wec.races.find(r => raceStart(r) > now);
  const nextSession = next?.sessions.find(s => Date.parse(s.start) > now - 3600e3);
  const st = wec.standings;
  const leader = st?.hypercarDrivers[0], second = st?.hypercarDrivers[1];
  const manuf = st?.hypercarManufacturers ?? [];
  const lastRound = Object.keys(wec.results).map(Number).sort((a, b) => b - a).find(k => wec.results[k].sessions.length);
  const latest = lastRound ? latestSession(wec.results[lastRound].sessions) : null;
  // Over the winter fiawec.com lists only the next season: the rounds raced are known from their results
  const latestRace = lastRound ? season[lastRound - 1] ?? { name: wec.results[lastRound].event } : null;
  const roundsLeft = season.filter(r => raceStart(r) > now).length;
  const leMans = wec.races.find(r => /24 Hours of Le Mans/.test(r.name) && raceStart(r) > now);
  const myNews = news.filter(n => n.passion === 'wec').slice(0, 16);

  const calYear = next?.year ?? wec.season, calendar = wec.races.filter(r => r.year === calYear);
  const run = wecSeason?.rounds.length ?? 0, status = next && next.year !== wec.season ? `${wec.season}, finished` : `${wec.season}, ${run} of ${season.length || run} rounds run`;
  const lead = (
    <section className="ocard s-next">
          <div className="lab">{weekend ? 'Race weekend · next session' : 'Next session'}</div>
          {nextSession && next ? (
            <>
              <h3>{nextSession.name}<Tbc e={nextSession} /></h3>
              <div className="when">{next.name} · {dayLong(Date.parse(nextSession.start))} · {nextSession.tbc ? 'time TBC' : `${hhmm(Date.parse(nextSession.start))} Rome`}</div>
              <div className="s-cd">{Date.parse(nextSession.start) > now ? countdown(Date.parse(nextSession.start) - now) : 'Running'}<small>{Date.parse(nextSession.start) > now ? 'T-minus' : 'Session in progress'}</small></div>
            </>
          ) : <div>Season complete.</div>}
    </section>
  );
  const latestCard = latest && latestRace && (
    <section className="ocard">
      <div className="lab">Latest race · {latestRace.name}{latest.final ? '' : latest.hour ? ` · after hour ${latest.hour}` : <b style={{ color: '#ff453a' }}> · still running, not the result</b>}</div>
      <Podium rows={latest.rows} />
      <div className="osrc">Source: fiawec.com</div>
    </section>
  );
  const schedule = next && (
    <section className="ocard" data-full={weekend ? true : undefined}>
      <h2>{next.name} · weekend schedule</h2>
      <p className="dek">Rome time, with the class each session is for.{next.provisional ? ' Provisional: most times are not set yet.' : ''}</p>
      <Schedule race={next} results={next.year === wec.season ? wec.results[String(roundOf(wec, next))]?.sessions ?? [] : []} now={now} />
      <div className="osrc">Source: fiawec.com</div>
    </section>
  );

  return (
    <>
      <Hero id="wec" dek={`${next ? `${weekend ? 'This weekend' : 'Next'}: ${next.name}, round ${roundOf(wec, next)} of ${wec.races.filter(r => r.year === next.year).length}${next.year !== wec.season ? ` of the ${next.year} season` : ''}. ` : ''}${manuf[0] ? `${manuf[0].name} ${next && next.year !== wec.season ? `won the ${wec.season} Hypercar manufacturers' title` : 'leads the Hypercar manufacturers'} by ${(manuf[0].points ?? 0) - (manuf[1]?.points ?? 0)} points` : ''}${leader ? `; ${shortNames(leader.names)} ${next && next.year !== wec.season ? 'are the drivers\' champions' : 'lead the drivers'}.` : '.'}`} />
      <ScreenTabs tabs={WEC_TABS} tab={tab} set={setTab} label="WEC screens" />
      {tab === 'home' ? <WecHome wec={wec} d={wecSeason} status={status} news={myNews} now={now} go={setTab} next={lead} latest={latestCard} leMans={leMans} />
        : tab === 'how' ? <HowScreen />
        : tab !== 'now' ? (!wecSeason ? <section className="ocard"><p className="dek">Loading the season…</p></section>
        : tab === 'power' ? <PowerScreen d={wecSeason} wec={wec} />
        : tab === 'cars' ? <CarsScreen d={wecSeason} />
        : tab === 'history' ? <><WecTitles d={wecSeason} /><WecPast /></>
        : <>{leMans && <LeMansNext race={leMans} d={wecSeason} now={now} head={<div className="lab">24 Hours of Le Mans {leMans.year}</div>} />}<LeMansCards d={wecSeason} /><LeMansPast /></>) : <>
      {weekend && schedule}
      {weekend && latest && latestRace && !latest.final && (
        <section className="ocard" data-full>
          <h2>{latestRace.name}: {latest.session} {latest.hour ? `after hour ${latest.hour}` : 'so far, not the result'}</h2>
          <div className="tm-pair">
            <ClassTable title="Hypercar" rows={latest.rows.filter(r => /HYPERCAR/i.test(r.cls)).slice(0, 10)} />
            <ClassTable title="LMGT3" rows={latest.rows.filter(r => /GT3/i.test(r.cls)).slice(0, 10)} />
          </div>
        </section>
      )}

      {lead}
      {latestCard}
      {leader && <section className="ocard">
        <div className="lab">Hypercar drivers' championship · {wec.season}{roundsLeft || (next && next.year === wec.season) ? '' : ' final'}</div>
        <div className="kpis">
          <div className="kpi"><Score as="b">{leader.points}</Score><span>{shortNames(leader.names)}</span></div>
          <div className="kpi"><Score as="b">+{(leader.points ?? 0) - (second?.points ?? 0)}</Score><span>Ahead of {second ? shortNames(second.names) : 'P2'}</span></div>
          <div className="kpi"><b>{roundsLeft}</b><span>Rounds left</span></div>
        </div>
      </section>}
      {!weekend && schedule}
      {leMans && <LeMansNext race={leMans} d={wecSeason} now={now} head={<div className="lab">24 Hours of Le Mans {leMans.year}</div>} />}
      <CrewPoints wec={wec} shown={10} head={<h2>Hypercar drivers, {wec.season}</h2>} />
      <MakePoints wec={wec} head={<h2>Hypercar manufacturers, {wec.season}</h2>} />
      <Gt3Points wec={wec} d={wecSeason} shown={10} head={<h2>LMGT3, {wec.season}</h2>} />
      {wecSeason && <SeasonWinners wec={wec} d={wecSeason} head={<h2>Race winners, {wec.season}</h2>} />}
      <section className="ocard">
        <h2>From the wire</h2>
        <div className="onews">{myNews.map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>

      {calendar.length > 0 && <section className="ocard" data-full>
        <h2>The {calYear} calendar</h2>
        <div className="tm-pair" style={{ gap: 24, alignItems: 'stretch' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}><div className="map f1-map"><Theatre open={() => {}} only="wec" initial="world" keep={new Set(calendar.map(r => r.slug))} /></div><SeasonTally wec={wec} /></div>
            <div className="olist">
              {calendar.map((r, i) => { const t = raceStart(r); return (
                <div key={r.slug} className={`r${t < now ? ' past' : ''}`}>
                  <time>R{i + 1}<small>{dayShort(t)}</small></time>
                  <div><b>{r.name}</b>{t > now && t - now < 14 * 86400e3 && <small>in {countdown(t - now)}</small>}</div>
                  <span className="x"><a href={r.url} target="_blank" rel="noreferrer">Info</a></span>
                </div>
              ); })}
            </div>
        </div>
        <div className="osrc">Sources: fiawec.com, Wikipedia</div>
      </section>}
      {wecSeason && <SeasonScreen d={wecSeason} />}
      <EveryResult wec={wec} d={wecSeason} />
      </>}
    </>
  );
}

/** Most recent classification: the race (latest hour) if run, otherwise the last session. */
function latestSession(sessions: WecResult[]) {
  return sessions[sessions.length - 1] ?? null;
}

function Podium({ rows }: { rows: WecRow[] }) {
  const hyper = rows.filter(r => /HYPERCAR/i.test(r.cls)).slice(0, 3);
  return (
    <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
      {hyper.map(r => (
        <Score as="div" key={r.number}>
          <span style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
            <b style={{ fontSize: 20, width: 22 }}>{r.pos === hyper[0].pos ? 1 : hyper.indexOf(r) + 1}</b>
            <span><b>#{r.number} {r.team}</b><br /><small style={{ color: 'var(--o-ink3)' }}>{r.vehicle} · {shortNames(r.drivers)}</small></span>
          </span>
        </Score>
      ))}
    </div>
  );
}

function Schedule({ race, results, now }: { race: WecRace; results: WecResult[]; now: number }) {
  const days = new Map<string, typeof race.sessions>();
  race.sessions.forEach(s => { const k = dayLong(Date.parse(s.start)); days.set(k, [...(days.get(k) ?? []), s]); });
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 18 }}>
      {[...days.entries()].map(([day, list]) => (
        <div key={day}>
          <div className="lab">{day}</div>
          <div className="olist">
            {list.map(s => {
              const t = Date.parse(s.start);
              const res = results.find(x => x.session.toLowerCase() === s.name.split(' · ')[0].toLowerCase());
              const cls = /LMGT3|LMP2/i.test(s.name) ? 'GT3' : 'HYPERCAR';
              const p1 = res?.rows.find(r => (cls === 'GT3' ? /GT3/i : /HYPERCAR/i).test(r.cls)) ?? res?.rows[0];
              const live = !res?.final && now >= t && now < t + (s.kind === 'race' ? 7 : 1) * 3600e3;
              return (
                <div key={s.name + s.start} className="r" style={{ gridTemplateColumns: '58px 1fr', opacity: res?.final ? 0.8 : 1 }}>
                  <time>{s.tbc ? 'TBC' : hhmm(t)}</time>
                  <div>
                    <b style={{ fontWeight: s.kind === 'race' ? 700 : 550 }}>{s.name}</b>
                    {live && <small style={{ color: '#ff453a' }}>● Live{res?.hour ? ` · after hour ${res.hour}: #${p1?.number} leads` : res && p1 ? ` · #${p1.number} leads at the last reading` : ''}</small>}
                    {res?.final && p1 && <Score as="span"><small>P1 #{p1.number} {p1.team}{p1.bestLap && s.kind !== 'race' ? ` · ${p1.bestLap}` : ''}</small></Score>}
                    {!res && !live && t > now && <small>in {countdown(t - now)}</small>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function ClassTable({ title, rows }: { title: string; rows: WecRow[] }) {
  if (!rows.length) return <div />;
  return (
    <div style={{ minWidth: 0 }}>
      <div className="lab">{title}</div>
      <div style={{ overflowX: 'auto' }}>
        <table className="otable">
          <thead><tr><th>#</th><th>Car</th><th>Drivers</th><th className="n">Laps</th><th className="n">Gap</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.number}>
                <td>{i + 1}</td>
                <td><b>#{r.number}</b> {r.team}<br /><small style={{ color: 'var(--o-ink3)' }}>{r.vehicle}</small></td>
                <td><Score>{shortNames(r.drivers)}</Score></td>
                <td className="n">{r.laps ?? ''}</td>
                <td className="n"><Score>{i === 0 ? '' : classGap(r, rows[0])}</Score></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** "6:01'01.299" or "1'31.159" -> seconds */
const secs = (t?: string) => {
  const m = t?.match(/^(?:(\d+):)?(\d+)'(\d+(?:\.\d+)?)$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
};

/** Gap to the class leader: laps down, or time behind on the same lap (best lap in practice and qualifying). */
function classGap(r: WecRow, lead: WecRow) {
  if (r.laps && lead.laps && r.laps < lead.laps) return `+${lead.laps - r.laps} lap${lead.laps - r.laps > 1 ? 's' : ''}`;
  const a = secs(r.time) ?? secs(r.bestLap), b = secs(lead.time) ?? secs(lead.bestLap);
  return a != null && b != null ? `+${(a - b).toFixed(3)}` : r.status;
}
