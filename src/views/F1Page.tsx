import { useState } from 'react';
import { F1Archive } from '../components/Archives';
import { Score } from '../components/common';
import { Hero } from '../components/sheet';
import { Theatre } from '../components/Theatre';
import { Chips, ScreenTabs, useTab } from '../components/tabs';
import { useData } from '../core/store';
import { countdown, dayLong, dayShort, hhmm, newsTime } from '../core/time';
import type { F1Race, F1Session } from '../sources/f1';
import { useF1Season } from '../sources/f1Season';
import { F1Home, PointsCard, SeasonWins, TitleFight } from './F1Blocks';
import { CircuitsScreen, DriversScreen, F1_TABS, HistoryScreen, HowScreen, PowerScreen, SeasonScreen } from './F1Screens';

const surname = (n: string) => n.split(' ').slice(-1)[0];

/** Formula 1: every session in Rome time, the running order, both championships. */
export function F1Page() {
  const { f1, news, now } = useData();
  const [tab, setTab] = useTab(F1_TABS);
  const season = useF1Season();
  const [calPick, setCal] = useState<number | null>(null);
  if (!f1) return <Hero id="f1" dek="Loading Formula 1…" />;
  const races = f1.races.filter(r => !r.cancelled);
  const raceStart = (r: F1Race) => r.sessions.find(s => s.key === 'Race')?.start ?? r.sessions[r.sessions.length - 1]?.start ?? 0;
  // The weekend in focus: the one in progress, else the next one (of next season once this one is over)
  const coming = [...races, ...(f1.next?.races.filter(r => !r.cancelled) ?? [])];
  const weekend = coming.find(r => now >= (r.sessions[0]?.start ?? 0) - 2 * 86400e3 && now <= raceStart(r) + 6 * 3600e3) ?? coming.find(r => raceStart(r) > now);
  const ofNext = weekend && weekend.season !== f1.season;
  const cal = f1.next && (calPick ?? f1.next.season) === f1.next.season ? f1.next : { season: f1.season, races: f1.races };
  const nextSession = weekend?.sessions.find(s => s.state !== 'post');
  const liveSession = races.flatMap(r => r.sessions).find(s => s.state === 'in');
  const done = races.filter(r => r.sessions.find(s => s.key === 'Race')?.state === 'post');
  const lastRace = done[done.length - 1];
  const left = races.filter(r => raceStart(r) > now);
  const sprintsLeft = left.filter(r => r.sessions.some(s => s.key === 'SR')).length;
  const maxLeft = left.length * 25 + sprintsLeft * 8;
  const [p1, p2] = f1.drivers;
  const gap = p1 && p2 ? p1.points - p2.points : 0;
  const myNews = news.filter(n => n.passion === 'f1').slice(0, 16);

  const active = weekend && now >= (weekend.sessions[0]?.start ?? 0) - 5 * 86400e3;
  const order = lastRace?.sessions.find(s => s.key === 'Race')?.order ?? [];
  const lead = (
    <section className="ocard s-next">
          <div className="lab">{liveSession ? <span style={{ color: '#ff453a' }}>● Live · {liveSession.detail}</span> : 'Next session'}</div>
          {nextSession && weekend ? (
            <>
              <h3>{weekend.short} · {nextSession.name}</h3>
              <div className="when">{dayLong(nextSession.start)} · {hhmm(nextSession.start)} Rome · {weekend.circuit}</div>
              <div className="s-cd">{nextSession.state === 'in' ? 'Running' : countdown(nextSession.start - now)}<small>{nextSession.state === 'in' ? 'Session in progress' : 'T-minus'}</small></div>
            </>
          ) : <div>Season complete.</div>}
    </section>
  );
  const latest = lastRace && order.length > 0 && (
    <section className="ocard">
      <div className="lab">Latest race · {lastRace.short} · {dayShort(raceStart(lastRace))}</div>
      <Score as="div">{order.slice(0, 10).map((x, i) => <div key={x} data-more={i >= 3 || undefined} style={{ display: 'grid', gridTemplateColumns: '22px 1fr', gap: 8, fontSize: i < 3 ? 17 : 13, lineHeight: 1.7 }}><b style={{ color: ['var(--o-gold)', 'var(--o-ink2)', '#b0764a'][i] ?? 'var(--o-ink3)' }}>{i + 1}</b><b style={{ fontWeight: i < 3 ? 700 : 400 }}>{x}</b></div>)}</Score>
      <div className="osrc">Source: ESPN</div>
    </section>
  );
  const schedule = weekend && (
    <section className="ocard" data-full={active || undefined}>
      <h2>{weekend.short} · weekend schedule</h2>
      <p className="dek">{weekend.circuit}, {weekend.city}. Rome time{active ? '; finished sessions show the top three, the live one its running order' : ''}.</p>
      <Weekend race={weekend} now={now} />
    </section>
  );
  const run = done.length, status = `${f1.season}, ${!left.length ? 'finished' : run ? `${run} of ${races.length} races run` : 'about to start'}`;

  return (
    <>
      <Hero id="f1" dek={`${weekend ? `${weekend.short} ${liveSession ? 'is live' : now >= (weekend.sessions[0]?.start ?? 0) ? 'this weekend' : 'is next'}: round ${(ofNext ? f1.next!.races : races).indexOf(weekend) + 1} of ${(ofNext ? f1.next!.races : races).length}${ofNext ? ` of the ${weekend.season} season` : ''}. ` : ''}${p1 && !left.length ? `${p1.name} won the ${f1.season} title, ${gap} points ahead of ${p2 ? surname(p2.name) : ''}.` : p1 ? `${p1.name} leads ${p2 ? surname(p2.name) : ''} by ${gap} points with ${maxLeft} still available${gap > maxLeft ? ' — the title is decided' : gap > maxLeft - 25 ? ' and can clinch at the next race' : ''}.` : ''}`} />
      <ScreenTabs tabs={F1_TABS} tab={tab} set={setTab} label="Formula 1 screens" />
      {tab === 'home' ? <F1Home d={season} f1={f1} status={status} news={myNews} now={now} go={setTab} next={lead} latest={latest} weekend={active ? null : schedule} />
        : tab !== 'now' ? (!season ? <section className="ocard"><p className="dek">Loading the season…</p></section>
        : tab === 'power' ? <PowerScreen d={season} />
        : tab === 'drivers' ? <DriversScreen d={season} />
        : tab === 'circuits' ? <CircuitsScreen d={season} />
        : tab === 'history' ? <><HistoryScreen d={season} /><F1Archive /></>
        : <HowScreen d={season} />) : <>
      {liveSession && <OrderCard title="Running order" s={liveSession} live />}
      {active && schedule}

      {lead}
      {latest}
      <section className="ocard">
          <div className="lab">Drivers' championship{left.length ? '' : ` · ${f1.season} final`}</div>
          {p1 && (
            <div className="kpis">
              <div className="kpi"><Score as="b">{p1.points}</Score><span>{surname(p1.name)}</span></div>
              <div className="kpi"><Score as="b">+{gap}</Score><span>Gap to {p2 ? surname(p2.name) : 'P2'}</span></div>
              <div className="kpi"><b>{maxLeft}</b><span>Points left ({left.length} GP{sprintsLeft ? `, ${sprintsLeft} sprint` : ''})</span></div>
            </div>
          )}
      </section>
      {!active && schedule}
      <PointsCard d={season} rows={f1.drivers} shown={10} head={<h2>Drivers, {f1.season}</h2>} />
      <PointsCard d={season} rows={f1.constructors} teams shown={11} head={<h2>Constructors, {f1.season}</h2>} />
      {season && <TitleFight d={season} />}
      <section className="ocard">
        <h2>From the wire</h2>
        <div className="onews">{myNews.map((n, i) => <a key={n.id} data-more={i >= 4 || undefined} className="r" href={n.url} target="_blank" rel="noreferrer"><time>{newsTime(n.time, now)} · {n.source}</time><p>{n.title}</p></a>)}</div>
      </section>

      <section className="ocard" data-full>
        <h2>The {cal.season} calendar</h2>
        {f1.next && <Chips label="Season" items={[{ k: f1.next.season, label: String(f1.next.season) }, { k: f1.season, label: String(f1.season) }]} value={cal.season} set={setCal} />}
        <div className="tm-pair" style={{ gap: 24, alignItems: 'stretch' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}><div className="map f1-map"><Theatre open={() => {}} only="f1" initial="world" /></div>{season && <SeasonWins d={season} />}</div>
          <div className="olist" style={{ display: 'block', columns: '250px 2', columnGap: 24 }}>
            {cal.races.map(r => {
              const race = r.sessions.find(s => s.key === 'Race'), q = r.sessions.find(s => s.key === 'Qual');
              const t = raceStart(r);
              return (
                <div key={r.id} style={{ breakInside: 'avoid' }} className={`r${t < now ? ' past' : ''}`}>
                  <time>{r.cancelled ? '–' : `R${cal.races.filter(x => !x.cancelled).indexOf(r) + 1}`}<small>{dayShort(t)}</small></time>
                  <div>
                    <b style={{ textDecoration: r.cancelled ? 'line-through' : 'none' }}>{r.short}</b>
                    <small>{r.cancelled ? 'Cancelled' : race?.state === 'post' ? <Score>Winner {race.order[0]}{q?.order[0] ? ` · pole ${q.order[0]}` : ''}</Score> : `${r.circuit}${t - now < 14 * 86400e3 ? ` · in ${countdown(t - now)}` : ''}`}</small>
                  </div>
                  <span className="x">{r.sessions.some(s => s.key === 'SR') ? 'Sprint' : ''}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="osrc">Sources: ESPN, OpenF1</div>
      </section>
      {season && <SeasonScreen d={season} />}
      </>}
    </>
  );
}

function Weekend({ race, now }: { race: F1Race; now: number }) {
  const days = new Map<string, F1Session[]>();
  race.sessions.forEach(s => { const k = dayLong(s.start); days.set(k, [...(days.get(k) ?? []), s]); });
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 18 }}>
      {[...days.entries()].map(([day, list]) => (
        <div key={day}>
          <div className="lab">{day}</div>
          <div className="olist">
            {list.map(s => (
              <div key={s.key} className="r" style={{ gridTemplateColumns: '54px 1fr' }}>
                <time>{hhmm(s.start)}</time>
                <div>
                  <b style={{ fontWeight: s.key === 'Race' ? 700 : 550 }}>{s.name}</b>
                  {s.state === 'in' && <small style={{ color: '#ff453a' }}>● Live · {s.detail}{s.order[0] ? ` · P1 ${surname(s.order[0])}` : ''}</small>}
                  {s.state === 'post' && s.order.length > 0 && <Score as="span"><small>{s.order.slice(0, 3).map((d, i) => `${i + 1}. ${surname(d)}`).join('  ')}</small></Score>}
                  {s.state === 'pre' && <small>in {countdown(s.start - now)}</small>}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function OrderCard({ title, s, live }: { title: string; s: F1Session; live?: boolean }) {
  return (
    <section className="ocard">
      <div className="lab">{live ? <span style={{ color: '#ff453a' }}>● Live · {s.detail}</span> : title}</div>
      <h2>{s.name}</h2>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: '4px 18px', fontFamily: 'var(--f-chart)' }}>
        {s.order.map((d, i) => (
          <li key={d} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: '1px solid var(--o-line)' }}>
            <b style={{ width: 22, color: i < 3 ? 'var(--oc-mot)' : 'var(--o-ink3)' }}>{i + 1}</b><Score>{d}</Score>
          </li>
        ))}
      </ol>
      <div className="osrc">Refreshed every minute · ESPN</div>
    </section>
  );
}
